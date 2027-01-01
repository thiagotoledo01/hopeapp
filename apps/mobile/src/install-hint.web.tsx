import { useEffect, useState, type ReactNode } from 'react';
import { usePathname } from 'expo-router';
import { Pressable, View } from 'react-native';
import { usePrefs } from './state';
import { Button, Card, Chips, Copy, Icon, InstallSlot, Kicker, RingIcon } from './ui';
import { testNotification } from './web-push-client';
import { useNotificationSettings } from './use-notification-settings';

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };

const steps = {
  'iPhone / iPad': [
    'Abra o link no Safari. Se estiver no WhatsApp ou Instagram, use o menu para abrir no navegador ou copie o link e cole no Safari.',
    'Toque em Compartilhar (quadrado com seta para cima). Se necessário, abra primeiro o menu de três pontos.',
    'Desça até “Adicionar à Tela de Início”. Se não encontrar, procure em “Editar Ações”.',
    'Se aparecer “Abrir como App”, deixe ligado. Toque em “Adicionar” e abra o Hope pelo novo ícone.',
  ],
  Android: [
    'Abra o link no Chrome. Se estiver no WhatsApp ou Instagram, toque em ⋮ e escolha “Abrir no navegador” ou copie o link para o Chrome.',
    'No Chrome, toque em ⋮ no canto superior direito e escolha “Adicionar à tela inicial” ou “Instalar aplicativo”.',
    'Escolha “Instalar” se disponível e confirme. Se aparecer apenas “Criar atalho”, o ícone poderá continuar abrindo uma aba.',
    'Volte à tela inicial ou à lista de aplicativos e toque no ícone do Hope.',
  ],
  Computador: [
    'Abra o Hope em uma janela normal do Chrome ou Edge.',
    'Clique no ícone de instalação na barra de endereços. No Chrome, procure também em ⋮ → “Transmitir, salvar e compartilhar”. No Edge, veja “Aplicativos”.',
    'Confirme em “Instalar” e abra o Hope pela lista de aplicativos do computador.',
  ],
};
type Device = keyof typeof steps;

export function InstallGuide({ children }: { children: ReactNode }) {
  const { prefs, prefsReady, theme } = usePrefs();
  const path = usePathname();
  const [entry] = useState(path);
  const [device, setDevice] = useState<Device>('Android');
  const [mode, setMode] = useState<'browser' | 'standalone' | 'just-installed'>();
  const [expanded, setExpanded] = useState(true);
  const [prompt, setPrompt] = useState<InstallEvent>();
  useEffect(() => { if (path !== entry) setExpanded(false); }, [entry, path]);
  useEffect(() => {
    const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    setDevice(apple ? 'iPhone / iPad' : /Android/i.test(navigator.userAgent) ? 'Android' : 'Computador');
    const display = window.matchMedia('(display-mode: standalone), (display-mode: minimal-ui), (display-mode: window-controls-overlay)');
    const detect = () => setMode(display.matches || (navigator as Navigator & { standalone?: boolean }).standalone ? 'standalone' : 'browser');
    detect();
    display.addEventListener?.('change', detect);
    const capture = (event: Event) => { event.preventDefault(); setPrompt(event as InstallEvent); };
    const hide = () => { setPrompt(undefined); if (!display.matches) setMode('just-installed'); };
    window.addEventListener('beforeinstallprompt', capture);
    window.addEventListener('appinstalled', hide);
    return () => {
      display.removeEventListener?.('change', detect);
      window.removeEventListener('beforeinstallprompt', capture);
      window.removeEventListener('appinstalled', hide);
    };
  }, []);
  const install = async () => {
    if (!prompt) return;
    setPrompt(undefined);
    try {
      await prompt.prompt();
      if ((await prompt.userChoice).outcome === 'accepted') setMode(current => current === 'standalone' ? current : 'just-installed');
    } catch { setExpanded(true); }
  };
  const visible = !path.startsWith('/admin') && (path === entry || path === '/' || path === '/configuracoes');
  const guide = !visible || !mode ? null : mode === 'standalone'
    ? path === '/' && prefsReady && !prefs.notifications && !prefs.pushIntroSeen ? <PushIntro /> : null
    : mode === 'just-installed' ? <Card>
      <Kicker>INSTALAÇÃO</Kicker>
      <Copy serif bold size={21}>Abra o Hope pelo novo ícone</Copy>
      <Copy muted>Quando a instalação terminar, abra o Hope e toque em “Ativar notificações” para receber avisos.</Copy>
    </Card> : <Card style={{ padding: 0, overflow: 'hidden' }}>
    <Pressable accessibilityRole="button" accessibilityState={{ expanded }} onPress={() => setExpanded(value => !value)} style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, gap: 12, minHeight: 68 }}>
      <RingIcon name="download-outline" ring="purpleCyan" size={44} />
      <View style={{ flex: 1 }}>
        <Copy serif bold size={21}>Instale o Hope</Copy>
        <Copy muted size={13}>{expanded ? 'Recolher tutorial' : 'Ver o passo a passo'}</Copy>
      </View>
      <Icon name={expanded ? 'chevron-up' : 'chevron-down'} size={17} color={theme.goldText} />
    </Pressable>
    {expanded && <View style={{ gap: 12, paddingHorizontal: 18, paddingBottom: 18 }}>
      <Copy size={14}>Abra pelo ícone e receba avisos mesmo com o Hope fechado. Se já instalou, abra pelo ícone do Hope.</Copy>
      <Chips values={Object.keys(steps)} current={device} select={value => setDevice(value as Device)} />
      {!!prompt && device !== 'iPhone / iPad' && <Button label="Instalar o Hope" icon="download-outline" onPress={() => void install()} />}
      {steps[device].map((text, index) => <View key={text} style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ width: 25, height: 25, borderRadius: 13, backgroundColor: theme.soft, alignItems: 'center', justifyContent: 'center' }}>
          <Copy bold color={theme.goldText} size={14}>{index + 1}</Copy>
        </View>
        <View style={{ flex: 1 }}><Copy size={14}>{text}</Copy></View>
      </View>)}
      <Kicker>AVISOS DO HOPE</Kicker>
      <Copy size={14}>No Hope instalado, toque em “Ativar notificações” e depois em “Permitir”. Também pode ativar em Configurações → Avisos por push e tocar em “Testar notificação”.</Copy>
      <Copy muted size={13}>{device === 'iPhone / iPad'
        ? 'Requer iOS ou iPadOS 16.4 ou superior para avisos. Se bloqueou, vá a Ajustes → Notificações → Hope e permita os avisos.'
        : 'Se os avisos estiverem bloqueados, confira as permissões de notificações do Hope no navegador e no sistema.'}</Copy>
      <Copy muted size={13}>Não encontrou a instalação? Saia da navegação privada, atualize o navegador e verifique se o Hope já está instalado.</Copy>
      <Button label="Continuar no navegador" variant="secondary" onPress={() => setExpanded(false)} />
    </View>}
  </Card>;
  return <InstallSlot.Provider value={guide ? <View style={{ marginBottom: 16 }}>{guide}</View> : null}>{children}</InstallSlot.Provider>;
}

