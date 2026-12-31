import { ResourceTile } from '../../src/member';
import { router } from '../../src/navigation';
import { FeatureTile, Reveal, Screen, SectionHeading, TileGrid } from '../../src/ui';
import { MarianCard } from '../../src/word-card';
import { memberTones } from '../../src/member-tones';

export default function Prayer() {
  return <Screen title="Oração" subtitle="Reserve um momento para Deus." tone="purple" tabbed hero={{ kicker: 'PAUSA PARA REZAR', icon: 'heart-outline', color: 'purple' }}>
    <MarianCard />
    <Reveal delay={80}>
      <TileGrid><ResourceTile resource="liturgia" color="purple" tall kicker="TODOS OS DIAS" cta="Ler a liturgia" /></TileGrid>
    </Reveal>
    <Reveal delay={160} style={{ gap: 14 }}>
      <SectionHeading kicker="CAMINHE COM A IGREJA" title="Vida de oração" dot={memberTones.amber.bright} />
      <TileGrid>
        <ResourceTile resource="oracoes" color="lime" />
        <ResourceTile resource="novenas" color="rose" />
        <ResourceTile resource="intencoes" color="amber" />
        <FeatureTile title="Indulgências" subtitle="Datas, orientações e lembretes" icon="sparkles-outline" color="cyan" onPress={() => router.push('/indulgencias')} />
      </TileGrid>
    </Reveal>
  </Screen>;
}
