import { router } from '../../src/navigation';
import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { dateOf, displayDate, field, type Item } from '../../src/api';
import { calendarCategories, calendarCategory, calendarColors, calendarFill, type CalendarCategory } from '../../src/calendar-colors';
import { ContentRow, publicPath, rows, todayKey, useList } from '../../src/member';
import { usePrefs } from '../../src/state';
import { Action, Button, Card, Copy, DateBadge, Feedback, Kicker, Pill, Screen, SectionHeading, gradient, lift, radius, tilePalettes } from '../../src/ui';
import { memberTones } from '../../src/member-tones';

const eventDay = (item: Item) => (field(item, 'data') || dateOf(item)).slice(0, 10);

function PocketOfDay({ day, onPress }: { day: string; onPress: () => void }) {
  const { theme } = usePrefs();
  const [from, to] = tilePalettes.amber;
  const date = new Date(`${day}T12:00:00`);
  return <Pressable accessibilityRole="button" accessibilityLabel={`Abrir Hope Pocket deste dia, ${displayDate(day)}`} onPress={onPress}
    style={({ pressed }) => [styles.pocketCard, { backgroundColor: from }, gradient(from, to), lift(theme, 2), pressed && { opacity: 0.95, transform: [{ scale: 0.985 }] }]}>
    <View pointerEvents="none" aria-hidden style={styles.pocketGlow} />
    <View pointerEvents="none" aria-hidden style={styles.pocketGlowCool} />
    <View pointerEvents="none" aria-hidden style={styles.pocketHairline} />
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
      <DateBadge date={date} />
      <View style={{ flex: 1, gap: 4 }}>
        <Kicker color="#FFF2D6">RESUMO DO DIA</Kicker>
        <Text style={{ color: '#FFFFFF', fontSize: 21, lineHeight: 24, fontWeight: '900', letterSpacing: -0.5 }}>Hope Pocket deste dia</Text>
      </View>
    </View>
    <Copy size={14} color="#F8F2FF">Relembre o encontro, os temas e os recados principais.</Copy>
    <Pill label="Abrir Hope Pocket" />
  </Pressable>;
}
const noticeDay = (item: Item) => field(item, 'diaCalendario');

function useCalendarPages(list: ReturnType<typeof useList>) {
  const { hasNextPage, isFetching, isError, fetchNextPage } = list;
  useEffect(() => {
    if (hasNextPage && !isFetching && !isError) void fetchNextPage();
  }, [hasNextPage, isFetching, isError, fetchNextPage]);
}

