import { View } from 'react-native';
import { router } from './navigation';
import { currentRelease, hasUnseenRelease } from './releases';
import { usePrefs } from './state';
import { Action, Button, Card, Copy, Kicker } from './ui';

export function ReleaseNotice() {
  const { prefs, prefsReady, theme, update } = usePrefs();
  if (!prefsReady || !hasUnseenRelease(prefs.releaseSeen)) return null;
  return <Card style={{ backgroundColor: theme.soft }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <View style={{ flex: 1, gap: 3 }}>
        <Kicker>NOVIDADES DO HOPE APP</Kicker>
        <Copy bold size={19}>Versão {currentRelease.version}</Copy>
      </View>
      <Action icon="close-outline" label={`Dispensar aviso da versão ${currentRelease.version}`}
        onPress={() => update((p) => ({ ...p, releaseSeen: currentRelease.version }))} />
    </View>
    {currentRelease.changes.map(change => <Copy key={change} size={14}>{change}</Copy>)}
    <Button label="Ver histórico de versões" icon="time-outline" variant="secondary" onPress={() => router.push('/novidades')} />
  </Card>;
}
