import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { once } from "node:events";
import { test } from "node:test";
import express, { type ErrorRequestHandler } from "express";
import { Timestamp, type Firestore } from "firebase-admin/firestore";
import { ApiError } from "../http";
import { clickToChat, closingReason, confirmationText, digest, issueReference, parseMeta, simulatorAllowed, validSignature } from "./domain";
import { presenceRouter } from "./index";
import { sessionExpiry } from "./domain";
import { parsePresenceLink, presenceLink } from "../../../packages/shared/src/presence-link";

const event = {
  administradorId: "admin-a",
  titulo: "Encontro Hope",
  status: "publicado" as const,
  confirmacaoHabilitada: true,
  inicioEm: "2038-07-03T18:00:00Z",
  prazoConfirmacao: "2038-07-03T16:00:00-01:00",
  quantidadeConfirmados: 0,
  limiteParticipantes: 1,
};
const secret = "test-secret";
const signature = (body: string) => `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`;
const wabaId = "102290129340398";
const phoneNumberId = "106540352242922";
const messageId = "wamid.Aa123==";
const pii = "private-profile-display-name";
const payload = (reference: string, id = messageId, rec = phoneNumberId, waba = wabaId, code = "event1", name = pii) => ({
  object: "whatsapp_business_account",
  entry: [{ id: waba, changes: [{ field: "messages", value: {
    messaging_product: "whatsapp",
    metadata: { phone_number_id: rec },
    contacts: [{ profile: { name: pii }, wa_id: "5511987654321" }],
    messages: [{ type: "text", id, from: "5511987654321", text: {
      body: confirmationText(event.titulo, code, reference).replace("Meu nome: ", `Meu nome: ${name}`),
    } }],
  } }] }],
});

test("deadline is capped by event start and capacity, with exact boundary rejection", () => {
  const end = Date.parse("2038-07-03T17:00:00Z");
  assert.equal(closingReason(event, end - 1), null);
  assert.equal(closingReason(event, end), "prazo_encerrado");
  assert.equal(closingReason({ ...event, prazoConfirmacao: "2038-07-03T19:00:00Z" }, end + 3_600_000), "prazo_encerrado");
  assert.equal(closingReason(event, end - 1, 2), "lotado");
  assert.equal(closingReason({ ...event, status: "rascunho" }, end - 1), "indisponivel");
});

test("pedido manual dura 24h, limitado pelo prazo e pelo início do evento", () => {
  const now = Date.parse("2038-07-01T10:00:00Z");
  assert.equal(sessionExpiry(event, "manual", now), now + 86_400_000);
  assert.equal(sessionExpiry(event, "oficial", now), now + 900_000);
  const near = Date.parse("2038-07-03T12:00:00Z");
  assert.equal(sessionExpiry(event, "manual", near), Date.parse(event.prazoConfirmacao));
  assert.equal(sessionExpiry({ ...event, prazoConfirmacao: null }, "manual", near), Date.parse(event.inicioEm));
});

test("link Hopiou aceita somente o painel HTTPS exato e o formato completo", () => {
  const request = { codigo: "HOPE-2027-0001", referencia: issueReference() };
  const link = presenceLink(request);
  assert.deepEqual(parsePresenceLink(link), request);
  assert.equal(new URL(link).search, "");
  assert.equal(new URL(link).pathname, "/presencas");
  for (const bad of [
    link.replace("https:", "http:"), link.replace(".com/", ".com.exemplo.org/"),
    link.replace(".com/", ".com@exemplo.org/"), link.replace("#", "?ref="),
    link.slice(0, -1), link + "?destino=outro", link.replace(request.referencia, "curta"),
  ]) assert.equal(parsePresenceLink(bad), null);
});

