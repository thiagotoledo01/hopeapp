import { ResourceLink } from '../../src/member';
import { router } from '../../src/navigation';
import { Copy, Row, Screen } from '../../src/ui';
import { MarianCard } from '../../src/word-card';
import { memberTones } from '../../src/member-tones';

export default function Prayer() {
  return <Screen title="Oração" subtitle="Reserve um momento para Deus." tone="purple">
    <MarianCard />
    <ResourceLink resource="liturgia" />
    <Row title="Indulgências" subtitle="Datas, orientações e lembretes" icon="sparkles-outline" tone={memberTones.amber.bright} onPress={() => router.push('/indulgencias')} />
    <Copy size={20} bold>Vida de oração</Copy>
    <ResourceLink resource="oracoes" /><ResourceLink resource="intencoes" /><ResourceLink resource="novenas" />
  </Screen>;
}
