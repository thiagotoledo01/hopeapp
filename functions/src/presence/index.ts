import { Router, raw, type Request, type RequestHandler, type Response } from "express";
import { Timestamp, type DocumentReference, type Firestore, type Transaction } from "firebase-admin/firestore";
import { z } from "zod";
import { ApiError } from "../http";
import {
  clickToChat, closingReason, deadline, digest, documentId, eventCode, eventSchema, type EventData,
  type IncomingConfirmation, integrationSchema, type Integration, issueReference, matchesToken,
  manualChat, modeSchema, parseMeta, referenceInput, sessionExpiry, simulatorAllowed, validSignature, type Mode,
} from "./domain";
import { ATTENDANTS_COLLECTION, ATTENDANTS_ID, nextAttendant } from "./attendants";

export interface PresenceGuards {
  publicGuard: RequestHandler;
  authorize: (permission: string) => RequestHandler;
}

const SESSIONS = "sessoes_confirmacao_temporarias";
const PROCESSED = "webhooks_processados_temporarios";
const INTEGRATIONS = "integracoes_whatsapp";
const AUDIT = "auditoria";
const WEBHOOK = "/webhooks/whatsapp";
const RAW_LIMIT = 3 * 1024 * 1024;
const MESSAGE_TTL_MS = 8 * 24 * 60 * 60_000;

const startInput = z.strictObject({ codigo: eventCode });
const statusInput = z.strictObject({ referencia: referenceInput });
const idempotencyKey = z.string().regex(/^[A-Za-z0-9_-]{16,128}$/);
const manualInput = z.strictObject({
  codigo: eventCode,
  referencia: referenceInput,
});
const adjustInput = z.strictObject({
  codigo: eventCode,
  quantidadeConfirmados: z.number().int().nonnegative(),
  motivo: z.enum(["correcao_contagem", "duplicidade", "registro_indevido", "outro"]),
  idempotencia: idempotencyKey.optional(),
});
const simulationInput = z.strictObject({ simulado: z.literal(true), referencia: referenceInput });

type SessionStatus = "pendente" | "confirmado" | "indisponivel" | "lotado" | "prazo_encerrado" | "expirado";
interface Session {
  codigo: string;
  administradorId: string;
  modo: Mode;
  wabaId?: string;
  phoneNumberId?: string;
  expiraEm: Timestamp;
  status: SessionStatus;
}

function input<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new ApiError(400, "entrada_invalida", "Dados da presença inválidos.");
  return result.data;
}

function readEvent(value: unknown): EventData {
  const result = eventSchema.safeParse(value);
  if (!result.success) throw new ApiError(409, "evento_indisponivel", "Evento indisponível para confirmação.");
  return result.data;
}

function readIntegration(value: unknown): (Integration & { modo: NonNullable<Integration["modo"]> }) | null {
  const mode = modeSchema.safeParse(process.env.WHATSAPP_MODE ?? "manual");
  if (!mode.success) return null;
  const result = integrationSchema.safeParse(value === undefined && mode.data !== "oficial" ? {} : value);
  if (!result.success) return null;
  if (result.data.ativo === false) return { modo: "manual", ativo: false };
  if (result.data.modo === "manual") return { modo: "manual", numero: result.data.numero };
  if (mode.data === "manual") return { modo: "manual", numero: result.data.numero };
  if (result.data.modo && result.data.modo !== mode.data) return null;
  return { ...result.data, modo: mode.data };
}

function owner(res: Response): string {
  const result = documentId.safeParse(res.locals.admin?.uid);
  if (!result.success) throw new ApiError(401, "nao_autenticado", "Autenticação administrativa obrigatória.");
  return result.data;
}

function checkAvailability(event: EventData, now: number): void {
  const reason = closingReason(event, now);
  if (reason === "lotado") throw new ApiError(409, reason, "Evento lotado.");
  if (reason === "prazo_encerrado") throw new ApiError(409, reason, "Prazo de confirmação encerrado.");
  if (reason) throw new ApiError(409, "evento_indisponivel", "Evento indisponível para confirmação.");
}

function rawBuffer(req: Request): Buffer | undefined {
  const provider = (req as Request & { rawBody?: unknown }).rawBody;
  return Buffer.isBuffer(provider) ? provider : Buffer.isBuffer(req.body) ? req.body : undefined;
}

