import assert from 'node:assert/strict';
import { test } from 'node:test';
import { eventReminderTime } from '../src/event-reminder';

test('lembrete é agendado uma hora antes e não fica disponível depois do horário', () => {
  const start = '2026-12-02T22:00:00Z';
  const early = eventReminderTime(start, Date.parse('2026-12-02T20:50:00Z'));
  assert.equal(early.state, 'disponivel');
  if (early.state === 'disponivel') assert.equal(early.when.toISOString(), '2026-12-02T21:00:00.000Z');
  assert.equal(eventReminderTime(start, Date.parse('2026-12-02T21:00:00Z')).state, 'encerrado');
  assert.equal(eventReminderTime('', Date.parse('2026-12-02T20:50:00Z')).state, 'sem-horario');
});
