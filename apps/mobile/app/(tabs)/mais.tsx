import { router } from '../../src/navigation';
import { ResourceTile } from '../../src/member';
import { Reveal, Row, Screen, SectionHeading, TileGrid } from '../../src/ui';
import { memberTones } from '../../src/member-tones';

export default function More() {
  return <Screen title="Mais" subtitle="Descubra tudo o que o Hope tem para oferecer." tone="cyan" tabbed>
    <Reveal style={{ gap: 14 }}>
      <SectionHeading kicker="VIVA O HOPE" title="Comunidade" dot={memberTones.cyan.bright} />
      <TileGrid>
        <ResourceTile resource="avisos" color="cyan" />
        <ResourceTile resource="eventos" color="purple" />
        <ResourceTile resource="perguntas" color="rose" />
        <ResourceTile resource="sugestoes" color="amber" />
        <ResourceTile resource="hope-fit" color="lime" />
        <ResourceTile resource="galeria" color="purple" />
      </TileGrid>
    </Reveal>
    <Reveal delay={120} style={{ gap: 12 }}>
      <SectionHeading kicker="PERSONALIZE" title="Seu aplicativo" dot={memberTones.amber.bright} />
      <TileGrid><ResourceTile resource="notificacoes" color="amber" tall cta="Ver notificações" /></TileGrid>
      <Row title="Configurações" subtitle="Aparência, notificações e acesso administrativo" icon="settings-outline" onPress={() => router.push('/configuracoes')} />
    </Reveal>
  </Screen>;
}
