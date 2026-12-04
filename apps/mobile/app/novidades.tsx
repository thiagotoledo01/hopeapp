import { APP_VERSION, releases } from '../src/releases';
import { Card, Copy, Kicker, Screen } from '../src/ui';

export default function Novidades() {
  return <Screen title="Novidades do app" subtitle={`Versão atual: ${APP_VERSION}`} back tone="amber">
    {releases.map((release) => <Card key={release.version}>
      {release.version === APP_VERSION && <Kicker>VERSÃO ATUAL</Kicker>}
      <Copy size={20} bold>Versão {release.version}</Copy>
      {release.changes.map(change => <Copy key={change}>• {change}</Copy>)}
    </Card>)}
  </Screen>;
}
