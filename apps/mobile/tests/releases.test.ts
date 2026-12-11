import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { APP_VERSION, currentRelease, hasUnseenRelease, releases } from '../src/releases';

test('a versão do app tem notas publicáveis no início do histórico', () => {
  assert.equal(currentRelease.version, APP_VERSION);
  assert.match(APP_VERSION, /^\d+\.\d+\.\d+$/);
  assert.equal(new Set(releases.map(release => release.version)).size, releases.length);
  assert.ok(releases.every(release => release.changes.length > 0 && release.changes.every(change => change.trim())));
});

test('o aviso aparece para quem não viu a versão e pode ser dispensado nesta versão', () => {
  assert.equal(hasUnseenRelease(''), true);
  assert.equal(hasUnseenRelease('0.0.0'), true);
  assert.equal(hasUnseenRelease(APP_VERSION), false);
});

test('a tela inicial mantém o aviso visível de novidades', () => {
  const home = readFileSync('app/(tabs)/index.tsx', 'utf8');
  assert.match(home, /import \{ ReleaseNotice \} from '\.\.\/\.\.\/src\/release-notice'/);
  assert.match(home, /<ReleaseNotice \/>/);
});
