import { StyleSheet, Text, View } from 'react-native';
import { dateOf, displayDate, field, titleOf } from '../../src/api';
import { ContentRow, itemId, publicPath, rows, todayKey, useList } from '../../src/member';
import { Group, Reveal, Row, Screen, SectionHeading, fonts } from '../../src/ui';
import { WordCard } from '../../src/word-card';
import { InstallHint } from '../../src/install-hint';
import { ReleaseNotice } from '../../src/release-notice';
import { usePrefs } from '../../src/state';
import { router } from '../../src/navigation';

export default function Home() {
  const { theme } = usePrefs();
  const now = new Date();
  const notices = useList('avisos');
  const events = useList('eventos', { de: todayKey(now), status: 'publicado', limit: '50' });
  const items = [...rows(notices)].sort((a, b) => dateOf(b).localeCompare(dateOf(a)));
  const isImportant = (item: typeof items[number]) => item.fixado === true || ['importante', 'urgente'].includes(field(item, 'prioridade'));
  const important = items.filter(isImportant).slice(0, 2);
  const next = rows(events).filter((item) => item.status === 'publicado' && Date.parse(field(item, 'inicioEm')) > now.valueOf())
    .sort((a, b) => Date.parse(field(a, 'inicioEm')) - Date.parse(field(b, 'inicioEm')))[0];
  const nextDetail = next ? [displayDate(field(next, 'data') || dateOf(next)), field(next, 'horario'), field(next, 'local')].filter(Boolean).join(' · ') || titleOf(next) : '';
  const nextSubtitle = events.isPending ? 'Carregando…' : next ? nextDetail : events.error ? 'Não foi possível carregar agora.' : 'Nenhum encontro agendado';
  const noticeSubtitle = notices.isPending ? 'Carregando…' : items.length ? titleOf(important[0] ?? items[0]!) : notices.error ? 'Não foi possível carregar agora.' : 'Ainda não há avisos';
  const weekday = now.toLocaleDateString('pt-BR', { weekday: 'long' }).replace('-feira', '');
  const month = now.toLocaleDateString('pt-BR', { month: 'long' });
  const dateLine = `${weekday} · ${now.getDate()} de ${month}`.toUpperCase();

  return <Screen settings tone="cyan" tabbed variant="home">
    <View style={styles.greeting}>
      <Text accessibilityRole="header" style={[styles.greetingTitle, { color: theme.text }]}>Início</Text>
      <Text style={[styles.greetingDate, { color: theme.muted }]}>{dateLine}</Text>
    </View>
    <WordCard />
    <Group>
      <Row title="Próximo encontro" subtitle={nextSubtitle} style={styles.cardRow}
        onPress={() => next ? router.push(publicPath('eventos', itemId('eventos', next))) : router.push(publicPath('eventos'))} />
      <Row title="Avisos" subtitle={noticeSubtitle} style={styles.cardRow} onPress={() => router.push(publicPath('avisos'))} />
    </Group>
    <ReleaseNotice />
    <InstallHint />
    {important.length > 0 && <Reveal delay={90} style={{ gap: 12 }}>
      <SectionHeading title="Avisos importantes" />
      {important.map((item) => <ContentRow resource="avisos" key={item.id} item={item} />)}
    </Reveal>}
    <Reveal delay={150} style={{ gap: 20 }}>
      <SectionHeading title="Para você explorar" />
      <Group plain>
        <Row title="Hopiou" subtitle="Encontros e voluntariados" icon="calendar-outline" ring="indigoCyan" onPress={() => router.push(publicPath('eventos'))} />
        <Row title="Hope Responde" subtitle="Dúvidas sobre a fé" icon="chatbubble-outline" ring="pinkOrange" onPress={() => router.push(publicPath('perguntas'))} />
        <Row title="Novenas" subtitle="Um dia de cada vez" icon="flame-outline" ring="amberOrange" onPress={() => router.push(publicPath('novenas'))} />
        <Row title="Galeria" subtitle="Nossos momentos" icon="image-outline" ring="greenCyan" onPress={() => router.push(publicPath('galeria'))} />
      </Group>
    </Reveal>
  </Screen>;
}

const styles = StyleSheet.create({
  greeting: { alignItems: 'center', gap: 6, paddingTop: 20, paddingBottom: 2 },
  greetingTitle: { fontFamily: fonts.serif, fontStyle: 'italic', fontWeight: '500', fontSize: 34, lineHeight: 34, textAlign: 'center' },
  greetingDate: { fontFamily: fonts.sans, fontSize: 11.5, lineHeight: 17, letterSpacing: 3.68, textAlign: 'center' },
  cardRow: { paddingVertical: 15 },
});
