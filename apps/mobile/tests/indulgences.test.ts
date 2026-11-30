import assert from 'node:assert/strict';
import { test } from 'node:test';
import { easterSunday, upcomingIndulgences } from '../src/indulgences';

const day = (date: Date) => [date.getFullYear(), date.getMonth() + 1, date.getDate()];

test('Domingo da Divina Misericórdia e lembrete são calculados a partir da Páscoa', () => {
  assert.deepEqual(day(easterSunday(2027)), [2027, 3, 28]);
  const [mercy] = upcomingIndulgences(new Date(2026, 11, 1));
  assert.ok(mercy);
  assert.equal(mercy.key, 'misericordia:2027');
  assert.deepEqual(day(mercy.start), [2027, 4, 4]);
  assert.deepEqual(day(mercy.reminderAt), [2027, 3, 28]);
  assert.equal(mercy.reminderAt.getHours(), 9);
});

test('o período pelos defuntos continua visível até o fim de 8 de novembro', () => {
  const find = (now: Date) => upcomingIndulgences(now).find(item => item.id === 'cemiterio')!;
  const current = find(new Date(2027, 10, 8, 22));
  assert.deepEqual(day(current.start), [2027, 11, 1]);
  assert.deepEqual(day(current.end), [2027, 11, 8]);
  assert.deepEqual(day(current.reminderAt), [2027, 10, 25]);
  assert.equal(current.onlyDeceased, true);
  assert.equal(find(new Date(2027, 10, 9)).key, 'cemiterio:2028');
});
