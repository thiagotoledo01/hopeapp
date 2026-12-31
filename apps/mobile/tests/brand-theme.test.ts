import assert from 'node:assert/strict';
import { test } from 'node:test';
import { brandDates, brandPalette, brandTiles } from '../src/brand-theme';

function luminance(hex: string) {
  const channels = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16) / 255)
    .map((value) => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
  return 0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!;
}
function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

test('a paleta Cores da Logo (edição sóbria) mantém contraste AA nos textos e botões principais', () => {
  for (const dark of [false, true]) {
    const theme = brandPalette(dark);
    for (const [foreground, background] of [
      [theme.text, theme.bg],
      [theme.text, theme.surface],
      [theme.muted, theme.bg],
      [theme.muted, theme.surface],
      [theme.onAccent, theme.accent],
      [theme.popText, theme.pop],
      [theme.accent, theme.soft],
      [theme.onDeep, theme.deep],
      [theme.onDeepMuted, theme.deep],
    ] as const) {
      assert.ok(contrast(foreground, background) >= 4.5, `${dark ? 'escuro' : 'claro'}: ${foreground} sobre ${background}`);
    }
  }
});

test('os cards de destaque em degradê mantêm contraste AA com texto branco nos dois extremos', () => {
  for (const [name, stops] of Object.entries(brandTiles)) {
    for (const stop of stops) {
      assert.ok(contrast(stop, '#FFFFFF') >= 4.5, `${name}: ${stop} com texto branco`);
      assert.ok(contrast(stop, '#FFF2D6') >= 4.5, `${name}: ${stop} com sobretítulo creme`);
      assert.ok(contrast(stop, '#F8F2FF') >= 4.5, `${name}: ${stop} com texto de apoio`);
    }
  }
});

test('os selos de data em degradê âmbar mantêm contraste AA com o texto escuro', () => {
  for (const stop of brandDates.amber) {
    assert.ok(contrast(stop, '#2A1250') >= 4.5, `${stop} com texto roxo profundo`);
  }
});

test('o tema visual usa a base sóbria do app e as cores da logo em detalhes', () => {
  const light = brandPalette(false);
  const dark = brandPalette(true);
  assert.equal(light.bg, '#FBF8F2');
  assert.equal(dark.bg, '#0E0917');
  assert.equal(light.accent, '#5B21B6');
  assert.equal(dark.accent, '#CD99ED');
  assert.equal(light.pop, '#F6B64F');
  assert.equal(dark.pop, '#FFC66B');
  assert.equal(light.dark, false);
  assert.equal(dark.dark, true);
  for (const key of ['line', 'surface', 'accent', 'soft', 'deep', 'pop', 'popText', 'acid'] as const) {
    assert.ok(light[key].length > 0 && dark[key].length > 0, `token ${key} presente nos dois modos`);
  }
});
