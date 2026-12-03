import { router } from '../../src/navigation';
import { ResourceLink } from '../../src/member';
import { Copy, Row, Screen } from '../../src/ui';

export default function More() {
  return <Screen title="Mais" subtitle="Descubra tudo o que o Hope tem para oferecer." tone="cyan">
    <Copy size={18} bold>Comunidade</Copy>
    <ResourceLink resource="avisos" /><ResourceLink resource="eventos" /><ResourceLink resource="perguntas" /><ResourceLink resource="sugestoes" /><ResourceLink resource="hope-fit" /><ResourceLink resource="galeria" />
    <Copy size={18} bold>Seu aplicativo</Copy>
    <ResourceLink resource="notificacoes" />
    <Row title="Configurações" subtitle="Aparência, notificações e acesso administrativo" icon="settings-outline" onPress={() => router.push('/configuracoes')} />
  </Screen>;
}
