// O domínio não pode vir do pedido, do cabeçalho Host nem do texto do evento.
export const presencePanel = 'https://hope-painel.onrender.com/presencas';
export type PresenceRequest = { codigo: string; referencia: string };

export function presenceLink({ codigo, referencia }: PresenceRequest) {
  return `${presencePanel}#HOPIOU/${codigo}/${referencia}/HOPE`;
}

export function parsePresenceLink(url: string): PresenceRequest | null {
  if (!url.startsWith(`${presencePanel}#`)) return null;
  const match = /^#HOPIOU\/([A-Za-z0-9_-]{1,64})\/([A-Za-z0-9_-]{32})\/HOPE$/.exec(url.slice(presencePanel.length));
  if (!match || /^__.*__$/.test(match[1])) return null;
  return { codigo: match[1], referencia: match[2] };
}
