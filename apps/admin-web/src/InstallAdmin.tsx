import { useEffect, useState } from 'react';
import { ChevronDown, Download } from 'lucide-react';

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };

function standalone() {
  return matchMedia('(display-mode: standalone)').matches || !!(navigator as Navigator & { standalone?: boolean }).standalone;
}

export function useAdminInstall() {
  const [installed, setInstalled] = useState(standalone);
  const [event, setEvent] = useState<InstallEvent>();
  const [notice, setNotice] = useState('');
  useEffect(() => {
    const capture = (next: Event) => { next.preventDefault(); setEvent(next as InstallEvent); };
    const added = () => { setInstalled(true); setEvent(undefined); };
    window.addEventListener('beforeinstallprompt', capture);
    window.addEventListener('appinstalled', added);
    return () => {
      window.removeEventListener('beforeinstallprompt', capture);
      window.removeEventListener('appinstalled', added);
    };
  }, []);
  return { installed, canPrompt: !!event, notice, install: async () => {
    if (!event) return;
    setEvent(undefined); setNotice('');
    try {
      await event.prompt();
      if ((await event.userChoice).outcome === 'accepted') setInstalled(true);
    } catch {
      setNotice('Não foi possível abrir a instalação automática. Use as instruções acima.');
    }
  } };
}

export function InstallAdmin({ installed, canPrompt, notice, install }: ReturnType<typeof useAdminInstall>) {
  if (installed) return null;
  return <details className="admin-install">
    <summary><Download size={16} aria-hidden="true" /><span>Instalar Hope Admin</span><ChevronDown className="install-chevron" size={16} aria-hidden="true" /></summary>
    <div className="admin-install-steps">
      <p><strong>iPhone:</strong> no Safari, toque em Compartilhar → Adicionar à Tela de Início. Se aparecer “Abrir como App”, deixe ligado e toque em Adicionar.</p>
      <p><strong>Android:</strong> no Chrome, toque em ⋮ → Instalar app ou Adicionar à tela inicial.</p>
      <p>Abra o ícone <strong>Hope Admin</strong> e entre com a sua conta administrativa.</p>
      {canPrompt && <button type="button" className="button primary" onClick={() => void install()}><Download size={16} /> Instalar agora</button>}
      {notice && <p role="status">{notice}</p>}
    </div>
  </details>;
}
