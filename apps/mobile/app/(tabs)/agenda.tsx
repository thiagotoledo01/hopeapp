import { router } from '../../src/navigation';
import { Arrow } from '../../src/arrow';
import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { dateOf, displayDate, field, type Item } from '../../src/api';
import { calendarCategories, calendarCategory, calendarColors, calendarFill, type CalendarCategory } from '../../src/calendar-colors';
import { ContentRow, publicPath, rows, todayKey, useList } from '../../src/member';
import { usePrefs } from '../../src/state';
import { Action, Button, Card, Copy, Feedback, Screen, SectionHeading, fonts, goldGradient, lift } from '../../src/ui';

const eventDay = (item: Item) => (field(item, 'data') || dateOf(item)).slice(0, 10);

const longDay = (day: string) => {
  const date = new Date(`${day}T12:00:00`);
  return Number.isNaN(date.valueOf()) ? day : date.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' });
};

function PocketOfDay({ day, onPress }: { day: string; onPress: () => void }) {
  const { theme } = usePrefs();
  return <Pressable accessibilityRole="button" accessibilityLabel={`Abrir Hope Pocket deste dia, ${displayDate(day)}`} onPress={onPress}
    style={({ pressed }) => [styles.pocketCard, goldGradient(), lift(theme), pressed && { opacity: 0.95, transform: [{ scale: 0.985 }] }]}>
    <View style={{ flex: 1 }}>
      <Text style={{ color: theme.onGold, fontSize: 24, lineHeight: 30, fontFamily: fonts.serif, fontWeight: '600' }}>Hope Pocket deste dia</Text>
      <Copy size={13} color={theme.onGold}>Relembre o encontro, os temas e os recados</Copy>
    </View>
    <Arrow color={theme.onGold} />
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
  const monthLabel = month.toLocaleDateString('pt-BR', { month: 'long' }).replace(/^./, (c) => c.toUpperCase());
  function move(amount: number) {
    const next = new Date(month.getFullYear(), month.getMonth() + amount, 1);
    setMonth(next); setDay(todayKey(next));
  }
  return <Screen title="Agenda" subtitle="Toque em um dia para ver o que está marcado" titleSize={44} tone="lime" tabbed variant="agenda">
    <Card style={{ paddingHorizontal: 14, paddingTop: 14, paddingBottom: 16, gap: 0 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
        <Action icon="chevron-back" label="Mês anterior" onPress={() => move(-1)} />
        <Text accessibilityRole="header" style={{ color: theme.text, fontSize: 24, lineHeight: 30, fontFamily: fonts.serif, fontWeight: '600', flexShrink: 1, textAlign: 'center' }}>{monthLabel} {month.getFullYear()}</Text>
        <Action icon="chevron-forward" label="Próximo mês" onPress={() => move(1)} />
      </View>
      <View style={{ flexDirection: 'row', marginBottom: 2 }}>{['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((d, i) => <View key={i} style={{ flex: 1, alignItems: 'center' }}><Text style={{ color: theme.goldText, fontSize: 14.5, lineHeight: 20, fontFamily: fonts.serif, fontWeight: '700' }}>{d}</Text></View>)}</View>
      {Array.from({ length: weeks }, (_, week) => <View key={week} style={{ flexDirection: 'row' }}>
        {Array.from({ length: 7 }, (_, cell) => {
          const n = week * 7 + cell - month.getDay() + 1;
          if (n < 1 || n > days) return <View key={cell} style={{ flex: 1 }} />;
          const key = `${monthKey}-${String(n).padStart(2, '0')}`;
          const categories = markers.get(key);
          const fill = calendarFill(categories ?? []);
          const color = fill.color;
          const fillGradient = 'gradient' in fill ? fill.gradient : undefined;
          const selected = day === key;
          const today = key === todayKey();
          const blend = fillGradient ? (Platform.OS === 'web' ? { backgroundImage: fillGradient } : { experimental_backgroundImage: fillGradient }) as ViewStyle : undefined;
          const dayCategories = categories ? calendarCategories.filter((category) => categories.has(category)) : [];
          const circle: ViewStyle | undefined = selected
            ? { backgroundColor: '#EFD08C', ...goldGradient(), ...lift(theme) }
            : fillGradient || color
              ? { backgroundColor: color ?? theme.soft, ...(blend ?? {}) }
              : today ? { borderWidth: 1.2, borderColor: theme.goldText } : undefined;
          return <Pressable key={cell} accessibilityRole="button" accessibilityLabel={[displayDate(key), today ? 'hoje' : '', ...(categories ?? [])].filter(Boolean).join(', ')} accessibilityState={{ selected }} onPress={() => setDay(key)} style={{ flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
            <View style={[{ width: '100%', maxWidth: 46, minHeight: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' }, circle]}>
              <Text style={{ color: selected ? theme.onGold : color ? '#21132E' : today ? theme.goldText : theme.text, fontSize: 15, lineHeight: 17, fontFamily: fonts.sans, fontWeight: selected || today || !!color ? '700' : '400' }}>{n}</Text>
              {!!dayCategories.length && <View style={{ flexDirection: 'row', gap: 3, marginTop: 1 }}>
                {dayCategories.map((category) => <View key={category} style={{ width: 4.5, height: 4.5, transform: [{ rotate: '45deg' }], backgroundColor: calendarColors[category] }} />)}
              </View>}
            </View>
          </Pressable>;
        })}
      </View>)}
      <View style={{ borderTopWidth: 1, borderColor: theme.divider, marginTop: 4, paddingTop: 12, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 15, rowGap: 7 }}>
        {calendarCategories.map((category) => <View key={category} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <View style={{ width: 8, height: 8, transform: [{ rotate: '45deg' }], backgroundColor: calendarColors[category] }} /><Copy size={13}>{category}</Copy>
        </View>)}
      </View>
    </Card>
    {!!rows(pocket).length && <PocketOfDay day={day} onPress={() => router.push({ pathname: '/conteudo/[resource]', params: { resource: 'pocket', data: day } })} />}
    <SectionHeading title={longDay(day)} />
    <Feedback plain loading={events.isPending || events.isFetchingNextPage} error={events.error} retry={() => void (events.isFetchNextPageError ? events.fetchNextPage() : events.refetch())} empty={!onDay.length ? 'Nenhum evento disponível para este dia.' : undefined} />
    {onDay.map((item) => <ContentRow key={item.id} item={item} resource="eventos" />)}
    <SectionHeading title="Avisos do dia" />
    <Feedback plain loading={notices.isPending || notices.isFetchingNextPage} error={notices.error} retry={() => void (notices.isFetchNextPageError ? notices.fetchNextPage() : notices.refetch())} empty={!noticesOnDay.length ? 'Nenhum aviso publicado neste dia.' : undefined} />
    {noticesOnDay.map((item) => <ContentRow key={item.id} item={item} resource="avisos" arrow="chevron" />)}
    {!!upcoming.length && <><SectionHeading title="Mais eventos do mês" />{upcoming.map((item) => <ContentRow key={item.id} item={item} resource="eventos" />)}</>}
    <Button label="Ver todos no Hopiou" onPress={() => router.push(publicPath('eventos'))} />
  </Screen>;
}

const styles = StyleSheet.create({
  pocketCard: { flexDirection: 'row', alignItems: 'center', borderRadius: 36, paddingVertical: 20, paddingHorizontal: 24, gap: 16 },
});
