/* Sem cache de sessões administrativas ou dados da API. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

const paths = new Set(['/', '/oracao', '/agenda', '/pocket', '/mais', '/indulgencias', '/conteudo/notificacoes']);
const safePath = (path) => typeof path === 'string' && (paths.has(path) || /^\/conteudo\/avisos\/[A-Za-z0-9_-]{1,128}$/.test(path)) ? path : '/';
self.addEventListener('push', (event) => {
  let payload;
  try { payload = event.data?.json(); } catch { payload = null; }
  const path = safePath(payload?.path);
  event.waitUntil(self.registration.showNotification(
    typeof payload?.title === 'string' ? payload.title : 'Hope App',
    {
      body: typeof payload?.body === 'string' ? payload.body : 'Há uma novidade no Hope.',
      icon: '/hope-192.png',
      tag: typeof payload?.tag === 'string' ? payload.tag : 'hope',
      data: { path },
    },
  ));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const path = safePath(event.notification.data?.path);
  const url = new URL(path, self.location.origin).href;
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (clients) => {
    const window = clients.find((client) => client.url.startsWith(`${self.location.origin}/`));
    if (window) {
      const updated = window.url === url ? window : await window.navigate(url).catch(() => null);
      if (updated) return updated.focus();
    }
    return self.clients.openWindow(url);
  }));
});
