import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { presenceLink } from "../../../packages/shared/src/presence-link";

export const referencePattern = /^[A-Za-z0-9_-]{32}$/;
const referenceCommand = /^Olá! Gostaria de confirmar minha presença no evento ([^\r\n]+)\.\n\nMeu nome:[ \t]*([^\r\n]*)\n\nCódigo do evento: ([A-Za-z0-9_-]{1,64})\n\nReferência de confirmação: ([A-Za-z0-9_-]{32})$/u;
const metaId = z.string().regex(/^\d{1,32}$/);
export const phoneNumber = z.string().regex(/^[1-9]\d{6,14}$/);
export const eventCode = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/).refine((v) => !/^__.*__$/.test(v));
export const referenceInput = z.string().regex(referencePattern);
export const documentId = z.string().min(1).max(128).refine((v) =>
  !v.includes("/") && v !== "." && v !== ".." && !/^__.*__$/.test(v),
);

const instant = z.iso.datetime({ offset: true });
const count = z.number().int().nonnegative();
export const eventSchema = z.object({
  administradorId: documentId,
  titulo: z.string().trim().min(1).max(140),
  status: z.enum(["publicado", "cancelado", "arquivado", "rascunho"]),
  confirmacaoHabilitada: z.boolean(),
  inicioEm: instant,
  prazoConfirmacao: instant.nullish(),
  quantidadeConfirmados: count,
  limiteParticipantes: count.nullish(),
});
export type EventData = z.infer<typeof eventSchema>;

export const modeSchema = z.enum(["manual", "oficial", "simulado"]);
export type Mode = z.infer<typeof modeSchema>;
export const integrationSchema = z.object({
  modo: modeSchema.optional(),
  ativo: z.boolean().optional(),
  wabaId: metaId.optional(),
  phoneNumberId: metaId.optional(),
  numero: phoneNumber.optional(),
});
export type Integration = z.infer<typeof integrationSchema>;

export function simulatorAllowed(env: NodeJS.ProcessEnv): boolean {
  return (env.FUNCTIONS_EMULATOR === "true" && env.GCLOUD_PROJECT?.startsWith("demo-") === true) ||
    (env.NODE_ENV === "test" && !env.K_SERVICE && !env.FUNCTION_TARGET);
}

export function deadline(event: EventData): number {
  return Math.min(Date.parse(event.inicioEm),
    event.prazoConfirmacao ? Date.parse(event.prazoConfirmacao) : Infinity);
}

export function sessionExpiry(event: EventData, mode: Mode, now: number): number {
  const duration = mode === "manual" ? 24 * 60 * 60_000 : 15 * 60_000;
  return Math.min(now + duration, deadline(event));
}

export type ClosingReason = "indisponivel" | "prazo_encerrado" | "lotado";

export function closingReason(event: EventData, now: number, increment = 1): ClosingReason | null {
  if (event.status !== "publicado" || !event.confirmacaoHabilitada) return "indisponivel";
  if (now >= deadline(event)) return "prazo_encerrado";
  if (!Number.isSafeInteger(event.quantidadeConfirmados + increment) ||
    (event.limiteParticipantes != null && event.quantidadeConfirmados + increment > event.limiteParticipantes)) {
    return "lotado";
  }
  return null;
}

export function issueReference(): string {
  return randomBytes(24).toString("base64url");
}

export function digest(...parts: string[]): string {
  return createHash("sha256").update(JSON.stringify(parts)).digest("hex");
}

export function confirmationText(title: string, code: string, reference: string): string {
  const safeTitle = title.replace(/\s+/gu, " ");
  return `Olá! Gostaria de confirmar minha presença no evento ${safeTitle}.\n\nMeu nome: \n\nCódigo do evento: ${code}\n\nReferência de confirmação: ${reference}`;
}

export function clickToChat(phone: string, title: string, code: string, reference: string): string {
  return `https://wa.me/${phone}?text=${encodeURIComponent(confirmationText(title, code, reference))}`;
}

export function manualChat(phone: string, title: string, codigo: string, referencia: string, expires: Date): string {
  const until = expires.toLocaleString("pt-BR", {
    dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo",
  });
  const message = [
    "*HOPE • HOPIOU | Pedido de presença*",
    confirmationText(title, codigo, referencia),
    `*Somente equipe Hope* • Revisar até ${until} (Brasília).\nNão encaminhe este link.`,
    presenceLink({ codigo, referencia }),
  ].join("\n\n");
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

export function matchesToken(expected: string, received: string): boolean {
  const hash = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(hash(expected), hash(received));
}

export function validSignature(rawBody: Buffer, signature: string | undefined, appSecret: string): boolean {
  if (!signature || !/^sha256=[0-9a-f]{64}$/i.test(signature) || !appSecret) return false;
  const expected = createHmac("sha256", appSecret).update(rawBody).digest();
  return timingSafeEqual(expected, Buffer.from(signature.slice(7), "hex"));
}

const metaEnvelope = z.object({ object: z.string(), entry: z.array(z.unknown()).max(1000) });
const metaEntry = z.object({ id: metaId, changes: z.array(z.unknown()) });
const metaChange = z.object({
  field: z.literal("messages"),
  value: z.object({
    messaging_product: z.literal("whatsapp"),
    metadata: z.object({ phone_number_id: metaId }),
    messages: z.array(z.unknown()),
  }),
});
const metaText = z.object({
  type: z.literal("text"),
  id: z.string().regex(/^wamid\.[A-Za-z0-9_+\/=.-]{1,512}$/),
  text: z.object({ body: z.string().max(512) }),
});

export interface IncomingConfirmation {
  messageId: string;
  wabaId: string;
  phoneNumberId: string;
  codigo: string;
  referencia: string;
}

/** Return only routing/command fields; never project senders, contacts or profile data. */
export function parseMeta(value: unknown): IncomingConfirmation[] | null {
  const envelope = metaEnvelope.safeParse(value);
  if (!envelope.success) return null;
  const result: IncomingConfirmation[] = [];
  if (envelope.data.object !== "whatsapp_business_account") return result;
  let entriesSeen = 0;
  let messagesSeen = 0;
  for (const item of envelope.data.entry) {
    const entry = metaEntry.safeParse(item);
    if (!entry.success) continue;
    for (const itemChange of entry.data.changes) {
      if (++entriesSeen > 1000) return null;
      const change = metaChange.safeParse(itemChange);
      if (!change.success) continue;
      messagesSeen += change.data.value.messages.length;
      if (messagesSeen > 1000) return null;
      for (const itemMessage of change.data.value.messages) {
        const message = metaText.safeParse(itemMessage);
        if (!message.success) continue;
        const match = referenceCommand.exec(message.data.text.body.replace(/\r\n/g, "\n").trim());
        if (!match || !eventCode.safeParse(match[3]).success) continue;
        const name = match[2]!.trim();
        if (name.length < 1 || name.length > 140 || !/\p{L}/u.test(name) || /[\p{Cc}\p{Cf}]/u.test(name)) continue;
        result.push({
          referencia: match[4]!,
          codigo: match[3]!,
          messageId: message.data.id,
          wabaId: entry.data.id,
          phoneNumberId: change.data.value.metadata.phone_number_id,
        });
      }
    }
  }
  return result;
}
