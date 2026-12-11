import assert from "node:assert/strict";
import { test } from "node:test";
import { nextAttendant } from "./attendants";

const queue = {
  atendentes: [
    { nome: "Beatriz", numero: "15550100001" },
    { nome: "Alice", numero: "15550100002" },
    { nome: "Marina", numero: "15550100003" },
  ],
  proximo: 0,
};

test("rodízio avança na ordem e volta ao início", () => {
  assert.deepEqual(nextAttendant(queue), { numero: "15550100001", proximo: 1 });
  assert.deepEqual(nextAttendant({ ...queue, proximo: 1 }), { numero: "15550100002", proximo: 2 });
  assert.deepEqual(nextAttendant({ ...queue, proximo: 2 }), { numero: "15550100003", proximo: 0 });
  assert.deepEqual(nextAttendant({ ...queue, proximo: 99 }), { numero: "15550100001", proximo: 1 });
});

test("entradas inválidas são ignoradas sem derrubar as demais", () => {
  const result = nextAttendant({
    atendentes: [
      { nome: "", numero: "15550100001" },
      { nome: "Alice", numero: "inválido" },
      { nome: "Marina", numero: "15550100003" },
    ],
    proximo: 0,
  });
  assert.deepEqual(result, { numero: "15550100003", proximo: 0 });
});

test("fila ausente, vazia ou inválida usa o número de reserva", () => {
  assert.deepEqual(nextAttendant(undefined, "15550102030"), { numero: "15550102030" });
  assert.deepEqual(nextAttendant({ atendentes: [] }, "15550102030"), { numero: "15550102030" });
  assert.deepEqual(nextAttendant({ atendentes: [{ nome: "Beatriz", numero: "x" }] }, "15550102030"), { numero: "15550102030" });
});

test("sem fila e sem reserva não há atendente", () => {
  assert.equal(nextAttendant({ atendentes: [] }), null);
  assert.equal(nextAttendant(undefined), null);
});