const parseRaw = raw({ type: "application/json", limit: RAW_LIMIT, inflate: false });
const captureRaw: RequestHandler = (req, res, next) => {
  if (rawBuffer(req)) return next();
  parseRaw(req, res, (error?: unknown) => {
    if (!error) return next();
    const status = typeof error === "object" && "status" in error && error.status === 413 ? 413 : 400;
    next(new ApiError(status, "webhook_invalido", "Notificação inválida."));
  });
};

function parseJson(bytes: Buffer): unknown {
  try {
    return JSON.parse(bytes.toString("utf8")) as unknown;
  } catch {
    throw new ApiError(400, "webhook_invalido", "Notificação inválida.");
  }
}

export function presenceRouter(db: Firestore, guards: PresenceGuards): Router {
  const router = Router();
  const authorize = guards.authorize("presencas");
  const events = db.collection("eventos");
  const publicEvents = db.collection("publicacoes/eventos/itens");
  const sessions = db.collection(SESSIONS);
  const processed = db.collection(PROCESSED);
  const integrations = db.collection(INTEGRATIONS);
  const audit = db.collection(AUDIT);
  const attendants = db.collection(ATTENDANTS_COLLECTION).doc(ATTENDANTS_ID);

  router.post("/presencas/iniciar", guards.publicGuard, async (req, res) => {
    const { codigo } = input(startInput, req.body);
    const referencia = issueReference();
    const eventRef = events.doc(codigo);
    const sessionRef = sessions.doc(digest(referencia));
    const data = await db.runTransaction(async (tx) => {
      const event = readEvent((await tx.get(eventRef)).data());
      const integration = readIntegration((await tx.get(integrations.doc(event.administradorId))).data());
      const now = Date.now();
      checkAvailability(event, now);
      if (!integration) {
        throw new ApiError(503, "integracao_indisponivel", "Integração de WhatsApp indisponível.");
      }
      if (integration.ativo === false) {
        throw new ApiError(409, "confirmacao_manual", "Confirme a presença diretamente com a organização do evento.");
      }
      let manualPhone: string | undefined;
      if (integration.modo === "manual") {
        const turn = nextAttendant((await tx.get(attendants)).data(), integration.numero);
        if (!turn) {
          throw new ApiError(409, "confirmacao_manual", "Confirme a presença diretamente com a organização do evento.");
        }
        manualPhone = turn.numero;
        if (turn.proximo !== undefined) {
          tx.update(attendants, { proximo: turn.proximo, atualizadoEm: new Date(now).toISOString() });
        }
      }
      if (integration.modo === "simulado" && !simulatorAllowed(process.env)) {
        throw new ApiError(503, "integracao_indisponivel", "Integração de WhatsApp indisponível.");
      }
      if (integration.modo === "oficial" &&
        (!integration.wabaId || !integration.phoneNumberId || !integration.numero ||
          !process.env.META_APP_SECRET || !process.env.META_WEBHOOK_VERIFY_TOKEN)) {
        throw new ApiError(503, "integracao_indisponivel", "Integração de WhatsApp indisponível.");
      }
      const expiraEm = Timestamp.fromMillis(sessionExpiry(event, integration.modo, now));
      const session: Session = {
        codigo, administradorId: event.administradorId, modo: integration.modo, expiraEm, status: "pendente",
      };
      if (integration.modo === "oficial") {
        session.wabaId = integration.wabaId!;
        session.phoneNumberId = integration.phoneNumberId!;
      }
      tx.create(sessionRef, session);
      const url = integration.modo === "simulado"
        ? `/api/v1${WEBHOOK}`
        : integration.modo === "manual"
          ? manualChat(manualPhone!, event.titulo, codigo, referencia, expiraEm.toDate())
          : clickToChat(integration.numero!, event.titulo, codigo, referencia);
      return { referencia, url, expiraEm: expiraEm.toDate().toISOString() };
    });
    res.set("Cache-Control", "no-store").status(201).json({ data });
  });

  router.post("/presencas/status", guards.publicGuard, async (req, res) => {
    const { referencia } = input(statusInput, req.body);
    const ref = sessions.doc(digest(referencia));
    const data = await db.runTransaction(async (tx) => {
      const session = (await tx.get(ref)).data() as Session | undefined;
      if (!session) throw new ApiError(404, "referencia_invalida", "Referência de confirmação indisponível.");
      const status = session.expiraEm.toMillis() <= Date.now() ? "expirado" : session.status;
      if (status !== "pendente") tx.delete(ref);
      return { codigo: session.codigo, status };
    });
    res.set("Cache-Control", "no-store").json({ data });
  });

  // Abrir o link não confirma nem consome a sessão do participante.
  router.post("/presencas/revisar", authorize, async (req, res) => {
    owner(res);
    const { codigo, referencia } = input(manualInput, req.body);
    const data = await db.runTransaction(async (tx) => {
      const session = (await tx.get(sessions.doc(digest(referencia)))).data() as Session | undefined;
      if (!session || session.codigo !== codigo || session.modo !== "manual") {
        throw new ApiError(404, "referencia_invalida", "Pedido inválido ou já encerrado. Não registre outra presença sem conferir.");
      }
      const event = readEvent((await tx.get(events.doc(codigo))).data());
      const now = Date.now();
      const until = Math.min(session.expiraEm.toMillis(), deadline(event));
      if (until <= now) throw new ApiError(410, "expirado", "O prazo deste pedido terminou.");
      if (session.status !== "pendente") {
        throw new ApiError(409, "pedido_encerrado", session.status === "confirmado" ? "Presença já registrada." : "Este pedido já foi encerrado.");
      }
      checkAvailability(event, now);
      return { codigo, titulo: event.titulo, inicioEm: event.inicioEm, expiraEm: new Date(until).toISOString() };
    });
    res.set("Cache-Control", "no-store").json({ data });
  });

  router.post("/presencas/manual", authorize, async (req, res) => {
    const uid = owner(res);
    const { codigo, referencia } = input(manualInput, req.body);
    const eventRef = events.doc(codigo);
    const sessionRef = sessions.doc(digest(referencia));
    const auditRef = audit.doc();
    const result = await db.runTransaction(async (tx) => {
      const event = readEvent((await tx.get(eventRef)).data());
      const session = (await tx.get(sessionRef)).data() as Session | undefined;
      if (!session || session.codigo !== codigo || session.modo !== "manual") {
        throw new ApiError(404, "referencia_invalida", "Referência de confirmação indisponível.");
      }
      const now = Date.now();
      if (session.expiraEm.toMillis() <= now) return { error: "expirado" } as const;
      if (session.status === "confirmado") return { data: { codigo, quantidadeConfirmados: event.quantidadeConfirmados } };
      const rejected = session.status === "pendente" ? closingReason(event, now) : session.status;
      if (rejected) {
        if (session.status === "pendente") tx.update(sessionRef, { status: rejected });
        return { error: rejected } as const;
      }
      const depois = event.quantidadeConfirmados + 1;
      await writeCount(tx, eventRef, publicEvents.doc(codigo), depois);
      tx.update(sessionRef, { status: "confirmado" });
      tx.create(auditRef, {
        id: codigo, administradorId: uid, acao: "manual", recurso: "presencas",
        antes: event.quantidadeConfirmados, depois, data: new Date(now).toISOString(),
      });
      return { data: { codigo, quantidadeConfirmados: depois } };
    });
    if (result.error) {
      if (result.error === "expirado") throw new ApiError(410, "expirado", "A referência expirou.");
      if (result.error === "lotado") throw new ApiError(409, "lotado", "Evento lotado.");
      if (result.error === "prazo_encerrado") throw new ApiError(409, "prazo_encerrado", "Prazo de confirmação encerrado.");
      throw new ApiError(409, "evento_indisponivel", "Evento indisponível para confirmação.");
    }
    res.json({ data: result.data });
  });

  router.post("/presencas/ajuste", authorize, async (req, res) => {
    const uid = owner(res);
    const { codigo, quantidadeConfirmados: depois, motivo, idempotencia } = input(adjustInput, req.body);
    const eventRef = events.doc(codigo);
    const auditRef = idempotencia ? audit.doc(digest(uid, "ajuste", idempotencia)) : audit.doc();
    const assinatura = digest(codigo, String(depois), motivo);
    const data = await db.runTransaction(async (tx) => {
      const event = readEvent((await tx.get(eventRef)).data());
      const existing = (await tx.get(auditRef)).data();
      if (existing) return repeatResult(existing, assinatura);
      if (event.limiteParticipantes != null && depois > event.limiteParticipantes) {
        throw new ApiError(409, "lotado", "A quantidade supera o limite do evento.");
      }
      await writeCount(tx, eventRef, publicEvents.doc(codigo), depois);
      tx.create(auditRef, {
        id: codigo, administradorId: uid, acao: "ajuste", recurso: "presencas", motivo,
        antes: event.quantidadeConfirmados, depois, assinatura, data: new Date().toISOString(),
      });
      return { codigo, quantidadeConfirmados: depois };
    });
    res.json({ data });
  });

  router.get(WEBHOOK, (req, res) => {
    const expected = process.env.META_WEBHOOK_VERIFY_TOKEN;
    const token = req.query["hub.verify_token"];
    const challenge = req.query["hub.challenge"];
    if (req.query["hub.mode"] !== "subscribe" || typeof token !== "string" || token.length > 1024 ||
      !expected || !matchesToken(expected, token) || typeof challenge !== "string" ||
      !/^[A-Za-z0-9_-]{1,128}$/.test(challenge)) {
      throw new ApiError(403, "verificacao_invalida", "Verificação do webhook inválida.");
    }
    res.set("Cache-Control", "no-store").status(200).type("text/plain").send(challenge);
  });

  async function processMessage(referencia: string, message?: IncomingConfirmation): Promise<void> {
    const sessionRef = sessions.doc(digest(referencia));
    const processedRef = processed.doc(message
      ? digest("meta", message.wabaId, message.phoneNumberId, message.messageId)
      : digest("simulado", referencia));
    await db.runTransaction(async (tx) => {
      const prior = await tx.get(processedRef);
      if (prior.exists) return;
      const session = (await tx.get(sessionRef)).data() as Session | undefined;
      if (!session || session.status !== "pendente" || session.modo !== (message ? "oficial" : "simulado")) return;
      if (message && (session.codigo !== message.codigo || session.wabaId !== message.wabaId ||
        session.phoneNumberId !== message.phoneNumberId)) return;

      const eventRef = events.doc(session.codigo);
      const event = eventSchema.safeParse((await tx.get(eventRef)).data());
      if (!event.success || event.data.administradorId !== session.administradorId) return;
      const integration = readIntegration((await tx.get(integrations.doc(session.administradorId))).data());
      if (!integration || integration.modo !== session.modo ||
        (message && (integration.wabaId !== message.wabaId ||
          integration.phoneNumberId !== message.phoneNumberId))) return;

      const now = Date.now();
      if (session.expiraEm.toMillis() <= now) return;
      const rejected = closingReason(event.data, now);
      if (!rejected) {
        await writeCount(tx, eventRef, publicEvents.doc(session.codigo), event.data.quantidadeConfirmados + 1);
      }
      tx.update(sessionRef, { status: rejected ?? "confirmado" });
      tx.create(processedRef, { expiraEm: Timestamp.fromMillis(now + MESSAGE_TTL_MS) });
    });
  }

  router.post(WEBHOOK, captureRaw, async (req, res) => {
    const bytes = rawBuffer(req);
    if (bytes && bytes.length > RAW_LIMIT) throw new ApiError(413, "webhook_grande", "Notificação grande demais.");
    const signature = req.get("X-Hub-Signature-256");
    if (signature === undefined && simulatorAllowed(process.env)) {
      const simulated = simulationInput.safeParse(bytes ? parseJson(bytes) : req.body);
      if (simulated.success) {
        await processMessage(simulated.data.referencia);
        res.status(200).json({ data: {} });
        return;
      }
    }
    const appSecret = process.env.META_APP_SECRET;
    if (!bytes || !appSecret || !validSignature(bytes, signature, appSecret)) {
      throw new ApiError(403, "assinatura_invalida", "Assinatura do webhook inválida.");
    }
    const messages = parseMeta(parseJson(bytes));
    if (!messages) throw new ApiError(400, "webhook_invalido", "Notificação inválida.");
    // Meta may retry the entire batch. Previous message transactions are idempotent.
    for (const message of messages) await processMessage(message.referencia, message);
    res.status(200).json({ data: {} });
  });

  return router;
}

async function writeCount(tx: Transaction, eventRef: DocumentReference, publicRef: DocumentReference, count: number) {
  const publication = await tx.get(publicRef);
  const update = { quantidadeConfirmados: count };
  tx.update(eventRef, update);
  if (publication.exists) tx.update(publicRef, update);
}

function repeatResult(existing: FirebaseFirestore.DocumentData, assinatura: string) {
  if (existing.assinatura !== assinatura) {
    throw new ApiError(409, "idempotencia_conflitante", "A chave já foi usada para outra operação.");
  }
  return { codigo: existing.id as string, quantidadeConfirmados: existing.depois as number };
}
