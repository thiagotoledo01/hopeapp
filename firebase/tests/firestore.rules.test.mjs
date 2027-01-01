import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { after, before, describe, it } from "node:test";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  Timestamp,
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  getDocFromServer,
  getDocsFromServer,
  increment,
  limit,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";

const projectId = "demo-hope-app";
const emulator = new URL(
  `http://${process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8080"}`,
);
const runId = `rules-test-${randomUUID()}`;
const uid = (type) => `${runId}-${type}`;

const events = "publicacoes/eventos/itens";
const notices = "publicacoes/avisos/itens";
const entry = (resource, name) => `${resource}/${uid(name)}`;

const paths = {
  publishedEvent: entry(events, "published"),
  legacyEvent: entry(events, "legacy"),
  canceledEvent: entry(events, "canceled"),
  draftEvent: entry(events, "draft"),
  privateEvent: entry(events, "private"),
  archivedEvent: entry(events, "archived"),
  missingStatusEvent: entry(events, "no-status"),
  publishedNotice: entry(notices, "published"),
  canceledNotice: entry(notices, "canceled"),
  futureNotice: entry(notices, "future"),
  expiredNotice: entry(notices, "expired"),
  visibleNotice: entry(notices, "visible"),
  unknownResource: entry(`publicacoes/${runId}/itens`, "unknown"),
  newEvent: entry(events, "new"),
  parent: `publicacoes/${runId}`,
  nested: `${entry(events, "published")}/interno/${runId}`,
  internalEvent: `eventos/${runId}`,
  user: `usuarios/${uid("user")}`,
  newAdmin: `administradores/${uid("user")}`,
  inactiveAdmin: `administradores/${uid("inactive")}`,
  activeAdmin: `administradores/${uid("claimed")}`,
  counter: `limites_temporarios/${runId}`,
  session: `sessoes_confirmacao_temporarias/${runId}`,
  webhook: `webhooks_processados_temporarios/${runId}`,
  integration: `integracoes_whatsapp/${uid("claimed")}`,
  audit: `auditoria_presencas/${runId}`,
  newSession: `sessoes_confirmacao_temporarias/${uid("new")}`,
  newWebhook: `webhooks_processados_temporarios/${uid("new")}`,
};

const now = Date.now();
const day = 86_400_000;
const past = Timestamp.fromMillis(now - day);
const future = Timestamp.fromMillis(now + day);
const fixtures = {
  [paths.publishedEvent]: { status: "publicado" },
  [paths.legacyEvent]: { status: "publicado", quantidadeConfirmados: 0 },
  [paths.canceledEvent]: { status: "cancelado" },
  [paths.draftEvent]: { status: "rascunho" },
  [paths.privateEvent]: { status: "privado" },
  [paths.archivedEvent]: { status: "arquivado" },
  [paths.missingStatusEvent]: { titulo: "Sem status" },
  [paths.publishedNotice]: { status: "publicado" },
  [paths.canceledNotice]: { status: "cancelado" },
  [paths.futureNotice]: { status: "publicado", publicarApos: future },
  [paths.expiredNotice]: { status: "publicado", expirarApos: past },
  [paths.visibleNotice]: { status: "publicado", publicarApos: past, expirarApos: future },
  [paths.unknownResource]: { status: "publicado" },
  [paths.parent]: { status: "publicado" },
  [paths.nested]: { status: "publicado" },
  [paths.internalEvent]: { status: "publicado", quantidadeConfirmados: 0 },
  [paths.user]: { uid: uid("user"), role: "usuario" },
  [paths.inactiveAdmin]: { uid: uid("inactive"), role: "administrador", ativo: false },
  [paths.activeAdmin]: { uid: uid("claimed"), role: "superadministrador", ativo: true },
  [paths.counter]: { count: 0, expiraEm: future },
  [paths.session]: { administradorId: uid("claimed"), status: "pendente", expiraEm: future },
  [paths.webhook]: { expiraEm: future },
  [paths.integration]: { modo: "manual" },
  [paths.audit]: { administradorId: uid("claimed"), tipo: "manual" },
};

let env;

before(async () => {
  env = await initializeTestEnvironment({
    projectId,
    firestore: {
      host: emulator.hostname,
      port: Number(emulator.port || 80),
      rules: await readFile(new URL("../../firestore.rules", import.meta.url), "utf8"),
    },
  });

  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    const batch = writeBatch(db);
    for (const [path, data] of Object.entries(fixtures)) {
      batch.set(doc(db, path), data);
    }
    await batch.commit();
  });
});

after(async () => {
  if (!env) return;
  try {
    await env.withSecurityRulesDisabled(async (context) => {
      const db = context.firestore();
      const batch = writeBatch(db);
      for (const path of Object.values(paths)) batch.delete(doc(db, path));
      await batch.commit();
    });
  } finally {
    await env.cleanup();
  }
});

async function assertStatus(db, path, status) {
  const snapshot = await assertSucceeds(getDocFromServer(doc(db, path)));
  assert.equal(snapshot.data()?.status, status, path);
}

const ordinaryContext = () => env.authenticatedContext(uid("user"));
const claimedContext = () =>
  env.authenticatedContext(uid("claimed"), {
    hopeRole: "superadministrador",
    hopePermissions: ["presencas"],
  });
