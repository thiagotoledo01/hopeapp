import { router } from '../../src/navigation';
import { ResourceTile } from '../../src/member';
import { Reveal, Row, Screen, SectionHeading, TileGrid } from '../../src/ui';
import { memberTones } from '../../src/member-tones';
import { savedGospelDates } from '../../src/saved-gospels';
import { usePrefs } from '../../src/state';

export default function More() {
  const { prefs } = usePrefs();
  const saved = savedGospelDates(prefs.saved).length;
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
      <Row title="Evangelhos salvos" subtitle={saved ? `${saved} ${saved === 1 ? 'evangelho guardado para reler' : 'evangelhos guardados para reler'}` : 'As palavras que você guardou para reler'} icon="bookmark-outline" tone={memberTones.amber.bright} onPress={() => router.push('/salvos')} />
      <Row title="Configurações" subtitle="Aparência, notificações e acesso administrativo" icon="settings-outline" onPress={() => router.push('/configuracoes')} />
    </Reveal>
  </Screen>;
}
