/* Sem cache de sessões administrativas ou dados da API. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

const paths = new Set(['/', '/oracao', '/agenda', '/pocket', '/mais', '/indulgencias', '/conteudo/notificacoes']);
const safePath = (path) => typeof path === 'string' && (paths.has(path) || /^\/conteudo\/avisos\/[A-Za-z0-9_-]{1,128}$/.test(path)) ? path : '/';
const clean = (value, fallback) => typeof value === 'string' && value.trim() ? value.trim() : fallback;
async function markNew(active) {
  try {
    if (active) await self.navigator?.setAppBadge?.();
    else await self.navigator?.clearAppBadge?.();
  } catch { /* O indicador é opcional no sistema. */ }
}
self.addEventListener('push', (event) => {
  let payload;
  try { payload = event.data?.json(); } catch { payload = null; }
  const path = safePath(payload?.path);
  const tag = clean(payload?.tag, 'hope');
  const category = tag.startsWith('lembrete-') ? 'Lembrete' : path === '/agenda' ? 'Agenda' : 'Aviso';
  const title = clean(payload?.title, category);
  event.waitUntil(self.registration.showNotification(
    /^hope(?: app)?\b/i.test(title) ? title : `Hope · ${title}`,
    {
      body: clean(payload?.body, 'Toque para ver a novidade no Hope.'),
      icon: '/hope-notification.png',
      badge: '/hope-badge.png',
      lang: 'pt-BR',
      tag,
      data: { path },
    },
  ).then(() => markNew(true)));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const path = safePath(event.notification.data?.path);
  const url = new URL(path, self.location.origin).href;
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (clients) => {
    await markNew(false);
    const window = clients.find((client) => client.url.startsWith(`${self.location.origin}/`));
    if (window) {
      const updated = window.url === url ? window : await window.navigate(url).catch(() => null);
      if (updated) return updated.focus();
    }
    return self.clients.openWindow(url);
  }));
});
