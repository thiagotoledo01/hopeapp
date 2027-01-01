import { router } from '../src/navigation';
import { useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { useAdmin, usePrefs } from '../src/state';
import { Button, Card, Copy, Group, Kicker, Row, Screen, fonts, goldGradient } from '../src/ui';
import { privacy } from '../src/privacy';
import { useNotificationSettings } from '../src/use-notification-settings';
import { APP_VERSION } from '../src/releases';
import { NotificationTest } from '../src/install-hint';

const modes = { Claro: 'light', Escuro: 'dark' } as const;
export default function Settings() {
  const { prefs, prefsReady, update, theme } = usePrefs();
  const { admin, logout } = useAdmin();
  const [message, setMessage] = useState('');
  const { busy, message: pushMessage, pushReady, notifications, retry } = useNotificationSettings();
  const [info, setInfo] = useState('');
  return <Screen title="Configurações" subtitle="Preferências deste dispositivo" back variant="settings">
    <Card style={{ padding: 18 }}>
      <Kicker>APARÊNCIA</Kicker>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        {Object.keys(modes).map((mode) => {
          const active = (prefs.mode === 'dark' ? 'Escuro' : 'Claro') === mode;
          return <Pressable key={mode} accessibilityRole="button" accessibilityLabel={`Tema ${mode}`} accessibilityState={{ selected: active }}
            onPress={() => update((p) => ({ ...p, mode: modes[mode as keyof typeof modes] }))}
            style={({ pressed }) => [styles.modeButton, active
              ? { backgroundColor: '#EFD08C', borderColor: 'transparent', ...goldGradient(100) }
              : { backgroundColor: 'transparent', borderColor: theme.cardBorder }, pressed && { opacity: 0.9 }]}>
            <Text style={{ color: active ? theme.onGold : theme.text, fontFamily: fonts.sans, fontSize: 15.5, fontWeight: '700' }}>{mode}</Text>
          </Pressable>;
        })}
      </View>
    </Card>
    <Group>
      <Row title="Avisos por push" subtitle="Avisos e lembretes neste aparelho" icon="notifications-outline" ring="blueCyan"
        trailing={<Switch accessibilityLabel="Avisos por push" disabled={busy || !prefsReady || (!pushReady && !prefs.notifications)} value={prefs.notifications} onValueChange={(value) => void notifications(value)} trackColor={{ false: theme.cardBorder, true: '#E3B662' }} thumbColor="#FFFFFF" ios_backgroundColor={theme.cardBorder} />} />
      <Row title={admin ? 'Painel administrativo' : 'Acesso administrativo'} subtitle="Apenas para a equipe do Hope" icon="lock-closed-outline" ring="purpleBlue" onPress={() => router.push(admin ? '/admin' : '/admin/login')} />
      {admin && <Row title="Encerrar sessão administrativa" subtitle="Sair do painel neste aparelho" icon="log-out-outline" ring="pinkOrange" onPress={() => { void logout().catch(() => setMessage('Não foi possível limpar a sessão. Tente de novo.')); }} />}
      <Row title="Privacidade" subtitle="Seus dados neste aparelho" icon="shield-checkmark-outline" ring="pinkPurple" onPress={() => setInfo(info === 'privacy' ? '' : 'privacy')} />
      <Row title="Créditos do app" subtitle="Programação e ideias" icon="people-outline" ring="amberOrange" onPress={() => router.push('/creditos')} />
      <Row title="Novidades do app" subtitle="Histórico de versões" icon="sparkles-outline" ring="greenCyan" onPress={() => router.push('/novidades')} />
      <Row title="Sobre o Hope App" subtitle={`Versão ${APP_VERSION}`} icon="information-circle-outline" ring="blueCyan" onPress={() => setInfo(info === 'about' ? '' : 'about')} />
    </Group>
    {prefs.notifications && <NotificationTest />}
    {(!!pushMessage || !!message) && <View style={{ gap: 10 }}>
      {!!pushMessage && <Copy muted size={13.5} center>{pushMessage}</Copy>}
      {!!pushMessage && !pushReady && <Button label="Tentar carregar avisos" variant="secondary" onPress={retry} />}
      {!!message && <Copy muted size={13.5} center>{message}</Copy>}
    </View>}
    {info === 'privacy' && <Card>
      <Kicker>PRIVACIDADE</Kicker>
      <Text style={{ color: theme.text, fontFamily: fonts.serif, fontSize: 22, lineHeight: 28, fontWeight: '700' }}>Política de privacidade — Hope App</Text>
      {privacy.map((paragraph) => <Copy key={paragraph} size={14} style={{ lineHeight: 21 }}>{paragraph}</Copy>)}
    </Card>}
    {info === 'about' && <Card>
      <Kicker>SOBRE O HOPE APP</Kicker>
      <Text style={{ color: theme.text, fontFamily: fonts.serif, fontSize: 22, lineHeight: 28, fontWeight: '700' }}>Hope App · versão {APP_VERSION}</Text>
      <Copy>Uma casa digital para o grupo católico Hope: oração, encontros e serviço à comunidade.</Copy>
    </Card>}
  </Screen>;
}

const styles = StyleSheet.create({
  modeButton: { flex: 1, minHeight: 48, borderRadius: 999, borderWidth: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
});
