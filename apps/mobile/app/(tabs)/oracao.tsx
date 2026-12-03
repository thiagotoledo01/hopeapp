import { ResourceLink } from '../../src/member';
import { router } from '../../src/navigation';
import { Copy, Row, Screen } from '../../src/ui';
import { WordCard } from '../../src/word-card';

export default function Prayer() {
  return <Screen title="Oração" subtitle="Reserve um momento para Deus." tone="purple">
    <WordCard />
    <Row title="Indulgências" subtitle="Datas, orientações e lembretes" icon="sparkles-outline" onPress={() => router.push('/indulgencias')} />
    <Copy size={20} bold>Vida de oração</Copy>
    <ResourceLink resource="oracoes" /><ResourceLink resource="intencoes" /><ResourceLink resource="novenas" />
  </Screen>;
}
