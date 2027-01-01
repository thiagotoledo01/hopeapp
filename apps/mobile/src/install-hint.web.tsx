import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { usePrefs } from './state';
import { Button, Card, Copy, Icon, Kicker, RingIcon } from './ui';
import { useNotificationSettings } from './use-notification-settings';

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };

export function InstallHint() {
  const { prefs, prefsReady, theme } = usePrefs();
  const [mode, setMode] = useState<'browser' | 'standalone' | 'just-installed'>();
  const [expanded, setExpanded] = useState(false);
  const [prompt, setPrompt] = useState<InstallEvent>();
  useEffect(() => {
    const standalone = window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone;
    setMode(standalone ? 'standalone' : 'browser');
    const capture = (event: Event) => { event.preventDefault(); setPrompt(event as InstallEvent); };
    const hide = () => setMode('just-installed');
    window.addEventListener('beforeinstallprompt', capture);
    window.addEventListener('appinstalled', hide);
    return () => { window.removeEventListener('beforeinstallprompt', capture); window.removeEventListener('appinstalled', hide); };
  }, []);
  if (mode === 'standalone') return prefsReady && !prefs.notifications && !prefs.pushIntroSeen ? <PushIntro /> : null;
  if (!mode) return null;
  if (mode === 'just-installed') return <Card>
    <Kicker>INSTALADO</Kicker>
    <Copy serif bold size={21}>Hope adicionado à tela inicial</Copy>
    <Copy muted>Abra pelo ícone do Hope para ver como ligar as notificações.</Copy>
  </Card>;
  const install = async () => {
    if (!prompt) return;
    setPrompt(undefined);
    try {
      await prompt.prompt();
      if ((await prompt.userChoice).outcome === 'accepted') setMode('just-installed');
    } catch { setExpanded(true); }
  };
  return <Card style={{ padding: 0, overflow: 'hidden' }}>
    <Pressable accessibilityRole="button" accessibilityState={{ expanded }} onPress={() => setExpanded(value => !value)} style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, gap: 12, minHeight: 68 }}>
      <RingIcon name="download-outline" ring="purpleCyan" size={44} />
      <View style={{ flex: 1 }}><Copy serif bold size={18.5}>Como instalar o Hope</Copy></View>
      <Icon name={expanded ? 'chevron-up' : 'chevron-down'} size={17} color={theme.goldText} />
    </Pressable>
    {expanded && <View style={{ gap: 12, paddingHorizontal: 18, paddingBottom: 18 }}>
      <Copy size={14} style={{ lineHeight: 21 }}><Copy size={14} bold>iPhone:</Copy> no Safari, toque em Compartilhar → Adicionar à Tela de Início. Se aparecer “Abrir como App”, mantenha ligado. Toque em Adicionar.</Copy>
      <Copy size={14} style={{ lineHeight: 21 }}><Copy size={14} bold>Android:</Copy> no Chrome, toque em ⋮ → Instalar app ou Adicionar à tela inicial → Instalar, se essa opção aparecer.</Copy>
      <Copy size={13} muted>Depois, volte à tela inicial do celular e abra o Hope pelo novo ícone.</Copy>
      {!!prompt && <Button label="Instalar o Hope" icon="download-outline" onPress={() => void install()} />}
    </View>}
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