export function NotificationTest() {
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  async function send() {
    setBusy(true);
    try {
      await testNotification();
      setMessage('Teste local exibido. Se não o viu, confira a central de notificações e o modo Não Perturbe.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Não foi possível mostrar o teste.');
    } finally { setBusy(false); }
  }
  return <Card>
    <Kicker>PRÉVIA DO AVISO</Kicker>
    <View style={{ backgroundColor: '#1C132E', padding: 14, borderRadius: 16, flexDirection: 'row', gap: 12, alignItems: 'center' }}>
      <img src="/hope-notification.png" alt="" width="42" height="42" />
      <View style={{ flex: 1 }}>
        <Copy size={14} bold color="#E8C075">Hope · Aviso de teste</Copy>
        <Copy size={13} color="#FAF5ED">Tudo pronto! Os avisos do Hope vão aparecer aqui.</Copy>
      </View>
    </View>
    <Copy muted size={13}>O visual varia conforme o aparelho. Este teste aparece só para você.</Copy>
    <Button label="Testar notificação" icon="notifications-outline" busy={busy} onPress={() => void send()} />
    {!!message && <Copy size={14}>{message}</Copy>}
  </Card>;
}

function PushIntro() {
  const { update, theme } = usePrefs();
  const { busy, message, pushReady, notifications, retry } = useNotificationSettings();
  return <Card style={{ gap: 10 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <RingIcon name="notifications-outline" ring="blueCyan" size={46} />
      <Kicker>PRIMEIROS PASSOS</Kicker>
    </View>
    <Copy serif bold size={22} color={theme.text} style={{ lineHeight: 28 }}>Ative os avisos do Hope</Copy>
    <Copy muted>Receba os avisos do grupo e os lembretes que você escolher, mesmo quando o Hope estiver fechado.</Copy>
    <Copy size={14}>1. Toque em <Copy size={14} bold>Ativar notificações</Copy>.</Copy>
    <Copy size={14}>2. Na mensagem do celular, toque em <Copy size={14} bold>Permitir</Copy>.</Copy>
    {!!message && <Copy size={14} muted>{message}</Copy>}
    {!pushReady && message ? <Button label="Tentar carregar avisos" variant="secondary" onPress={retry} /> :
      <Button label="Ativar notificações" icon="notifications-outline" disabled={!pushReady} busy={busy} onPress={() => void notifications(true)} />}
    <Button label="Agora não" variant="secondary" disabled={busy} onPress={() => update((p) => ({ ...p, pushIntroSeen: true }))} />
    <Copy size={13} muted>Você pode mudar isso depois em Configurações → Avisos por push.</Copy>
  </Card>;
}
