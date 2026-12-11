import { router } from '../../src/navigation';
import { Pressable, Text, View } from 'react-native';
import { dateOf, displayDate, field, titleOf, type Item } from '../../src/api';
import { ContentRow, itemId, publicPath, ResourceTile, rows, todayKey, useList } from '../../src/member';
import { Button, Copy, Feedback, Kicker, Pill, Reveal, Screen, SectionHeading, TileGrid, gradient, radius } from '../../src/ui';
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
    style={({ pressed }) => [{ borderRadius: radius.tile, padding: 20, gap: 16, overflow: 'hidden', backgroundColor: '#2A1250', transform: [{ scale: pressed ? 0.98 : 1 }] }, gradient('#3B1A73', '#1B0B38')]}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
      {!!day && !Number.isNaN(day.valueOf()) && <View aria-hidden style={{ minWidth: 64, paddingVertical: 8, alignItems: 'center', backgroundColor: memberTones.amber.bright, borderRadius: 18 }}>
        <Copy bold size={12} color="#2A1250">{day.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '').toUpperCase()}</Copy>
        <Text style={{ color: '#2A1250', fontSize: 30, lineHeight: 32, fontWeight: '900', letterSpacing: -1 }}>{day.getDate()}</Text>
      </View>}
      <View style={{ flex: 1, gap: 4 }}>
        <Kicker color={memberTones.amber.bright}>PRÓXIMO ENCONTRO</Kicker>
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
