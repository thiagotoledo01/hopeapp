import { Text, View } from 'react-native';
import { APP_VERSION, releases } from '../src/releases';
import { usePrefs } from '../src/state';
import { Card, Copy, Kicker, Screen, gradient, lift, radius } from '../src/ui';

export default function Novidades() {
  const { theme } = usePrefs();
  return <Screen title="Novidades do app" subtitle={`Versão atual: ${APP_VERSION}`} back hero={{ kicker: 'HISTÓRICO DE VERSÕES', icon: 'sparkles-outline', color: 'purple' }}>
    {releases.map((release) => release.version === APP_VERSION
      ? <View key={release.version} style={[{ borderRadius: radius.tile, padding: 20, gap: 8, overflow: 'hidden', backgroundColor: '#321865' }, gradient('#3E1E86', '#1D0C42'), lift(theme, 2)]}>
        <View pointerEvents="none" aria-hidden style={{ position: 'absolute', width: 180, height: 180, borderRadius: 90, backgroundColor: 'rgba(246, 182, 79, 0.17)', right: -60, top: -98 }} />
        <View pointerEvents="none" aria-hidden style={{ position: 'absolute', width: 150, height: 150, borderRadius: 75, backgroundColor: 'rgba(80, 205, 213, 0.12)', left: -70, bottom: -92 }} />
        <View pointerEvents="none" aria-hidden style={{ position: 'absolute', left: 18, right: 18, top: 0, height: 1, backgroundColor: 'rgba(255, 255, 255, 0.22)' }} />
        <Kicker color="#FFF2D6">VERSÃO ATUAL</Kicker>
        <Text style={{ color: '#FFFFFF', fontSize: 22, lineHeight: 26, fontWeight: '900', letterSpacing: -0.5 }}>Versão {release.version}</Text>
        {release.changes.map(change => <Copy key={change} size={14} color="#F8F2FF">• {change}</Copy>)}
      </View>
      : <Card key={release.version}>
        <Copy size={20} bold>Versão {release.version}</Copy>
        {release.changes.map(change => <Copy key={change}>• {change}</Copy>)}
      </Card>)}
  </Screen>;
}