test("commands require an exact opaque reference and do not project sender data", () => {
  const reference = issueReference();
  assert.match(reference, /^[A-Za-z0-9_-]{32}$/);
  assert.notEqual(reference, issueReference());
  assert.equal(new URL(clickToChat("551123456789", event.titulo, "event1", reference)).searchParams.get("text"),
    `Olá! Gostaria de confirmar minha presença no evento Encontro Hope.\n\nMeu nome: \n\nCódigo do evento: event1\n\nReferência de confirmação: ${reference}`);
  assert.deepEqual(parseMeta(payload(reference)), [{ referencia: reference, messageId, wabaId, phoneNumberId, codigo: "event1" }]);
  assert.deepEqual(parseMeta(payload(reference + " additional text")), []);
  assert.deepEqual(parseMeta(payload(reference, messageId, phoneNumberId, wabaId, "event1", "   ")), []);
  const many = payload(reference);
  many.entry[0].changes[0].value.messages = Array(1001).fill(many.entry[0].changes[0].value.messages[0]);
  assert.equal(parseMeta(many), null);
});

test("HMAC validates exact bytes; simulator cannot be enabled in deployed test-labeled production", () => {
  assert.equal(validSignature(Buffer.from('{ "a": 1 }'), signature('{ "a": 1 }'), secret), true);
  assert.equal(validSignature(Buffer.from('{"a":1}'), signature('{ "a": 1 }'), secret), false);
  assert.equal(validSignature(Buffer.from("{}"), "sha256=invalid", secret), false);
  assert.equal(simulatorAllowed({}), false);
  assert.equal(simulatorAllowed({ NODE_ENV: "production" }), false);
  assert.equal(simulatorAllowed({ NODE_ENV: "test", K_SERVICE: "api" }), false);
  assert.equal(simulatorAllowed({ NODE_ENV: "test" }), true);
  assert.equal(simulatorAllowed({ FUNCTIONS_EMULATOR: "true" }), false);
  assert.equal(simulatorAllowed({ FUNCTIONS_EMULATOR: "true", GCLOUD_PROJECT: "demo-hope" }), true);
});

type Doc = Record<string, unknown>;

// Minimal transaction double: writes are buffered, reads must precede writes and
// transactions are serialized to stand in for Firestore's contention retries.
function memoryDb() {
  const documents = new Map<string, Doc>();
  const snapshot = (key: string) => ({ exists: documents.has(key), data: () => documents.get(key) });
  let ids = 0;
  let queue: Promise<unknown> = Promise.resolve();
  const db = {
    collection: (name: string) => ({
      doc: (id = `new-${++ids}`) => {
        const key = `${name}/${id}`;
        return { key, get: async () => snapshot(key) };
      },
    }),
    runTransaction<T>(fn: (tx: unknown) => Promise<T>): Promise<T> {
      const next = queue.then(async () => {
        const writes: Array<() => void> = [];
        const result = await fn({
          get: async (ref: { key: string }) => {
            assert.equal(writes.length, 0, "Firestore reads must precede writes");
            return snapshot(ref.key);
          },
          update: (ref: { key: string }, fields: Doc) => writes.push(() => {
            assert.ok(documents.has(ref.key));
            documents.set(ref.key, { ...documents.get(ref.key), ...fields });
          }),
          create: (ref: { key: string }, fields: Doc) => writes.push(() => {
            assert.ok(!documents.has(ref.key), "create cannot overwrite an existing document");
            documents.set(ref.key, fields);
          }),
          delete: (ref: { key: string }) => writes.push(() => documents.delete(ref.key)),
        });
        writes.forEach((write) => write());
        return result;
      });
      queue = next.catch(() => {});
      return next;
    },
  };
  return { db: db as unknown as Firestore, documents };
}

