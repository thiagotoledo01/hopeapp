import { router } from '../../src/navigation';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { dateOf, displayDate, field, titleOf, type Item } from '../../src/api';
import { ContentRow, itemId, publicPath, ResourceTile, rows, todayKey, useList } from '../../src/member';
import { Button, Copy, DateBadge, Feedback, Kicker, Pill, Reveal, Screen, SectionHeading, TileGrid, gradient, radius } from '../../src/ui';
import { WordCard } from '../../src/word-card';
import { InstallHint } from '../../src/install-hint';
import { ReleaseNotice } from '../../src/release-notice';
import { memberTones } from '../../src/member-tones';

function NextEvent({ item }: { item: Item }) {
  const date = field(item, 'data');
  const day = date && new Date(`${date}T12:00:00`);
  const detail = [displayDate(date), field(item, 'horario'), field(item, 'local')].filter(Boolean).join(' · ');
  return <Pressable accessibilityRole="button" accessibilityLabel={`Ver evento: ${titleOf(item)}. ${detail}`}
    onPress={() => router.push(publicPath('eventos', itemId('eventos', item)))}
    style={({ pressed }) => [styles.nextEvent, gradient('#3E1E86', '#1D0C42'), pressed && { opacity: 0.95, transform: [{ scale: 0.985 }] }]}>
    <View pointerEvents="none" aria-hidden style={styles.nextGlowAmber} />
    <View pointerEvents="none" aria-hidden style={styles.nextGlowCyan} />
    <View pointerEvents="none" aria-hidden style={styles.nextHairline} />
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
      {!!day && !Number.isNaN(day.valueOf()) && <DateBadge date={day} />}
      <View style={{ flex: 1, gap: 4 }}>
        <Kicker color={memberTones.amber.bright}>Próximo encontro</Kicker>
        <Text numberOfLines={2} style={{ color: '#FFFFFF', fontSize: 22, lineHeight: 25, fontWeight: '900', letterSpacing: -0.6 }}>{titleOf(item)}</Text>
      </View>
    </View>
    {!!detail && <Copy size={14} color="#D9CCEE">{detail}</Copy>}
    <Pill label="Ver evento" />
  </Pressable>;
}

export default function Home() {
  const now = new Date();
  const notices = useList('avisos');
  const events = useList('eventos', { de: todayKey(now), status: 'publicado', limit: '50' });
  const items = [...rows(notices)].sort((a, b) => dateOf(b).localeCompare(dateOf(a)));
  const isImportant = (item: Item) => item.fixado === true || ['importante', 'urgente'].includes(field(item, 'prioridade'));
  const important = items.filter(isImportant).slice(0, 2);
  const recent = items.filter((item) => !isImportant(item)).slice(0, 2);
  const next = rows(events).filter((item) => item.status === 'publicado' && Date.parse(field(item, 'inicioEm')) > now.valueOf())
    .sort((a, b) => Date.parse(field(a, 'inicioEm')) - Date.parse(field(b, 'inicioEm')))[0];
  const date = now.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  return <Screen title="Início" subtitle={date.charAt(0).toUpperCase() + date.slice(1)} settings tone="cyan" tabbed>
    <WordCard />
    <ReleaseNotice />
    <InstallHint />
    <Reveal delay={90} style={{ gap: 12 }}>
      {next ? <NextEvent item={next} /> : <>
        <SectionHeading kicker="AGENDA" title="Próximo encontro" dot={memberTones.lime.bright} />
        <Feedback loading={events.isPending} error={events.error} retry={() => void events.refetch()} empty="Nenhum encontro agendado no momento." />
        {events.hasNextPage && <Button label="Buscar mais eventos" variant="secondary" busy={events.isFetchingNextPage} onPress={() => void events.fetchNextPage()} />}
      </>}
    </Reveal>
    {(important.length > 0 || recent.length === 0) && <Reveal delay={150} style={{ gap: 12 }}>
      <SectionHeading kicker="MURAL" title={important.length ? 'Avisos importantes' : 'Avisos'} dot={memberTones.amber.bright} />
      <Feedback loading={notices.isPending} error={notices.error} retry={() => void notices.refetch()} empty={!items.length ? 'Ainda não há avisos.' : undefined} />
      {important.map((item) => <ContentRow resource="avisos" key={item.id} item={item} />)}
    </Reveal>}
    {!!recent.length && <Reveal delay={210} style={{ gap: 12 }}>
      <SectionHeading kicker="NOVIDADES" title="Avisos recentes" dot={memberTones.cyan.bright} action="Ver todos" onAction={() => router.push(publicPath('avisos'))} />
      {recent.map((item) => <ContentRow resource="avisos" key={item.id} item={item} />)}
    </Reveal>}
    <Reveal delay={270} style={{ gap: 14 }}>
      <SectionHeading kicker="DESCUBRA" title="Para você explorar" dot={memberTones.purple.bright} />
      <TileGrid>
        <ResourceTile resource="eventos" color="purple" />
        <ResourceTile resource="perguntas" color="rose" />
        <ResourceTile resource="novenas" color="amber" />
        <ResourceTile resource="galeria" color="cyan" />
      </TileGrid>
    </Reveal>
  </Screen>;
}

const styles = StyleSheet.create({
  nextEvent: { borderRadius: radius.tile, padding: 20, gap: 16, overflow: 'hidden', backgroundColor: '#2A1250' },
  nextGlowAmber: { position: 'absolute', width: 190, height: 190, borderRadius: 95, backgroundColor: 'rgba(246, 182, 79, 0.18)', right: -62, top: -86 },
  nextGlowCyan: { position: 'absolute', width: 160, height: 160, borderRadius: 80, backgroundColor: 'rgba(80, 205, 213, 0.12)', left: -70, bottom: -92 },
  nextHairline: { position: 'absolute', left: 18, right: 18, top: 0, height: 1, backgroundColor: 'rgba(255, 255, 255, 0.22)' },
});
