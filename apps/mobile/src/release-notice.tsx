import { Text, View } from 'react-native';
import { router } from './navigation';
import { currentRelease, hasUnseenRelease } from './releases';
import { usePrefs } from './state';
import { Action, Button, Card, Copy, Kicker, fonts } from './ui';

export function ReleaseNotice() {
  const { prefs, prefsReady, theme, update } = usePrefs();
  if (!prefsReady || !hasUnseenRelease(prefs.releaseSeen)) return null;
  return <Card style={{ borderColor: theme.dark ? 'rgba(231, 198, 139, 0.55)' : '#D9B566' }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <View style={{ flex: 1, gap: 3 }}>
        <Kicker>NOVIDADES DO HOPE APP</Kicker>
        <Text style={{ color: theme.text, fontFamily: fonts.serif, fontSize: 21, lineHeight: 27, fontWeight: '700' }}>Versão {currentRelease.version}</Text>
      </View>
      <Action quiet icon="close-outline" label={`Dispensar aviso da versão ${currentRelease.version}`}
        onPress={() => update((p) => ({ ...p, releaseSeen: currentRelease.version }))} />
    </View>
    {currentRelease.changes.map(change => <Copy key={change} size={14} muted style={{ lineHeight: 21 }}>{`• ${change}`}</Copy>)}
    <Button label="Ver histórico de versões" icon="time-outline" variant="secondary" onPress={() => router.push('/novidades')} />
  </Card>;
}