export default function Agenda() {
  const { theme } = usePrefs();
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [day, setDay] = useState(todayKey());
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const monthKey = todayKey(month).slice(0, 7);
  const period = { de: `${monthKey}-01`, ate: `${monthKey}-${days}`, limit: '50' };
  const events = useList('eventos', period);
  const notices = useList('avisos', period);
  const pocket = useList('pocket', { de: day, ate: day, limit: '1' });
  useCalendarPages(events);
  useCalendarPages(notices);
  const items = rows(events);
  const onDay = items.filter((i) => eventDay(i) === day);
  const noticeItems = rows(notices);
  const noticesOnDay = noticeItems.filter((i) => noticeDay(i) === day);
  const markers = new Map<string, Set<CalendarCategory>>();
  const mark = (key: string, category: CalendarCategory) => {
    const categories = markers.get(key) ?? new Set<CalendarCategory>();
    categories.add(category);
    markers.set(key, categories);
  };
  for (const item of items) if (item.status === 'publicado') mark(eventDay(item), calendarCategory('eventos', field(item, 'categoria')));
  for (const item of noticeItems) mark(noticeDay(item), calendarCategory('avisos', field(item, 'categoria')));
  const upcoming = items.filter((i) => eventDay(i).startsWith(monthKey) && eventDay(i) !== day).sort((a, b) => dateOf(a).localeCompare(dateOf(b)));
  const weeks = Math.ceil((month.getDay() + days) / 7);
  function move(amount: number) {
    const next = new Date(month.getFullYear(), month.getMonth() + amount, 1);
    setMonth(next); setDay(todayKey(next));
  }
  return <Screen title="Agenda" subtitle="Toque em um dia para ver o que aconteceu ou está marcado." tone="lime" tabbed>
    <Card style={{ padding: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Action icon="chevron-back" label="Mês anterior" onPress={() => move(-1)} /><Text accessibilityRole="header" style={{ color: theme.text, fontSize: 22, fontWeight: '900', letterSpacing: -0.6, textTransform: 'capitalize' }}>{month.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}</Text><Action icon="chevron-forward" label="Próximo mês" onPress={() => move(1)} /></View>
      <View style={{ flexDirection: 'row' }}>{['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((d, i) => <View key={i} style={{ flex: 1, alignItems: 'center' }}><Copy muted size={12}>{d}</Copy></View>)}</View>
      {Array.from({ length: weeks }, (_, week) => <View key={week} style={{ flexDirection: 'row' }}>
        {Array.from({ length: 7 }, (_, cell) => {
          const n = week * 7 + cell - month.getDay() + 1;
          if (n < 1 || n > days) return <View key={cell} style={{ flex: 1 }} />;
          const key = `${monthKey}-${String(n).padStart(2, '0')}`;
          const categories = markers.get(key);
          const { color, gradient } = calendarFill(categories ?? []);
          const selected = day === key;
          const today = key === todayKey();
          const blend = gradient ? (Platform.OS === 'web' ? { backgroundImage: gradient } : { experimental_backgroundImage: gradient }) as ViewStyle : undefined;
          return <Pressable key={cell} accessibilityRole="button" accessibilityLabel={[displayDate(key), today ? 'hoje' : '', ...(categories ?? [])].filter(Boolean).join(', ')} accessibilityState={{ selected }} onPress={() => setDay(key)} style={{ flex: 1, minHeight: 44, padding: 2 }}>
            <View style={[{ flex: 1, justifyContent: 'center', alignItems: 'center', borderRadius: 16, borderWidth: 2, borderColor: selected ? theme.accent : today ? theme.line : 'transparent', backgroundColor: color ?? (selected || today ? theme.soft : 'transparent') }, blend]}>
              <Copy size={15} bold={selected || today || !!color} color={color ? '#21132E' : selected || today ? theme.accent : undefined}>{n}</Copy>
            </View>
          </Pressable>;
        })}
      </View>)}
      <View style={{ borderTopWidth: 1, borderColor: theme.line, paddingTop: 10, flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {calendarCategories.map(category => <View key={category} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
          <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: calendarColors[category] }} /><Copy size={12}>{category}</Copy>
        </View>)}
      </View>
    </Card>
    {!!rows(pocket).length && <PocketOfDay day={day} onPress={() => router.push({ pathname: '/conteudo/[resource]', params: { resource: 'pocket', data: day } })} />}
    <SectionHeading kicker={displayDate(day).toUpperCase()} title="Eventos do dia" dot={memberTones.lime.bright} />
    <Feedback loading={events.isPending || events.isFetchingNextPage} error={events.error} retry={() => void (events.isFetchNextPageError ? events.fetchNextPage() : events.refetch())} empty={!onDay.length ? 'Nenhum evento disponível para este dia.' : undefined} />
    {onDay.map((item) => <ContentRow key={item.id} item={item} resource="eventos" />)}
    <SectionHeading title="Avisos do dia" dot={memberTones.amber.bright} />
    <Feedback loading={notices.isPending || notices.isFetchingNextPage} error={notices.error} retry={() => void (notices.isFetchNextPageError ? notices.fetchNextPage() : notices.refetch())} empty={!noticesOnDay.length ? 'Nenhum aviso publicado neste dia.' : undefined} />
    {noticesOnDay.map((item) => <ContentRow key={item.id} item={item} resource="avisos" />)}
    {!!upcoming.length && <><SectionHeading title="Mais eventos do mês" dot={memberTones.cyan.bright} />{upcoming.map((item) => <ContentRow key={item.id} item={item} resource="eventos" />)}</>}
    <Button label="Ver todos no Hopiou" icon="people-outline" onPress={() => router.push(publicPath('eventos'))} />
  </Screen>;
}

const styles = StyleSheet.create({
  pocketCard: { borderRadius: radius.tile, padding: 20, gap: 14, overflow: 'hidden' },
  pocketGlow: { position: 'absolute', width: 190, height: 190, borderRadius: 95, backgroundColor: 'rgba(255, 227, 163, 0.22)', right: -66, top: -104 },
  pocketGlowCool: { position: 'absolute', width: 160, height: 160, borderRadius: 80, backgroundColor: 'rgba(80, 205, 213, 0.12)', left: -72, bottom: -96 },
  pocketHairline: { position: 'absolute', left: 18, right: 18, top: 0, height: 1, backgroundColor: 'rgba(255, 255, 255, 0.24)' },
});
