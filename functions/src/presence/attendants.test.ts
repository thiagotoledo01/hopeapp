import assert from "node:assert/strict";
import { test } from "node:test";
import { nextAttendant, testContact } from "./attendants";

const queue = {
  atendentes: [
    { nome: "Beatriz", numero: "15550100003" },
    { nome: "Thiago", numero: "15550102030" },
    { nome: "Alice", numero: "15550100002" },
    { nome: "Marina", numero: "15550100001" },
  ],
  proximo: 0,
};

test("rodízio avança na ordem e volta ao início", () => {
  assert.deepEqual(nextAttendant(queue), { numero: "15550100001", proximo: 1 });
  assert.deepEqual(nextAttendant({ ...queue, proximo: 1 }), { numero: "15550100002", proximo: 2 });
  assert.deepEqual(nextAttendant({ ...queue, proximo: 2 }), { numero: "15550100003", proximo: 0 });
  assert.deepEqual(nextAttendant({ ...queue, proximo: 99 }), { numero: "15550100001", proximo: 1 });
});

test("300 pedidos usam somente as três atendentes em sequência", () => {
  let proximo = 0;
  for (let i = 0; i < 300; i++) {
    const turn = nextAttendant({ ...queue, proximo })!;
    assert.equal(turn.numero, `1555010000${1 + i % 3}`);
    proximo = turn.proximo;
  }
});

test("fila incompleta ou ambígua não redireciona para testes", () => {
  const rest = queue.atendentes.slice(1);
  assert.equal(nextAttendant({ atendentes: rest }), null);
  for (const numero of ["inválido", "15550102030", "15550100001"]) {
    assert.equal(nextAttendant({ atendentes: [...rest, { nome: "Beatriz", numero }] }), null);
  }
  assert.equal(nextAttendant({ atendentes: [...queue.atendentes, queue.atendentes[0]] }), null);
});

test("sem fila e sem reserva não há atendente", () => {
  assert.equal(nextAttendant({ atendentes: [] }), null);
  assert.equal(nextAttendant(undefined), null);
});

test("o contato separado de teste não altera a fila e prevalece sobre o vínculo legado", () => {
  const config = { ...queue, contatoTeste: { nome: "Thiago", numero: "15550102030" } };
  assert.equal(testContact(config, "15550109999"), "15550102030");
  assert.equal(testContact(queue), undefined);
  assert.equal(nextAttendant(config)?.numero, "15550100001");
});
