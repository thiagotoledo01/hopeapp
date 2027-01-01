import { parsePresenceLink } from '../../../packages/shared/src/presence-link';

function takeRequest() {
  if (location.pathname !== '/presencas' || !location.hash) return undefined;
  const request = parsePresenceLink(location.href);
  // Antes do roteador e da autenticação: não persistir a referência no histórico.
  history.replaceState(null, '', '/presencas');
  return window.self === window.top ? request : null;
}

export const incomingPresence = takeRequest();

// Um segundo link aberto na mesma aba pode alterar apenas o fragmento.
window.addEventListener('hashchange', () => {
  if (location.pathname === '/presencas' && location.hash) location.reload();
});
