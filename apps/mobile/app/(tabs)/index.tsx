import { router } from '../../src/navigation';
import { View } from 'react-native';
import { dateOf, field, type Item } from '../../src/api';
import { ContentRow, publicPath, rows, todayKey, useList } from '../../src/member';
import { Button, Copy, Feedback, Icon, Screen, type IconName } from '../../src/ui';
import { WordCard } from '../../src/word-card';
import { InstallHint } from '../../src/install-hint';

function SectionTitle({ icon, children }: { icon: IconName; children: string }) {
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Icon name={icon} size={20} /><Copy bold size={20}>{children}</Copy></View>;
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
    <InstallHint />
    <WordCard />
    {(important.length > 0 || recent.length === 0) && <SectionTitle icon="megaphone-outline">{important.length ? 'Avisos importantes' : 'Avisos'}</SectionTitle>}
    <Feedback loading={notices.isPending} error={notices.error} retry={() => void notices.refetch()} empty={!items.length ? 'Ainda não há avisos.' : undefined} />
    {important.map((item) => <ContentRow resource="avisos" key={item.id} item={item} />)}
    {!!recent.length && <SectionTitle icon="megaphone-outline">Avisos recentes</SectionTitle>}
    {recent.map((item) => <ContentRow resource="avisos" key={item.id} item={item} />)}
    {!!items.length && <Button label="Ver todos os avisos" variant="secondary" onPress={() => router.push(publicPath('avisos'))} />}
    <SectionTitle icon="calendar-outline">Próximo compromisso</SectionTitle>
    <Feedback loading={events.isPending} error={events.error} retry={() => void events.refetch()} empty={!next ? 'Nenhum compromisso encontrado.' : undefined} />
    {next && <ContentRow resource="eventos" item={next} />}
    {!next && events.hasNextPage && <Button label="Buscar mais eventos" variant="secondary" busy={events.isFetchingNextPage} onPress={() => void events.fetchNextPage()} />}
  </Screen>;
}
