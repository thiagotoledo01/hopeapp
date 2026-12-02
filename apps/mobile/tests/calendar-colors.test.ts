import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calendarCategories, calendarCategory, calendarColors, calendarFill } from '../src/calendar-colors';

test('mapeia avisos e eventos nas cinco cores da Agenda', () => {
  for (const category of calendarCategories) assert.equal(calendarCategory('avisos', category), category);
  assert.equal(calendarCategory('eventos', 'Encontros Hope'), 'Evento');
  assert.equal(calendarCategory('eventos', 'Voluntariados'), 'Voluntariado');
  assert.equal(calendarCategory('eventos', 'Hope Fit'), 'Hope Fit');
  assert.deepEqual(calendarFill(['Geral', 'Geral']), { color: calendarColors.Geral });
});

test('mistura duas cores em partes iguais com transição suave, sem duplicar categorias', () => {
  const fill = calendarFill(['Evento', 'Geral', 'Evento']);
  assert.equal(fill.gradient, 'linear-gradient(135deg, #91C4FF 0%, #91C4FF 40%, #89D9AE 60%, #89D9AE 100%)');
  assert.match(calendarFill(calendarCategories).gradient!, /#FFB27C 84%, #FFB27C 100%/);
});
