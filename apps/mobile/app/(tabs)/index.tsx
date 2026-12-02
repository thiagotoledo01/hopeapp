import { router } from '../../src/navigation';
import { View } from 'react-native';
import { dateOf, displayDate, field, titleOf, type Item } from '../../src/api';
import { ContentRow, itemId, publicPath, rows, todayKey, useList } from '../../src/member';
import { usePrefs } from '../../src/state';
import { Button, Card, Copy, Feedback, Icon, Kicker, Screen, type IconName } from '../../src/ui';
import { WordCard } from '../../src/word-card';
import { InstallHint } from '../../src/install-hint';

function SectionTitle({ icon, children }: { icon: IconName; children: string }) {
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Icon name={icon} size={20} /><Copy bold size={20}>{children}</Copy></View>;
}

function NextEvent({ item }: { item: Item }) {
  const { theme } = usePrefs();
  const date = field(item, 'data');
  const day = date && new Date(`${date}T12:00:00`);
  return <Card>
    <Kicker>PRÓXIMO ENCONTRO</Kicker>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      {!!day && !Number.isNaN(day.valueOf()) && <View accessible={false} style={{ minWidth: 56, padding: 6, alignItems: 'center', backgroundColor: theme.soft, borderRadius: 13 }}>
        <Copy bold size={22} color={theme.accent}>{day.getDate()}</Copy>
        <Copy bold size={11} color={theme.accent}>{day.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '').toUpperCase()}</Copy>
      </View>}
      <View style={{ flex: 1, gap: 2 }}>
        <Copy bold size={19}>{titleOf(item)}</Copy>
        <Copy size={13} muted>{[displayDate(date), field(item, 'horario'), field(item, 'local')].filter(Boolean).join(' · ')}</Copy>
      </View>
    </View>
    <Button label="Ver evento" icon="arrow-forward-outline" onPress={() => router.push(publicPath('eventos', itemId('eventos', item)))} />
  </Card>;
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
  return <Screen title="Início" subtitle={date.charAt(0).toUpperCase() + date.slice(1)} settings>
    <WordCard />
    <InstallHint />
    {next ? <NextEvent item={next} /> : <>
      <SectionTitle icon="calendar-outline">Próximo encontro</SectionTitle>
      <Feedback loading={events.isPending} error={events.error} retry={() => void events.refetch()} empty="Nenhum encontro agendado no momento." />
      {events.hasNextPage && <Button label="Buscar mais eventos" variant="secondary" busy={events.isFetchingNextPage} onPress={() => void events.fetchNextPage()} />}
    </>}
    {(important.length > 0 || recent.length === 0) && <SectionTitle icon="megaphone-outline">{important.length ? 'Avisos importantes' : 'Avisos'}</SectionTitle>}
    <Feedback loading={notices.isPending} error={notices.error} retry={() => void notices.refetch()} empty={!items.length ? 'Ainda não há avisos.' : undefined} />
    {important.map((item) => <ContentRow resource="avisos" key={item.id} item={item} />)}
    {!!recent.length && <SectionTitle icon="megaphone-outline">Avisos recentes</SectionTitle>}
    {recent.map((item) => <ContentRow resource="avisos" key={item.id} item={item} />)}
    {!!items.length && <Button label="Ver todos os avisos" variant="secondary" onPress={() => router.push(publicPath('avisos'))} />}
  </Screen>;
}
