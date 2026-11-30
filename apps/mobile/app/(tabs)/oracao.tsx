import { ResourceLink } from '../../src/member';
import { Copy, Screen } from '../../src/ui';
import { WordCard } from '../../src/word-card';

export default function Prayer() {
  return <Screen title="Oração" subtitle="Reserve um momento para Deus.">
    <WordCard />
    <Copy size={20} bold>Vida de oração</Copy>
    <ResourceLink resource="oracoes" /><ResourceLink resource="intencoes" /><ResourceLink resource="novenas" />
  </Screen>;
}
