import { router } from '../src/navigation';
import { useEffect, useState } from 'react';
import { Platform, Switch } from 'react-native';
import { prepareRemoteNotifications, setRemoteNotifications } from '../src/notifications';
import { useAdmin, usePrefs } from '../src/state';
import { Card, Chips, Copy, Kicker, Row, Screen } from '../src/ui';
import { privacy } from '../src/privacy';

const modes = { Claro: 'light', Escuro: 'dark' } as const;
export default function Settings() {
  const { prefs, prefsReady, update, theme } = usePrefs();
  const { admin, logout } = useAdmin();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState('');
  const [pushReady, setPushReady] = useState(false);
  useEffect(() => {
    let active = true;
    void prepareRemoteNotifications().then(() => { if (active) setPushReady(true); }).catch((e:unknown) => {
      if (active) setMessage(e instanceof Error ? e.message : 'Avisos indisponíveis.');
    });
    return () => { active = false; };
  }, []);
  async function notifications(enabled: boolean) {
    setBusy(true); setMessage('');
    try {
      await setRemoteNotifications(enabled);
      update((p) => ({ ...p, notifications: enabled, ...(!enabled&&Platform.OS==='web' ? {
        eventReminders:{}, indulgenceReminders:{}, novenas:Object.fromEntries(Object.entries(p.novenas).map(([key,value])=>[key,{day:value.day}])),
      } : {}) }));
    } catch (e) { setMessage(e instanceof Error ? e.message : 'Não foi possível alterar as notificações.'); }
    finally { setBusy(false); }
  }
  return <Screen title="Configurações" subtitle="Preferências deste dispositivo." back>
    <Card><Kicker>APARÊNCIA</Kicker><Copy bold size={18}>Tema</Copy><Chips values={Object.keys(modes)} current={prefs.mode === 'dark' ? 'Escuro' : 'Claro'} select={(mode) => update((p) => ({ ...p, mode: modes[mode as keyof typeof modes] }))} /></Card>
    <Row title="Avisos por push" subtitle={Platform.OS==='web' ? 'Receber avisos e ativar lembretes neste aparelho' : 'Receber novidades do grupo'} icon="notifications-outline" trailing={<Switch accessibilityLabel="Avisos por push" disabled={busy||!prefsReady||(!pushReady&&!prefs.notifications)} value={prefs.notifications} onValueChange={(value) => void notifications(value)} trackColor={{ true: theme.purple }} />} />
    {!!message && <Copy muted>{message}</Copy>}
    <Row title={admin ? 'Painel administrativo' : 'Acesso administrativo'} subtitle="Apenas para a equipe do Hope" icon="lock-closed-outline" onPress={() => router.push(admin ? '/admin' : '/admin/login')} />
    {admin && <Row title="Encerrar sessão administrativa" icon="log-out-outline" onPress={() => { void logout().catch(() => setMessage('Não foi possível limpar a sessão. Tente de novo.')); }} />}
    <Row title="Privacidade" icon="shield-checkmark-outline" onPress={() => setInfo(info === 'privacy' ? '' : 'privacy')} />
    {info === 'privacy' && <Card><Copy bold size={18}>Política de privacidade — Hope App</Copy>{privacy.map((paragraph) => <Copy key={paragraph}>{paragraph}</Copy>)}</Card>}
    <Row title="Sobre o Hope App" subtitle="Versão 1.0.0" icon="information-circle-outline" onPress={() => setInfo(info === 'about' ? '' : 'about')} />
    {info === 'about' && <Card><Copy>Uma casa digital para o grupo católico Hope: oração, encontros e serviço à comunidade.</Copy></Card>}
  </Screen>;
}
