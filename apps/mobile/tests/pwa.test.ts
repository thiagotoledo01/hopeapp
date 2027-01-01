import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

test('PWA usa manifesto, ícones com tamanhos reais e navegação standalone', async () => {
  const html = await readFile('public/index.html', 'utf8');
  assert.match(html, /rel="manifest" href="\/manifest.webmanifest"/);
  const manifest = JSON.parse(await readFile('public/manifest.webmanifest', 'utf8'));
  assert.equal(manifest.display, 'standalone');
  for (const icon of manifest.icons) {
    const data = await readFile(`public${icon.src}`);
    assert.equal(`${data.readUInt32BE(16)}x${data.readUInt32BE(20)}`, icon.sizes);
  }
});

test('worker exibe o aviso e restringe o destino ao próprio Hope', async () => {
  const handlers = new Map<string, (event: any) => void>();
  const opened: string[] = [];
  const shown: { title: string; options: any }[] = [];
  const source = await readFile('public/hope-sw.js', 'utf8');
  const self = {
    navigator: {
      async setAppBadge() { badge = true; },
      async clearAppBadge() { badge = false; },
    },
    location: { origin: 'https://hope.example.invalid' },
    addEventListener(name: string, handler: (event: any) => void) { handlers.set(name, handler); },
    registration: { async showNotification(title: string, options: any) { shown.push({ title, options }); } },
    clients: { async matchAll() { return []; }, async openWindow(url: string) { opened.push(url); } },
  };
  let badge = false;
  runInNewContext(source, { self, URL });
  let work: Promise<unknown> | undefined;
  const waitUntil = (task: Promise<unknown>) => { work = task; };
  handlers.get('push')!({ waitUntil, data: { json: () => ({ title: 'Encontro', body: 'Hoje', tag: 'aviso-1', path: '/agenda' }) } });
  await work;
  assert.equal(shown[0]?.options.data.path, '/agenda');
  assert.equal(shown[0]?.title, 'Hope · Encontro');
  assert.equal(shown[0]?.options.body, 'Hoje');
  assert.equal(shown[0]?.options.lang, 'pt-BR');
  assert.equal(shown[0]?.options.tag, 'aviso-1');
  assert.equal(badge, true);
  for (const [field, size] of [['icon',192],['badge',96]] as const) {
    const image = await readFile(`public${shown[0].options[field]}`);
    assert.equal(image.readUInt32BE(16), size);
    assert.equal(image.readUInt32BE(20), size);
  }
  handlers.get('notificationclick')!({ waitUntil, notification: { close() {}, data: { path: '/conteudo/avisos/fixture-123' } } });
  await work;
  assert.equal(opened[0], 'https://hope.example.invalid/conteudo/avisos/fixture-123');
  assert.equal(badge, false);
  handlers.get('notificationclick')!({ waitUntil, notification: { close() {}, data: { path: '//fora.example.invalid/' } } });
  await work;
  assert.equal(opened[1], 'https://hope.example.invalid/');
});

test('avisos funcionam sem indicador, evitam repetir a marca e têm texto padrão', async () => {
  const handlers = new Map<string, (event: any) => void>();
  const shown: { title: string; options: any }[] = [];
  const self = {
    addEventListener(name: string, handler: (event: any) => void) { handlers.set(name, handler); },
    registration: { async showNotification(title: string, options: any) { shown.push({ title, options }); } },
  };
  runInNewContext(await readFile('public/hope-sw.js', 'utf8'), { self, URL });
  for (const payload of [{ title: 'Hope App · Encontro', path: 'https://fora.invalid' }, { tag: 'lembrete-2' }, null]) {
    let work: Promise<unknown> | undefined;
    handlers.get('push')!({ waitUntil(task: Promise<unknown>) { work = task; }, data: { json: () => payload } });
    await work;
  }
  assert.equal(shown[0].title, 'Hope App · Encontro');
  assert.equal(shown[0].options.data.path, '/');
  assert.equal(shown[1].title, 'Hope · Lembrete');
  assert.equal(shown[2].title, 'Hope · Aviso');
  assert.equal(shown[2].options.body, 'Toque para ver a novidade no Hope.');
});
