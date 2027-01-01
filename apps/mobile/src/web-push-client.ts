import { api } from './api';

const deviceKey = 'hope.web-push.device.v1';
let registration: Promise<ServiceWorkerRegistration> | undefined;
let configured: { worker: ServiceWorkerRegistration; key: Uint8Array<ArrayBuffer> } | undefined;

export function pushSupported() {
  return typeof window !== 'undefined' && window.isSecureContext && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}
export function registerHopeWorker() {
  if (typeof window === 'undefined' || !window.isSecureContext || !('serviceWorker' in navigator)) {
    return Promise.reject(new Error('O Hope precisa estar em HTTPS.'));
  }
  if (!registration) registration = navigator.serviceWorker.register('/hope-sw.js', { scope: '/' })
    .then(() => navigator.serviceWorker.ready).catch(error => { registration = undefined; throw error; });
  return registration;
}
export async function prepareWebPush() {
  if (!pushSupported()) throw new Error('No iPhone (iOS 16.4 ou superior), abra no Safari e adicione o Hope à tela inicial. No Android, abra no Chrome.');
  if (!configured) {
    const { publicKey } = await api<{publicKey: string | null}>('/push/config');
    if (!publicKey) throw new Error('As notificações ainda não foram configuradas no servidor.');
    const base64 = publicKey.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - publicKey.length % 4) % 4);
    configured = { worker: await registerHopeWorker(), key: Uint8Array.from(atob(base64), letter => letter.charCodeAt(0)) };
  }
  return configured;
}
function secret(create = false) {
  const previous = localStorage.getItem(deviceKey);
  if (previous) return previous;
  if (!create) return null;
  const next = Array.from(crypto.getRandomValues(new Uint8Array(32)), n => n.toString(16).padStart(2, '0')).join('');
  localStorage.setItem(deviceKey, next);
  return next;
}
async function sync(subscription: PushSubscription, segredo: string) {
  const { endpoint, keys } = subscription.toJSON();
  await api('/push/ativar', { method: 'POST', body: { segredo, inscricao: { endpoint, keys } } });
}
export async function setWebPush(enabled: boolean) {
  if (enabled) {
    if (Notification.permission === 'denied') throw new Error('Avisos bloqueados. Nas configurações do aparelho ou do navegador, permita notificações para o Hope e tente de novo.');
    if (!configured) throw new Error('As notificações ainda estão carregando. Tente novamente.');
    // A inscrição deve começar no clique, antes de qualquer requisição à API.
    const subscription = await configured.worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: configured.key });
    await sync(subscription, secret(true)!);
  } else {
    const segredo = secret();
    if (segredo) await api('/push/desativar', { method: 'POST', body: { segredo } });
    localStorage.removeItem(deviceKey);
    await navigator.clearAppBadge?.().catch(() => {});
    if (pushSupported()) {
      const subscription = await (await registerHopeWorker()).pushManager.getSubscription();
      await subscription?.unsubscribe();
    }
  }
}

export async function testNotification() {
  if (!pushSupported() || Notification.permission !== 'granted') {
    throw new Error('Permita as notificações do Hope nas configurações do aparelho ou do navegador.');
  }
  const worker = await registerHopeWorker();
  await worker.showNotification('Hope · Aviso de teste', {
    body: 'Tudo pronto! Os avisos do Hope vão aparecer aqui.',
    icon: '/hope-notification.png', badge: '/hope-badge.png', lang: 'pt-BR',
    tag: 'hope-teste', data: { path: '/conteudo/notificacoes' },
  });
}
export async function webSchedule(title:string, body:string, date:Date) {
  const segredo = secret();
  if (!segredo || !pushSupported() || Notification.permission !== 'granted') throw new Error('Ative os avisos em Configurações para agendar lembretes neste aparelho.');
  const subscription = await (await registerHopeWorker()).pushManager.getSubscription();
  if (!subscription) throw new Error('Reative os avisos em Configurações para agendar lembretes.');
  await sync(subscription, segredo);
  const result = await api<{id:string}>('/push/lembretes', { method: 'POST', body: { segredo, titulo:title, mensagem:body, data:date.toISOString() } });
  return result.id;
}
export async function webCancel(id: string) {
  const segredo = secret();
  if (segredo) await api('/push/cancelar-lembrete', { method: 'POST', body: { segredo, id } });
}
