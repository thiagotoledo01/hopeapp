import { router } from '../src/navigation';
import { useState } from 'react';
import { Platform, Switch } from 'react-native';
import { useAdmin, usePrefs } from '../src/state';
import { Button, Card, Chips, Copy, Kicker, Row, Screen } from '../src/ui';
import { privacy } from '../src/privacy';
import { useNotificationSettings } from '../src/use-notification-settings';
import { memberTones } from '../src/member-tones';
import { APP_VERSION } from '../src/releases';

const modes = { Claro: 'light', Escuro: 'dark' } as const;
export default function Settings() {
  const { prefs, prefsReady, update, theme } = usePrefs();
  const { admin, logout } = useAdmin();
  const [message, setMessage] = useState('');
  const { busy, message: pushMessage, pushReady, notifications, retry } = useNotificationSettings();
  const [info, setInfo] = useState('');
  return <Screen title="Configurações" subtitle="Preferências deste dispositivo." back hero={{ kicker: 'DO SEU JEITO', icon: 'settings-outline', color: 'cyan' }}>
    <Card><Kicker>APARÊNCIA</Kicker><Copy bold size={18}>Tema</Copy><Chips values={Object.keys(modes)} current={prefs.mode === 'dark' ? 'Escuro' : 'Claro'} select={(mode) => update((p) => ({ ...p, mode: modes[mode as keyof typeof modes] }))} /></Card>
    <Row title="Avisos por push" subtitle={Platform.OS==='web' ? 'Receber avisos e ativar lembretes neste aparelho' : 'Receber novidades do grupo'} icon="notifications-outline" tone={memberTones.cyan.bright} trailing={<Switch accessibilityLabel="Avisos por push" disabled={busy||!prefsReady||(!pushReady&&!prefs.notifications)} value={prefs.notifications} onValueChange={(value) => void notifications(value)} trackColor={{ true: theme.purple }} />} />
    {!!pushMessage && <Copy muted>{pushMessage}</Copy>}
    {!!pushMessage && !pushReady && <Button label="Tentar carregar avisos" variant="secondary" onPress={retry} />}
    {!!message && <Copy muted>{message}</Copy>}
    <Row title={admin ? 'Painel administrativo' : 'Acesso administrativo'} subtitle="Apenas para a equipe do Hope" icon="lock-closed-outline" tone={memberTones.purple.bright} onPress={() => router.push(admin ? '/admin' : '/admin/login')} />
    {admin && <Row title="Encerrar sessão administrativa" icon="log-out-outline" tone={theme.red} onPress={() => { void logout().catch(() => setMessage('Não foi possível limpar a sessão. Tente de novo.')); }} />}
    <Row title="Privacidade" icon="shield-checkmark-outline" tone={memberTones.lime.bright} onPress={() => setInfo(info === 'privacy' ? '' : 'privacy')} />
    {info === 'privacy' && <Card><Copy bold size={18}>Política de privacidade — Hope App</Copy>{privacy.map((paragraph) => <Copy key={paragraph}>{paragraph}</Copy>)}</Card>}
    <Row title="Créditos do app" subtitle="Programação e ideias" icon="people-outline" tone={memberTones.amber.bright} onPress={() => router.push('/creditos')} />
    <Row title="Novidades do app" subtitle="Histórico de versões" icon="sparkles-outline" tone={memberTones.purple.bright} onPress={() => router.push('/novidades')} />
    <Row title="Sobre o Hope App" subtitle={`Versão ${APP_VERSION}`} icon="information-circle-outline" tone={memberTones.cyan.bright} onPress={() => setInfo(info === 'about' ? '' : 'about')} />
    {info === 'about' && <Card><Copy>Uma casa digital para o grupo católico Hope: oração, encontros e serviço à comunidade.</Copy></Card>}
  </Screen>;
}