const staleClaimContext = () =>
  env.authenticatedContext(uid("inactive"), {
    hopeRole: "administrador",
    hopePermissions: ["presencas"],
  });

const actors = {
  "sem autenticação": () => env.unauthenticatedContext(),
  "conta comum": ordinaryContext,
  "admin inativo": () => env.authenticatedContext(uid("inactive")),
  "admin com custom claim": claimedContext,
  "admin inativo com custom claim ainda presente": staleClaimContext,
};

for (const [name, context] of Object.entries(actors)) {
  describe(name, () => {
    it("lê publicados e eventos cancelados, mas não conteúdo privado", async () => {
      const db = context().firestore();
      await assertStatus(db, paths.publishedEvent, "publicado");
      await assertStatus(db, paths.publishedNotice, "publicado");
      await assertStatus(db, paths.canceledEvent, "cancelado");
      await assertStatus(db, paths.visibleNotice, "publicado");

      for (const path of [
        paths.draftEvent,
        paths.legacyEvent,
        paths.privateEvent,
        paths.archivedEvent,
        paths.missingStatusEvent,
        paths.canceledNotice,
        paths.futureNotice,
        paths.expiredNotice,
        paths.unknownResource,
      ]) {
        await assertFails(getDocFromServer(doc(db, path)));
      }
    });

    it("nega consultas que poderiam retornar documentos não públicos", async () => {
      const db = context().firestore();
      const eventCollection = collection(db, events);
      await assertFails(getDocsFromServer(eventCollection));
      await assertFails(getDocsFromServer(query(eventCollection, limit(50))));
      await assertFails(
        getDocsFromServer(query(eventCollection, where("status", "==", "privado"), limit(50))),
      );
      await assertFails(
        getDocsFromServer(
          query(eventCollection, where("status", "in", ["publicado", "rascunho"]), limit(50)),
        ),
      );
      await assertFails(
        getDocsFromServer(
          query(collection(db, notices), where("status", "==", "cancelado"), limit(50)),
        ),
      );
      await assertFails(getDocsFromServer(collectionGroup(db, "itens")));
    });

    it("nega leitura fora do caminho público, mesmo com status publicado", async () => {
      const db = context().firestore();
      for (const path of [
        paths.parent,
        paths.nested,
        paths.internalEvent,
        paths.user,
        paths.inactiveAdmin,
        paths.activeAdmin,
        paths.counter,
        paths.session,
        paths.webhook,
        paths.integration,
        paths.audit,
      ]) {
        await assertFails(getDocFromServer(doc(db, path)));
      }
      for (const path of [
        "publicacoes",
        "administradores",
        "sessoes_confirmacao_temporarias",
        "webhooks_processados_temporarios",
      ]) {
        await assertFails(getDocsFromServer(collection(db, path)));
      }
    });

    it("nega criação, publicação de rascunho, atualização e exclusão diretas", async () => {
      const db = context().firestore();
      await assertFails(setDoc(doc(db, paths.newEvent), { status: "publicado" }));
      await assertFails(updateDoc(doc(db, paths.draftEvent), { status: "publicado" }));
      await assertFails(updateDoc(doc(db, paths.publishedEvent), { titulo: "Alterado" }));
      await assertFails(deleteDoc(doc(db, paths.publishedEvent)));
    });

    it("nega alterações diretas de contadores, sessões e webhooks", async () => {
      const db = context().firestore();
      await assertFails(
        updateDoc(doc(db, paths.publishedEvent), { quantidadeConfirmados: increment(1) }),
      );
      await assertFails(
        updateDoc(doc(db, paths.internalEvent), { quantidadeConfirmados: increment(1) }),
      );
      await assertFails(updateDoc(doc(db, paths.counter), { count: increment(1) }));
      await assertFails(setDoc(doc(db, paths.newSession), { status: "pendente", expiraEm: future }));
      await assertFails(updateDoc(doc(db, paths.session), { status: "confirmado" }));
      await assertFails(deleteDoc(doc(db, paths.session)));
      await assertFails(setDoc(doc(db, paths.newWebhook), { expiraEm: future }));
      await assertFails(updateDoc(doc(db, paths.webhook), { expiraEm: past }));
      await assertFails(deleteDoc(doc(db, paths.webhook)));
    });
  });
}

it("nega autopromoção, criação de conta administrativa e reativação", async () => {
  const ordinary = ordinaryContext().firestore();
  await assertFails(updateDoc(doc(ordinary, paths.user), { role: "superadministrador" }));
  await assertFails(
    setDoc(doc(ordinary, paths.newAdmin), {
      uid: uid("user"),
      role: "superadministrador",
      ativo: true,
      permissoes: ["presencas"],
    }),
  );

  const inactive = staleClaimContext().firestore();
  await assertFails(updateDoc(doc(inactive, paths.inactiveAdmin), { ativo: true }));
  await assertFails(updateDoc(doc(inactive, paths.inactiveAdmin), { role: "superadministrador" }));

  const claimed = claimedContext().firestore();
  await assertFails(updateDoc(doc(claimed, paths.activeAdmin), { inicial: true }));
  await assertFails(deleteDoc(doc(claimed, paths.activeAdmin)));
});
