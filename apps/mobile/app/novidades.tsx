import { Text } from 'react-native';
import { APP_VERSION, releases } from '../src/releases';
import { usePrefs } from '../src/state';
import { Card, Copy, Kicker, Screen, fonts } from '../src/ui';

export default function Novidades() {
  const { theme } = usePrefs();
  return <Screen title="Novidades do app" subtitle={`Versão atual: ${APP_VERSION}`} back variant="news">
    {releases.map((release) => {
      const current = release.version === APP_VERSION;
      return <Card key={release.version} style={[{ padding: 22 }, current && { borderColor: '#E5C379' }]}>
        {current && <Kicker>VERSÃO ATUAL</Kicker>}
        <Text accessibilityRole="header" style={{ color: theme.text, fontFamily: fonts.serif, fontSize: 26, lineHeight: 32.5, fontWeight: '600' }}>Versão {release.version}</Text>
        {release.changes.map(change => <Copy key={change} size={14.5} style={{ lineHeight: 23.2 }}>{`• ${change}`}</Copy>)}
      </Card>;
    })}
  </Screen>;
}
