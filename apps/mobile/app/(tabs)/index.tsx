import { router } from '../../src/navigation';
import { Pressable, View } from 'react-native';
import { dateOf, displayDate, field, titleOf, type Item } from '../../src/api';
import { ContentRow, itemId, publicPath, rows, todayKey, useList } from '../../src/member';
import { usePrefs } from '../../src/state';
import { Button, Copy, Feedback, Icon, Row, Screen, type IconName } from '../../src/ui';
import { WordCard } from '../../src/word-card';
import { InstallHint } from '../../src/install-hint';
import { ReleaseNotice } from '../../src/release-notice';
import { memberTones, type MemberTone } from '../../src/member-tones';

function SectionTitle({ children, tone, icon }: { children: string; tone: MemberTone; icon: IconName }) {
  const { theme } = usePrefs();
  const color = memberTones[tone];
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
    <View style={{ width: 30, height: 30, borderRadius: 9, justifyContent: 'center', alignItems: 'center', backgroundColor: `${color.bright}${theme.dark ? '38' : '54'}` }}>
      <Icon name={icon} color={color[theme.dark ? 'dark' : 'light']} size={17} />
    </View>
    <Copy bold size={19}>{children}</Copy>
  </View>;
}

function NextEvent({ item }: { item: Item }) {
  const { theme } = usePrefs();
  const date = field(item, 'data');
  const day = date && new Date(`${date}T12:00:00`);
  const detail = [displayDate(date), field(item, 'horario'), field(item, 'local')].filter(Boolean).join(' · ');
  return <Pressable accessibilityRole="button" accessibilityLabel={`Ver evento: ${titleOf(item)}. ${detail}`}
    onPress={() => router.push(publicPath('eventos', itemId('eventos', item)))}
    style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 11, padding: 10, borderRadius: 13, borderWidth: 1, borderColor: theme.line, backgroundColor: pressed ? theme.soft : theme.surface })}>
    {!!day && !Number.isNaN(day.valueOf()) && <View aria-hidden style={{ minWidth: 47, paddingVertical: 4, alignItems: 'center', backgroundColor: `${memberTones.lime.bright}54`, borderRadius: 10 }}>
      <Copy bold size={11} color={memberTones.lime[theme.dark ? 'dark' : 'light']}>{day.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '').toUpperCase()}</Copy>
      <Copy bold size={21} color={memberTones.lime[theme.dark ? 'dark' : 'light']}>{day.getDate()}</Copy>
    </View>}
    <View style={{ flex: 1, gap: 2 }}>
      <Copy bold>{titleOf(item)}</Copy>
      <Copy size={13} muted>{detail}</Copy>
    </View>
    <Icon name="chevron-forward" size={16} />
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
  return <Screen title="Início" subtitle={date.charAt(0).toUpperCase() + date.slice(1)} settings tone="cyan">
    <WordCard />
    <InstallHint />
    <ReleaseNotice />
    <View style={{ gap: 7 }}>
      <SectionTitle icon="calendar-outline" tone="lime">Próximo encontro</SectionTitle>
      {next ? <NextEvent item={next} /> : <>
        <Feedback loading={events.isPending} error={events.error} retry={() => void events.refetch()} empty="Nenhum encontro agendado no momento." />
        {events.hasNextPage && <Button label="Buscar mais eventos" variant="secondary" busy={events.isFetchingNextPage} onPress={() => void events.fetchNextPage()} />}
      </>}
    </View>
    {(important.length > 0 || recent.length === 0) && <View style={{ gap: 7 }}>
      <SectionTitle icon="megaphone-outline" tone="amber">{important.length ? 'Avisos importantes' : 'Avisos'}</SectionTitle>
      <Feedback loading={notices.isPending} error={notices.error} retry={() => void notices.refetch()} empty={!items.length ? 'Ainda não há avisos.' : undefined} />
      {important.map((item) => <ContentRow resource="avisos" key={item.id} item={item} />)}
    </View>}
    {!!recent.length && <View style={{ gap: 7 }}>
      <SectionTitle icon="chatbubble-ellipses-outline" tone="cyan">Avisos recentes</SectionTitle>
      {recent.map((item) => <ContentRow resource="avisos" key={item.id} item={item} />)}
    </View>}
    {!!items.length && <Row title="Ver todos os avisos" icon="megaphone-outline" tone={memberTones.purple.bright} onPress={() => router.push(publicPath('avisos'))} />}
  </Screen>;
}
