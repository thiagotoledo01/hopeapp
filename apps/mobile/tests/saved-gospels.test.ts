import assert from 'node:assert/strict';
import { test } from 'node:test';
import { gospelBookmark, savedGospelDates } from '../src/saved-gospels';

test('salva o evangelho pela data no formato usado pela liturgia', () => {
  assert.equal(gospelBookmark('2026-12-11'), 'evangelho:2026-12-11');
});

test('lista apenas evangelhos válidos, sem duplicatas e do mais recente ao mais antigo', () => {
  assert.deepEqual(savedGospelDates([
    'evangelho:2026-12-10',
    'evangelho:2026-12-11',
    'evangelho:2026-12-10',
    'evangelho:2026-02-30',
    'evangelho:9999-99-99',
    'evangelho:ontem',
    'novena:2026-12-12',
    'evangelho:2025-01-01',
  ]), ['2026-12-11', '2026-12-10', '2025-01-01']);
});

test('sem evangelhos salvos a coleção fica vazia', () => {
  assert.deepEqual(savedGospelDates([]), []);
  assert.deepEqual(savedGospelDates(['evangelho:', 'outro:2026-12-11']), []);
});
