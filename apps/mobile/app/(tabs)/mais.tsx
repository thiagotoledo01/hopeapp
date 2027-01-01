import { StyleSheet } from 'react-native';
import { publicPath } from '../../src/member';
import { router } from '../../src/navigation';
import { Group, Kicker, Reveal, Row, Screen } from '../../src/ui';

export default function More() {
  return <Screen title="Mais" subtitle="Tudo o que o Hope tem para oferecer" tone="cyan" tabbed variant="more">
    <Reveal style={{ gap: 16 }}>
      <Kicker style={styles.kicker}>COMUNIDADE</Kicker>
      <Group rowPadding={15}>
        <Row title="Avisos" subtitle="A vida do grupo" icon="megaphone-outline" ring="blueCyan" onPress={() => router.push(publicPath('avisos'))} />
        <Row title="Hopiou" subtitle="Encontros e voluntariados" icon="calendar-outline" ring="indigoCyan" onPress={() => router.push(publicPath('eventos'))} />
        <Row title="Hope Responde" subtitle="Dúvidas sobre a fé" icon="chatbubble-outline" ring="pinkOrange" onPress={() => router.push(publicPath('perguntas'))} />
        <Row title="Sugestões" subtitle="Compartilhe anonimamente" icon="bulb-outline" ring="amberOrange" onPress={() => router.push(publicPath('sugestoes'))} />
        <Row title="Hope Fit" subtitle="Saúde, amizade e fé" icon="pulse-outline" ring="greenCyan" onPress={() => router.push(publicPath('hope-fit'))} />
        <Row title="Galeria" subtitle="Nossos momentos" icon="image-outline" ring="purplePink" onPress={() => router.push(publicPath('galeria'))} />
      </Group>
    </Reveal>
    <Reveal delay={110} style={{ gap: 16, paddingTop: 8 }}>
      <Kicker style={styles.kicker}>SEU APLICATIVO</Kicker>
      <Group rowPadding={22}>
        <Row title="Notificações" onPress={() => router.push(publicPath('notificacoes'))} />
        <Row title="Evangelhos salvos" onPress={() => router.push('/salvos')} />
        <Row title="Configurações" onPress={() => router.push('/configuracoes')} />
      </Group>
    </Reveal>
  </Screen>;
}

const styles = StyleSheet.create({
  kicker: { fontWeight: '700' },
});
