import { router } from '../../src/navigation';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { dateOf, displayDate, field, type Item } from '../../src/api';
import { ContentRow, publicPath, rows, todayKey, useList } from '../../src/member';
import { usePrefs } from '../../src/state';
import { Action, Button, Card, Copy, Feedback, Screen } from '../../src/ui';

const eventDay = (item: Item) => (field(item, 'data') || dateOf(item)).slice(0, 10);

export default function Agenda() {
  const { theme } = usePrefs();
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [day, setDay] = useState(todayKey());
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const monthKey = todayKey(month).slice(0, 7);
  const events = useList('eventos', { de: `${monthKey}-01`, ate: `${monthKey}-${days}`, limit: '50' });
  const items = rows(events);
  const onDay = items.filter((i) => eventDay(i) === day);
  const upcoming = items.filter((i) => eventDay(i).startsWith(monthKey) && eventDay(i) !== day).sort((a, b) => dateOf(a).localeCompare(dateOf(b)));
  const weeks = Math.ceil((month.getDay() + days) / 7);
  function move(amount: number) {
    const next = new Date(month.getFullYear(), month.getMonth() + amount, 1);
    setMonth(next); setDay(todayKey(next));
  }
  return <Screen title="Agenda" subtitle="Organize-se para participar dos próximos encontros.">
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Action icon="chevron-back" label="Mês anterior" onPress={() => move(-1)} /><Copy bold>{month.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}</Copy><Action icon="chevron-forward" label="Próximo mês" onPress={() => move(1)} /></View>
      <View style={{ flexDirection: 'row' }}>{['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((d, i) => <View key={i} style={{ flex: 1, alignItems: 'center' }}><Copy muted size={12}>{d}</Copy></View>)}</View>
      {Array.from({ length: weeks }, (_, week) => <View key={week} style={{ flexDirection: 'row' }}>
        {Array.from({ length: 7 }, (_, cell) => {
          const n = week * 7 + cell - month.getDay() + 1;
          if (n < 1 || n > days) return <View key={cell} style={{ flex: 1 }} />;
          const key = `${monthKey}-${String(n).padStart(2, '0')}`;
          const marked = items.some((i) => eventDay(i) === key);
          return <Pressable key={cell} accessibilityRole="button" accessibilityLabel={`${displayDate(key)}${marked ? ', com eventos' : ''}`} accessibilityState={{ selected: day === key }} onPress={() => setDay(key)} style={{ flex: 1, alignItems: 'center', paddingVertical: 5, minHeight: 37, borderRadius: 12, backgroundColor: day === key ? '#7332C1' : key === todayKey() ? theme.soft : 'transparent' }}>
            <Copy size={14} bold={day === key || marked} color={day === key ? '#FFF' : undefined}>{n}</Copy>{marked && <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: day === key ? '#FFF' : theme.accent }} />}
          </Pressable>;
        })}
      </View>)}
    </Card>
    <Copy bold size={19}>Eventos do dia</Copy><Copy muted>{displayDate(day)}</Copy>
    <Feedback loading={events.isPending} error={events.error} retry={() => void events.refetch()} empty={!onDay.length ? 'Nenhum evento disponível para este dia.' : undefined} />
    {onDay.map((item) => <ContentRow key={item.id} item={item} resource="eventos" />)}
    {!!upcoming.length && <><Copy bold size={19}>Mais eventos do mês</Copy>{upcoming.map((item) => <ContentRow key={item.id} item={item} resource="eventos" />)}</>}
    {events.hasNextPage && <Button label="Carregar mais eventos" variant="secondary" busy={events.isFetchingNextPage} onPress={() => void events.fetchNextPage()} />}
    <Button label="Ver todos no Hopiou" icon="people-outline" onPress={() => router.push(publicPath('eventos'))} />
  </Screen>;
}
