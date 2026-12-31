import { useQueries } from '@tanstack/react-query';
import { View } from 'react-native';
import { api, displayDate } from './api';
import type { DailyReadingDay } from './daily-sources';
import { memberTones } from './member-tones';
import { router } from './navigation';
import { gospelBookmark, savedGospelDates } from './saved-gospels';
import { usePrefs } from './state';
import { Action, Button, Card, Copy, DateBadge, Kicker, Screen, SectionHeading } from './ui';

const liturgyPath = { pathname: '/conteudo/[resource]' as const, params: { resource: 'liturgia' } };

export function SavedGospels() {
  const { prefs, update } = usePrefs();
  const dates = savedGospelDates(prefs.saved);
  const queries = useQueries({
    queries: dates.map((date) => ({
      queryKey: ['daily', 'leituras-diarias', date],
      staleTime: 5 * 60 * 1000,
      queryFn: ({ signal }: { signal: AbortSignal }) => api<DailyReadingDay | null>(`/leituras-diarias?data=${date}`, { signal }),
    })),
  });
  const remove = (date: string) => update((current) => ({
    ...current,
    saved: current.saved.filter((entry) => entry !== gospelBookmark(date)),
  }));
  const openLiturgy = (date: string) => router.push({
    pathname: '/conteudo/[resource]',
    params: { resource: 'liturgia', data: date },
  });

  return <Screen title="Evangelhos salvos" subtitle="As palavras que você guardou para reler." tone="amber" back hero={{ kicker: 'PALAVRAS GUARDADAS', icon: 'bookmark-outline', color: 'amber' }}>
    {!dates.length ? <Card>
      <Kicker>SUA COLEÇÃO</Kicker>
      <Copy bold size={21}>Nenhum evangelho salvo ainda</Copy>
      <Copy muted>Na Liturgia Diária, toque em “Salvar evangelho” para guardar a leitura aqui.</Copy>
      <Button label="Abrir Liturgia Diária" icon="book-outline" onPress={() => router.push(liturgyPath)} />
    </Card> : <>
      <SectionHeading kicker="SUA COLEÇÃO" title={`${dates.length} ${dates.length === 1 ? 'evangelho salvo' : 'evangelhos salvos'}`} dot={memberTones.amber.bright} action="Liturgia" onAction={() => router.push(liturgyPath)} />
      {dates.map((date, index) => {
        const query = queries[index]!;
        const gospel = query.data?.leituras.find((reading) => reading.tipo === 'evangelho' && reading.texto);
        return <Card key={date}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
            <DateBadge date={new Date(`${date}T12:00:00`)} size="sm" />
            <View style={{ flex: 1, gap: 5 }}>
              <Kicker>EVANGELHO</Kicker>
              <Copy bold size={20}>{gospel?.referencia ?? query.data?.titulo ?? 'Liturgia Diária'}</Copy>
            </View>
            <Action icon="trash-outline" label={`Remover evangelho de ${displayDate(date)}`} onPress={() => remove(date)} />
          </View>
          {query.isPending && <Copy muted>Carregando o evangelho…</Copy>}
          {!!query.error && <>
            <Copy muted>Não foi possível carregar este evangelho.</Copy>
            <Button label="Tentar novamente" variant="secondary" onPress={() => void query.refetch()} />
          </>}
          {!query.isPending && !query.error && !query.data && <Copy muted>Nenhuma leitura disponível para esta data.</Copy>}
          {!!query.data && !gospel && <Copy muted>O evangelho desta data não está disponível agora. A liturgia completa pode continuar acessível.</Copy>}
          {!!gospel?.texto && <Copy size={15} lines={4}>{gospel.texto}</Copy>}
          {!!query.data?.titulo && <Copy size={12} muted>{query.data.titulo}{query.data.origem === 'equipe' ? ' · conteúdo da equipe Hope' : ''}</Copy>}
          <Button label="Abrir liturgia do dia" icon="book-outline" variant="secondary" onPress={() => openLiturgy(date)} />
        </Card>;
      })}
    </>}
  </Screen>;
}