test("presence HTTP contract: verification, signatures, authorized admins, concurrent counts, TTL and audit", async (t) => {
  const env = ["NODE_ENV", "FUNCTIONS_EMULATOR", "GCLOUD_PROJECT", "WHATSAPP_MODE", "WHATSAPP_TEST_CONTACT", "META_APP_SECRET", "META_WEBHOOK_VERIFY_TOKEN"] as const;
  const previous = env.map((k) => [k, process.env[k]] as const);
  t.after(() => {
    for (const [k, value] of previous) {
      if (value === undefined) delete process.env[k];
      else process.env[k] = value;
    }
  });
  process.env.NODE_ENV = "production";
  delete process.env.FUNCTIONS_EMULATOR;
  process.env.WHATSAPP_MODE = "oficial";
  process.env.META_APP_SECRET = secret;
  process.env.META_WEBHOOK_VERIFY_TOKEN = "verify-test";
  const { db, documents } = memoryDb();
  documents.set("eventos/event1", event);
  const publicKey = "publicacoes/eventos/itens/event1";
  documents.set(publicKey, { status: "publicado" });
  documents.set("integracoes_whatsapp/admin-a", { modo: "oficial", wabaId, phoneNumberId, numero: "551123456789" });
  let publicCalls = 0;
  const app = express();
  const json = express.json();
  const withFirebaseRaw = express.json({ verify: (req, _res, bytes) => Object.assign(req, { rawBody: bytes }) });
  // Exercise Express standalone, Firebase rawBody, and the fail-closed case of a
  // parent parser that has already consumed the stream and lost the raw bytes.
  app.use((req, res, next) => {
    if (req.path !== "/api/v1/webhooks/whatsapp") return json(req, res, next);
    if (req.get("x-test-parser") === "keep") return withFirebaseRaw(req, res, next);
    if (req.get("x-test-parser") === "lost") return json(req, res, next);
    return next();
  });
  app.use("/api/v1", presenceRouter(db, {
    publicGuard: (_req, _res, next) => { publicCalls++; next(); },
    authorize: (permission) => {
      assert.equal(permission, "presencas");
      return (req, res, next) => {
        res.locals.admin = req.get("x-test-admin") ? { uid: req.get("x-test-admin") } : undefined;
        next();
      };
    },
  }));
  const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
    if (!(err instanceof ApiError)) {
      res.status(err.status ?? 500).end();
      return;
    }
    res.status(err.status).json({ error: { code: err.code } });
  };
  app.use(errorHandler);
  const server = app.listen(0, "127.0.0.1");
  t.after(() => new Promise<void>((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const url = `http://127.0.0.1:${address.port}/api/v1`;
  const webhook = "/webhooks/whatsapp";
  const post = (path: string, data: unknown, headers?: Record<string, string>) =>
    fetch(url + path, {
      method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(data, null, 2),
    });
  const signed = (data: unknown, parser?: string) => post(webhook, data, {
    "X-Hub-Signature-256": signature(JSON.stringify(data, null, 2)),
    ...(parser ? { "x-test-parser": parser } : {}),
  });
  const lookup = async (referencia: string) => {
    const res = await post("/presencas/status", { referencia });
    assert.equal(res.status, 200);
    return (await res.json()).data.status;
  };
  const start = async () => {
    const res = await post("/presencas/iniciar", { codigo: "event1" });
    assert.equal(res.status, 201);
    return (await res.json()).data.referencia as string;
  };
  const count = () => documents.get("eventos/event1")?.quantidadeConfirmados;
  const publicCount = () => documents.get(publicKey)?.quantidadeConfirmados;

  const challenge = await fetch(url + webhook + "?hub.mode=subscribe&hub.verify_token=verify-test&hub.challenge=123456");
  assert.equal(challenge.status, 200);
  assert.equal(await challenge.text(), "123456");
  assert.equal((await fetch(url + webhook + "?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=123456")).status, 403);
  assert.equal(publicCalls, 0, "Meta must not pass through the Firebase public guard");

  const a = await start();
  assert.equal((await post("/presencas/revisar", { codigo: "event1", referencia: a }, { "x-test-admin": "admin-a" })).status, 404);
  const b = await start();
  const c = await start();
  const cDoc = documents.get(`sessoes_confirmacao_temporarias/${digest(c)}`)!;
  cDoc.expiraEm = Timestamp.fromMillis(Date.now() - 1);
  assert.equal((await signed(payload(c, "wamid.Expired"))).status, 200);
  assert.equal(await lookup(c), "expirado");

  assert.equal((await post(webhook, { simulado: true, referencia: a })).status, 403);
  assert.equal((await post(webhook, payload(a), { "X-Hub-Signature-256": signature(JSON.stringify(payload(a))) })).status, 403);
  assert.equal((await signed(payload(a), "lost")).status, 403);
  assert.equal((await signed(payload(a, messageId, "999"))).status, 200);
  assert.equal((await signed(payload(a, messageId, phoneNumberId, "999"))).status, 200);
  assert.equal((await signed(payload(a, messageId, phoneNumberId, wabaId, "event2"))).status, 200);
  documents.set("eventos/event1", { ...event, administradorId: "other" });
  assert.equal((await signed(payload(a))).status, 200);
  assert.equal(await lookup(a), "pendente");
  assert.equal(count(), 0);
  documents.set("eventos/event1", event);

  const received = await Promise.all([signed(payload(a), "keep"), signed(payload(a)), signed(payload(b, "wamid.B"))]);
  assert.ok(received.every((response) => response.status === 200));
  assert.equal(count(), 1);
  assert.equal(publicCount(), undefined);
  const sameStatus = await Promise.all([a, a].map((referencia) => post("/presencas/status", { referencia })));
  assert.deepEqual(sameStatus.map((r) => r.status).sort(), [200, 404]);
  const aStatus = (await sameStatus.find((r) => r.ok)!.json()).data.status;
  assert.deepEqual([aStatus, await lookup(b)].sort(), ["confirmado", "lotado"]);
  assert.equal((await signed(payload(a, "wamid.Resend"))).status, 200);
  assert.equal(count(), 1);
  assert.equal(publicCalls, 8, "only the three starts and five status checks use the public guard");
  const persisted = JSON.stringify([...documents]);
  for (const privateValue of [pii, "5511987654321", a, b, c, messageId]) {
    assert.ok(!persisted.includes(privateValue), `stored a private value (${privateValue.length} chars)`);
  }
  assert.ok([...documents].some(([key, value]) =>
    key.startsWith("webhooks_processados_temporarios/") && value.expiraEm instanceof Timestamp));

  const adjustment = { codigo: "event1", quantidadeConfirmados: 0, motivo: "correcao_contagem", idempotencia: "operation_adjust_1" };
  assert.equal((await post("/presencas/ajuste", adjustment)).status, 401);
  assert.equal((await post("/presencas/ajuste", adjustment, { "x-test-admin": "admin-b" })).status, 200);
  assert.equal(count(), 0);
  assert.equal(publicCount(), undefined);
  const audit = [...documents].filter(([key]) => key.startsWith("auditoria/"));
  assert.equal(audit.length, 1);
  assert.equal(audit[0][1].administradorId, "admin-b");
  assert.equal(audit[0][1].acao, "ajuste");
  assert.equal(audit[0][1].recurso, "presencas");
  assert.equal(audit[0][1].antes, 1);
  assert.equal(audit[0][1].depois, 0);
  const admin = { "x-test-admin": "admin-a" };
  process.env.WHATSAPP_MODE = "manual";
  documents.set("integracoes_whatsapp/admin-a", { numero: "551123456789" });
  process.env.WHATSAPP_TEST_CONTACT = "true";
  assert.equal((await post("/presencas/iniciar", { codigo: "event1" })).status, 409);
  delete process.env.WHATSAPP_TEST_CONTACT;
  const queueKey = "configuracoes/whatsapp_atendentes";
  const queue = { atendentes: ["Marina", "Alice", "Beatriz"].map((nome, i) => ({ nome, numero: `1555010000${i+1}` })), proximo: 0 };
  documents.set(queueKey, queue);
  const before = Date.now();
  const started = (await (await post("/presencas/iniciar", { codigo: "event1" })).json()).data;
  const manual = { codigo: "event1", referencia: started.referencia };
  const message = new URL(started.url).searchParams.get("text")!;
  assert.deepEqual(parsePresenceLink(message.split("\n").at(-1)!), manual);
  assert.ok(Date.parse(started.expiraEm) >= before + 86_400_000);
  assert.ok(Date.parse(started.expiraEm) <= Date.now() + 86_400_000);
  assert.equal((await post("/presencas/revisar", manual)).status, 401);
  assert.equal((await post("/presencas/manual", manual)).status, 401);
  for (const path of ["/presencas/revisar", "/presencas/manual"]) {
    assert.equal((await post(path, { ...manual, codigo: "event2" }, admin)).status >= 400, true);
    assert.equal((await post(path, { ...manual, referencia: issueReference() }, admin)).status, 404);
  }
  const review = await post("/presencas/revisar", manual, admin);
  assert.equal(review.status, 200);
  assert.equal(review.headers.get("cache-control"), "no-store");
  assert.deepEqual((await review.json()).data, {
    codigo: manual.codigo, titulo: event.titulo, inicioEm: event.inicioEm, expiraEm: started.expiraEm,
  });
  assert.equal(await lookup(manual.referencia), "pendente");
  assert.equal(count(), 0);
  assert.equal((await post("/presencas/manual", manual, { "x-test-admin": "admin-b" })).status, 200);
  assert.equal((await post("/presencas/revisar", manual, admin)).status, 409);
  assert.equal((await signed(payload(manual.referencia))).status, 200);
  assert.equal(count(), 1);
  assert.equal((await post("/presencas/manual", manual, admin)).status, 200);
  assert.equal((await post("/presencas/manual", manual, admin)).status, 200);
  assert.equal(await lookup(manual.referencia), "confirmado");
  assert.equal((await post("/presencas/manual", manual, admin)).status, 404);
  assert.equal((await post("/presencas/ajuste", adjustment, { "x-test-admin": "admin-b" })).status, 200);
  assert.equal(count(), 1);
  assert.equal(publicCount(), undefined);

  documents.set("eventos/event1", { ...event, quantidadeConfirmados: 0 });
  const lateManual = { codigo: "event1", referencia: await start() };
  documents.get(`sessoes_confirmacao_temporarias/${digest(lateManual.referencia)}`)!.expiraEm =
    Timestamp.fromMillis(Date.now() - 1);
  assert.equal((await post("/presencas/revisar", lateManual, admin)).status, 410);
  assert.equal((await post("/presencas/manual", lateManual, admin)).status, 410);
  assert.equal(await lookup(lateManual.referencia), "expirado");
  assert.equal(count(), 0);
  const lateCode = await start();
  documents.set("eventos/event1", { ...event, prazoConfirmacao: new Date(Date.now() - 1000).toISOString() });
  assert.equal((await post("/presencas/manual", { codigo: "event1", referencia: lateCode }, admin)).status, 409);
  assert.equal(await lookup(lateCode), "prazo_encerrado");

  documents.set("eventos/event1", { ...event, quantidadeConfirmados: 0 });
  documents.delete(publicKey);
  documents.delete("integracoes_whatsapp/admin-a");
  documents.delete(queueKey);
  process.env.WHATSAPP_MODE = "manual";
  assert.equal((await post("/presencas/iniciar", { codigo: "event1" })).status, 409);
  process.env.WHATSAPP_MODE = "simulado";
  assert.equal((await post("/presencas/iniciar", { codigo: "event1" })).status, 503);
  process.env.FUNCTIONS_EMULATOR = "true";
  process.env.GCLOUD_PROJECT = "demo-hope";
  const sim = await start();
  assert.equal((await signed(payload(sim, "wamid.Sim"))).status, 200);
  assert.equal(count(), 0);
  assert.equal((await post(webhook, { simulado: true, referencia: sim })).status, 200);
  assert.equal(await lookup(sim), "confirmado");
  assert.equal(count(), 1);
  assert.equal(publicCount(), undefined);

  // Pico isolado: 24 dispositivos iniciam, e o painel repete cada pedido.
  process.env.WHATSAPP_MODE = "manual";
  documents.set("integracoes_whatsapp/admin-a", { modo: "manual", numero: "551123456789" });
  documents.set("eventos/event1", { ...event, quantidadeConfirmados: 0, limiteParticipantes: 12 });
  documents.set(publicKey, { status: "publicado" });
  process.env.WHATSAPP_TEST_CONTACT = "true";
  const testRequest = await post("/presencas/iniciar", { codigo: "event1" });
  assert.equal(new URL((await testRequest.json()).data.url).pathname, "/551123456789");
  delete process.env.WHATSAPP_TEST_CONTACT;
  documents.set(queueKey, queue);
  const burst = await Promise.all(Array.from({ length: 24 }, () => start()));
  assert.equal(new Set(burst).size, 24);
  const batch = await Promise.all(burst.flatMap(referencia => [
    post("/presencas/manual", { codigo: "event1", referencia }, admin),
    post("/presencas/manual", { codigo: "event1", referencia }, admin),
  ]));
  assert.ok(batch.every(response => [200, 409].includes(response.status)));
  assert.equal(batch.filter(response => response.status === 200).length, 24);
  assert.equal(count(), 12);
  assert.equal(publicCount(), undefined);
});
