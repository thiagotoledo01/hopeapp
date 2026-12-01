import { useEffect, useState } from 'react';
import { Button, Card, Copy } from './ui';

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };

export function InstallHint() {
  const [visible, setVisible] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [prompt, setPrompt] = useState<InstallEvent>();
  useEffect(() => {
    const installed = window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone;
    setVisible(!installed);
    const capture = (event: Event) => { event.preventDefault(); setPrompt(event as InstallEvent); };
    const hide = () => setVisible(false);
    window.addEventListener('beforeinstallprompt', capture);
    window.addEventListener('appinstalled', hide);
    return () => { window.removeEventListener('beforeinstallprompt', capture); window.removeEventListener('appinstalled', hide); };
  }, []);
  if (!visible) return null;
  const install = async () => {
    if (!prompt) { setExpanded(value => !value); return; }
    setPrompt(undefined);
    try {
      await prompt.prompt();
      if ((await prompt.userChoice).outcome === 'accepted') setVisible(false);
    } catch { setExpanded(true); }
  };
  return <Card>
    <Button label={expanded ? 'Ocultar instruções' : 'Instalar o Hope'} icon="download-outline" variant="secondary" onPress={() => void install()} />
    {expanded && <>
      <Copy size={13}>Se abriu pelo Instagram, use o menu e escolha abrir no navegador.</Copy>
      <Copy size={13}><Copy size={13} bold>iPhone:</Copy> no Safari, toque em Compartilhar → Adicionar à Tela de Início.</Copy>
      <Copy size={13}><Copy size={13} bold>Android:</Copy> no Chrome, toque em ⋮ → Instalar app ou Adicionar à tela inicial.</Copy>
      <Copy size={13} muted>Depois, abra o Hope pelo ícone e ative os avisos em Configurações.</Copy>
    </>}
  </Card>;
}
