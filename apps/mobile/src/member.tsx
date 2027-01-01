import { communityAnswer, eventCategories, prayerCategories, submission, questionCategories, suggestionCategories, fitCategories } from '@hope/shared';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from './navigation';
import { useEffect, useRef, useState } from 'react';
import { AppState, Image, Linking, Platform, Pressable, Share, Text, View } from 'react-native';
import { ApiError, api, asPage, dateOf, descriptionOf, displayDate, field, text, titleOf, type Item, type Page } from './api';
import { calendarCategory, calendarColors, type CalendarCategory } from './calendar-colors';
import { catalog, type PublicResource } from './catalog';
import { readingDay, type DailyReadingDay } from './daily-sources';
import { gospelBookmark } from './saved-gospels';
import { eventReminderTime } from './event-reminder';
import { cancelReminder, scheduleReminder } from './notifications';
import { readPresence, writePresence, type DevicePresence } from './presence-store';
import { usePrefs } from './state';
import { fitImage } from './fit-images';
import { Action, Button, Card, Chips, Copy, DateBadge, Feedback, FeatureTile, Icon, Input, Kicker, Reveal, RingIcon, Row, Screen, fonts, gradient, lift, radius, type IconName, type RingName, type TileColor } from './ui';
import { memberTones } from './member-tones';

export const publicPath = (resource: PublicResource, id?: string) => id ? { pathname: '/conteudo/[resource]/[id]' as const, params: { resource, id } } : { pathname: '/conteudo/[resource]' as const, params: { resource } };
export const itemId = (resource: PublicResource, item: Item) => resource === 'eventos' || resource === 'hope-fit' ? field(item, 'codigo') || item.id : item.id;
export function useList(resource: PublicResource, filters: Record<string, string> = {}, enabled = true) {
  return useInfiniteQuery({
    queryKey: ['public', resource, filters], initialPageParam: '', enabled,
    queryFn: async ({ pageParam, signal }) => {
      const params = new URLSearchParams(filters);
      if (pageParam) params.set('cursor', pageParam);
      const query = params.toString();
      return asPage(await api<Page>(`/${resource}${query ? `?${query}` : ''}`, { signal }));
    },
    getNextPageParam: (last) => last.nextCursor || undefined,
  });
}
export const rows = (list: ReturnType<typeof useList>) => list.data?.pages.flatMap(page => page.items).filter(isCurrent) ?? [];
function isCurrent(item:Item) {
  const expires=field(item,'expiraEm');
  return !expires||Date.parse(expires)>Date.now();
}
const noticeIcons: Record<CalendarCategory, IconName> = {
  Geral: 'megaphone-outline', Oração: 'book-outline', Evento: 'calendar-outline', Voluntariado: 'heart-outline', 'Hope Fit': 'fitness-outline',
};
function parseDay(value: string) {
  if (!value) return undefined;
  const date = new Date(value.length <= 10 ? `${value}T12:00:00` : value);
  return Number.isNaN(date.valueOf()) ? undefined : date;
}

export function ContentRow({ resource, item, arrow }: { resource: PublicResource; item: Item; arrow?: 'forward' | 'chevron' }) {
  const { prefs, update, theme } = usePrefs();
  const [title, , icon, tone] = catalog[resource];
  const image = field(item, 'imagem', 'imagemUrl', 'capa');
  const activity = resource === 'hope-fit' ? field(item, 'atividade') : '';
  const fallback = resource === 'hope-fit' ? fitImage(activity) : undefined;
  const detail = [displayDate(field(item, 'data') || dateOf(item)), field(item, 'horario'), field(item, 'local')].filter(Boolean).join(' · ');
  const id = itemId(resource, item);
  const open = () => {
    if (resource === 'notificacoes') update((p) => ({ ...p, read: [...new Set([...p.read, id])] }));
    router.push(publicPath(resource, id));
  };
  if (resource === 'avisos') {
    const category = calendarCategory('avisos', field(item, 'categoria'));
    const priority = field(item, 'prioridade');
    const tag = item.fixado === true ? 'Fixado' : ['importante', 'urgente'].includes(priority) ? 'Importante' : undefined;
    return <Row title={titleOf(item)} subtitle={descriptionOf(item)} meta={detail} icon={noticeIcons[category]} tone={calendarColors[category]} tag={tag} arrow={arrow} onPress={open} />;
  }
  if (resource === 'perguntas') {
    const total = (field(item, 'resposta') ? 1 : 0) + (Number(item.quantidadeRespostasComunidade) || 0);
    return <Row title={titleOf(item)} subtitle={`${total} ${total === 1 ? 'resposta' : 'respostas'}`} icon={icon} tone={tone} arrow={arrow} onPress={open} />;
  }
  if ((image || fallback) && (['pocket', 'novenas', 'eventos', 'hope-fit'] as string[]).includes(resource)) {
    const date = parseDay(field(item, 'data') || dateOf(item));
    return <Pressable accessibilityRole="button" onPress={open} style={({ pressed }) => [pressed && { opacity: 0.96, transform: [{ scale: 0.99 }] }]}>
      <Card style={{ padding: 0, overflow: 'hidden', gap: 0 }}>
        <View>
          <Image source={image ? { uri: image } : fallback!} accessibilityIgnoresInvertColors style={{ height: 190, width: '100%' }} />
          {!!date && <View style={{ position: 'absolute', top: 14, left: 14 }}><DateBadge date={date} size="sm" /></View>}
        </View>
        <View style={{ paddingHorizontal: 18, paddingTop: 14, paddingBottom: 18, gap: 5 }}><Kicker>{activity || field(item, 'categoria') || title}</Kicker><Text style={{ color: theme.text, fontFamily: fonts.serif, fontSize: 21, lineHeight: 27, fontWeight: '700', letterSpacing: -0.2 }}>{titleOf(item)}</Text><Copy size={13.5} muted>{detail || descriptionOf(item)}</Copy></View>
      </Card>
    </Pressable>;
  }
  const feast = resource === 'novenas' && field(item, 'festa');
  const subtitle = feast ? `Próxima festa: ${displayDate(feast)}` : detail || descriptionOf(item).slice(0, 120) || field(item, 'categoria', 'status');
  return <Row title={titleOf(item)} subtitle={resource === 'notificacoes' && !prefs.read.includes(id) ? ['Nova', subtitle].filter(Boolean).join(' · ') : [activity, subtitle].filter(Boolean).join(' · ')} icon={icon} tone={tone} arrow={arrow} onPress={open} />;
}
export function ResourceTile({ resource, color, tall, cta, kicker }: { resource: PublicResource; color: TileColor; tall?: boolean; cta?: string; kicker?: string }) {
  const [title, subtitle, icon] = catalog[resource];
  return <FeatureTile title={title} subtitle={subtitle} icon={icon} color={color} tall={tall} cta={cta} kicker={kicker} onPress={() => router.push(publicPath(resource))} />;
}
export function ResourceLink({ resource }: { resource: PublicResource }) {
  const [title, subtitle, icon, tone] = catalog[resource];
  return <Row title={title} subtitle={subtitle} icon={icon} tone={tone} onPress={() => router.push(publicPath(resource))} />;
}
const emptyStates: Partial<Record<PublicResource, [string, RingName]>> = {
  pocket: ['Em breve, boas memórias', 'amberPink'],
  avisos: ['Nenhum aviso por aqui', 'blueCyan'],
  eventos: ['Em breve, novos encontros', 'indigoCyan'],
  perguntas: ['Nenhuma pergunta ainda', 'pinkOrange'],
  oracoes: ['Em breve, novos roteiros', 'greenCyan'],
  intencoes: ['Nenhuma intenção por aqui', 'amberOrange'],
  novenas: ['Em breve, novas novenas', 'amberOrange'],
  galeria: ['Em breve, boas lembranças', 'greenCyan'],
  'hope-fit': ['Em breve, novas atividades', 'greenCyan'],
  notificacoes: ['Tudo em dia', 'blueCyan'],
};

export function ResourceList({ resource, embedded = false, pocketDay }: { resource: PublicResource; embedded?: boolean; pocketDay?: string }) {
  const { prefs } = usePrefs();
  const [selected, setSelected] = useState('Todos');
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  useEffect(() => {
    if (resource === 'notificacoes' && Platform.OS === 'web') void navigator.clearAppBadge?.().catch(() => {});
  }, [resource]);
  useEffect(() => {
    if (resource !== 'perguntas') return;
    const timer = setTimeout(() => setQ(search.trim()), 280);
    return () => clearTimeout(timer);
  }, [resource, search]);
  const filters = resource === 'oracoes' ? [...prayerCategories] : resource === 'hope-fit' ? [...fitCategories] : resource === 'eventos' ? [...eventCategories] : resource === 'perguntas' ? [...questionCategories] : resource === 'avisos' ? ['Importantes', 'Fixados'] : resource === 'novenas' ? ['Minhas'] : resource === 'notificacoes' ? ['Não lidas'] : [];
  const serverFilter: Record<string, string> | undefined = resource === 'pocket' && pocketDay ? { de: pocketDay, ate: pocketDay } :
    resource === 'perguntas' ? { ...(q ? { q } : {}), ...(selected !== 'Todos' ? { categoria: selected } : {}) } :
      resource === 'hope-fit' && selected !== 'Todos' ? { atividade: selected } :
      selected !== 'Todos' && ['oracoes', 'eventos'].includes(resource) ? { categoria: selected } : undefined;
  const list = useList(resource, serverFilter, resource !== 'sugestoes');
  const automatic = useQuery({
    queryKey: ['public', 'novenas-automaticas'], enabled: resource === 'novenas',
    queryFn: async ({ signal }) => asPage(await api<Page>('/novenas-automaticas', { signal })),
  });
  const items = [...(resource === 'novenas' ? automatic.data?.items ?? [] : []), ...rows(list)].filter((item) => {
    if (selected === 'Todos') return true;
    if (selected === 'Importantes') return ['importante', 'urgente'].includes(field(item, 'prioridade'));
    if (selected === 'Fixados') return item.fixado === true;
    if (selected === 'Não lidas') return !prefs.read.includes(item.id);
    if (selected === 'Minhas') return !!prefs.novenas[item.id];
    return field(item, resource === 'hope-fit' ? 'atividade' : 'categoria') === selected;
  });
  const [title, subtitle] = catalog[resource];
  const empty = pocketDay ? 'Nenhum resumo publicado para esta data.' :
    resource === 'hope-fit' && selected !== 'Todos' ? `Nenhuma atividade publicada em ${selected}.` : 'Nenhum conteúdo disponível nesta seleção.';
  const emptyState = emptyStates[resource];
  const cardList = (['pocket', 'novenas', 'eventos', 'hope-fit'] as string[]).includes(resource);
  const screenTone = resource === 'pocket' ? 'amber' : 'cyan';
  const content = <>
    {resource === 'notificacoes' && <Row title="Configurar avisos por push" subtitle="Ative ou desative as notificações neste aparelho" icon="settings-outline" ring="blueCyan" onPress={() => router.push('/configuracoes')} />}
    {(resource === 'perguntas' || resource === 'sugestoes') && <Submission resource={resource} />}
    {resource === 'perguntas' && <Copy muted>Perguntas e respostas aprovadas pela equipe ficam públicas. Não é preciso entrar ou criar conta.</Copy>}
    {resource === 'perguntas' && <Input label="Buscar perguntas" placeholder="Digite parte da pergunta" maxLength={80} value={search} onChangeText={setSearch} />}
    {resource === 'sugestoes' && <Copy muted>A equipe do Hope analisa as sugestões recebidas. Seu envio não fica visível para outros membros.</Copy>}
    {resource === 'pocket' && pocketDay && <Row title="Ver todo o histórico do Hope Pocket" icon="time-outline" ring="amberOrange" onPress={() => router.navigate('/pocket')} />}
    {!!filters.length && <Chips values={['Todos', ...filters]} current={selected} select={setSelected} />}
    {resource === 'novenas' && automatic.error && <Feedback error={automatic.error} retry={() => void automatic.refetch()} />}
    {resource !== 'sugestoes' && <Feedback loading={list.isPending || (resource === 'novenas' && automatic.isPending)} error={list.error} retry={() => void list.refetch()} empty={!items.length ? empty : undefined} emptyTitle={emptyState?.[0]} emptyRing={emptyState?.[1]} emptyIcon={catalog[resource][2]} />}
    <View style={{ gap: cardList ? 16 : 0 }}>
      {items.map((item,index) => {
        const month=field(item,'data').slice(0,7);
        const previous=items[index-1];
        const group=(resource==='galeria'||resource==='pocket'&&!pocketDay)&&!!month&&(!previous||field(previous,'data').slice(0,7)!==month);
        return <View key={item.id} style={{ gap: 8 }}>
          {group&&<Kicker>{new Date(`${month}-15T12:00:00`).toLocaleDateString('pt-BR',{month:'long',year:'numeric'})}</Kicker>}
          <ContentRow resource={resource} item={item} />
        </View>;
      })}
    </View>
    {list.hasNextPage && <Button label="Carregar mais" variant="secondary" busy={list.isFetchingNextPage} onPress={() => void list.fetchNextPage()} />}
  </>;
  return embedded ? content : <Screen title={title} subtitle={pocketDay ? `Resumos de ${displayDate(pocketDay)}` : subtitle} back hideNotifications={resource === 'notificacoes'} tone={screenTone}>{content}</Screen>;
}

function Submission(props: { resource: 'perguntas' | 'sugestoes' } | { resource: 'resposta'; questionId: string }) {
  const { resource } = props;
  const [open, setOpen] = useState(false);
  const [body, setBody] = useState('');
  const [category, setCategory] = useState('Sem categoria');
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: () => {
      const parsed = props.resource === 'resposta' ? communityAnswer.safeParse({ texto: body }) : submission.safeParse({ texto: body, ...(category !== 'Sem categoria' ? { categoria: category } : {}) });
      if (!parsed.success) throw new Error('Escreva de 10 a 500 caracteres antes de enviar.');
      const endpoint = props.resource === 'resposta' ? `/perguntas/${encodeURIComponent(props.questionId)}/respostas` : `/${resource}`;
      return api(endpoint, { method: 'POST', body: parsed.data });
    },
    onSuccess: () => { setBody(''); setCategory('Sem categoria'); setOpen(false); void queryClient.invalidateQueries({ queryKey: ['public', resource] }); },
  });
  const categoryValues = resource === 'perguntas' ? questionCategories : suggestionCategories;
  return <Card>
    <Kicker>CANAL ANÔNIMO</Kicker>
    {mutation.isSuccess && <Copy bold>{resource === 'sugestoes' ? 'Sua sugestão foi enviada somente à equipe.' : 'Envio recebido. Ele só ficará público depois da aprovação da equipe.'}</Copy>}
    {!open ? <Button label={resource === 'perguntas' ? 'Fazer uma pergunta' : resource === 'resposta' ? 'Responder anonimamente' : 'Enviar uma sugestão'} onPress={() => { mutation.reset(); setOpen(true); }} /> : <>
      <Copy muted>Não inclua informações que possam identificar você ou outra pessoa.</Copy>
      <Input label={resource === 'perguntas' ? 'Sua pergunta' : resource === 'resposta' ? 'Sua resposta' : 'Sua sugestão'} multiline maxLength={500} value={body} onChangeText={setBody} placeholder="Escreva aqui…" />
      <Copy muted size={12}>{body.length}/500</Copy>
      {resource !== 'resposta' && <Chips values={['Sem categoria', ...categoryValues]} current={category} select={setCategory} />}
      {mutation.error && <Copy>{mutation.error.message}</Copy>}
      <Button label="Enviar anonimamente" busy={mutation.isPending} onPress={() => mutation.mutate()} />
      <Button label="Cancelar" variant="secondary" onPress={() => setOpen(false)} />
    </>}
  </Card>;
}

export function ResourceDetail({ resource, id }: { resource: PublicResource; id: string }) {
  const client = useQueryClient();
  const { theme } = usePrefs();
  const found = client.getQueriesData<{ pages: Page[] }>({ queryKey: ['public', resource] }).flatMap(([, data]) => data?.pages.flatMap((p) => p.items) ?? []).find((i) => itemId(resource, i) === id);
  const query = useQuery({
    queryKey: ['public-detail', resource, id],
    initialData: resource === 'perguntas' ? undefined : found,
    queryFn: ({ signal }) => api<Item>(`/${resource === 'hope-fit' ? 'eventos' : resource}/${encodeURIComponent(id)}`, { signal }),
  });
  const [linkError, setLinkError] = useState('');
  const item = query.data && isCurrent(query.data) && (!(query.error instanceof ApiError) || ![403,404].includes(query.error.status)) ? query.data : undefined;
  const remoteImage = item && resource !== 'avisos' && resource !== 'galeria' && field(item, 'imagem', 'imagemUrl');
  const localImage = resource === 'hope-fit' && item ? fitImage(field(item, 'atividade')) : undefined;
  const image = remoteImage || localImage;
  const event = resource === 'eventos' || resource === 'hope-fit';
  const mediaDate = item ? parseDay(field(item, 'data') || dateOf(item)) : undefined;
  const media = item && image ? <View style={[{ borderRadius: 20, overflow: 'hidden' }, lift(theme, 2)]}>
    <Image source={remoteImage ? { uri: remoteImage } : localImage} accessibilityIgnoresInvertColors style={{ height: 220, width: '100%' }} resizeMode="cover" />
    {!!mediaDate && <View style={{ position: 'absolute', top: 14, left: 14 }}><DateBadge date={mediaDate} /></View>}
  </View> : null;
  function open(url: string) {
    if (!/^https:\/\//i.test(url)) return;
    void Linking.openURL(url).catch(() => setLinkError('Não foi possível abrir o link.'));
  }
  return <Screen title={item ? titleOf(item) : catalog[resource][0]} back>
    <Feedback loading={query.isPending} error={query.error} retry={() => void query.refetch()} />
    {item && <>
      {!event && media}
      {resource !== 'galeria' && <Card>
        <Kicker>{event ? field(item, 'atividade', 'categoria') || catalog[resource][0] : field(item, 'categoria') || catalog[resource][0]}</Kicker>
        {!!dateOf(item) && <Copy bold>{[displayDate(field(item, 'data') || dateOf(item)), field(item, 'horario'), field(item, 'local')].filter(Boolean).join(' · ')}</Copy>}
        {!event && !!descriptionOf(item) && <Copy>{descriptionOf(item)}</Copy>}
        {!!field(item, 'resposta') && <><Kicker>RESPOSTA DA EQUIPE</Kicker><Copy>{field(item, 'resposta')}</Copy></>}
        {resource === 'oracoes' && field(item, 'texto') !== descriptionOf(item) && <Copy>{field(item, 'texto')}</Copy>}
      </Card>}
      {resource === 'perguntas' && <>
        <Copy size={19} bold>Respostas da comunidade</Copy>
        {(Array.isArray(item.respostasComunidade) ? item.respostasComunidade as Item[] : []).map(answer => <Card key={answer.id}>
          <Kicker>RESPOSTA ANÔNIMA</Kicker><Copy>{field(answer, 'texto')}</Copy>
        </Card>)}
        <Submission resource="resposta" questionId={id} />
      </>}
      {event && item.status === 'publicado' && <EventReminder item={item} />}
      {event && media}
      {event && !!descriptionOf(item) && <Card><Copy>{descriptionOf(item)}</Copy></Card>}
      {resource === 'pocket' && <PocketDetails item={item} />}
      {resource === 'novenas' && <Novena item={item} />}
      {event && <Presence item={item} />}
      {resource === 'avisos' && !!field(item, 'eventoCodigo') && <Button label={item.confirmacaoHabilitada === true ? 'Ver evento e confirmar presença' : 'Ver evento vinculado'} icon="calendar-outline" onPress={() => router.push(publicPath('eventos', field(item, 'eventoCodigo')))} />}
      {resource === 'notificacoes' && <Button label="Abrir área indicada" variant="secondary" onPress={() => {
        const target = field(item, 'destino');
        if (target === 'oracao' || target === 'agenda' || target === 'pocket' || target === 'mais') router.navigate(`/${target}`);
        else router.navigate('/');
      }} />}
      {!!field(item, 'url', 'galeriaUrl') && <Button label="Abrir galeria" icon="open-outline" onPress={() => open(field(item, 'url', 'galeriaUrl'))} />}
      {!!linkError && <Copy>{linkError}</Copy>}
    </>}
  </Screen>;
}
function EventReminder({ item }: { item: Item }) {
  const { prefs, prefsReady, update } = usePrefs();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const code = field(item, 'codigo') || item.id;
  const reminder = prefs.eventReminders[code];
  const timing = eventReminderTime(field(item, 'inicioEm'));
  const webInactive = Platform.OS === 'web' && !prefs.notifications;
  async function change() {
    setBusy(true);
    setMessage('');
    try {
      if (reminder) {
        await cancelReminder(reminder);
        update((p) => {
          const eventReminders = { ...p.eventReminders };
          delete eventReminders[code];
          return { ...p, eventReminders };
        });
        setMessage('Lembrete removido.');
      } else {
        const latest = eventReminderTime(field(item, 'inicioEm'));
        if (latest.state !== 'disponivel') { setMessage('O horário para agendar esse lembrete já passou.'); return; }
        const id = await scheduleReminder(titleOf(item), 'Seu evento começa em uma hora.', latest.when);
        update((p) => ({ ...p, eventReminders: { ...p.eventReminders, [code]: id } }));
        setMessage('Lembrete agendado para uma hora antes do evento.');
      }
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Não foi possível alterar o lembrete.'); }
    finally { setBusy(false); }
  }
  return <Card>
    <Kicker>LEMBRETE DO EVENTO</Kicker>
    {reminder ? <>
      <Copy muted>Você ativou um lembrete para este evento neste aparelho.</Copy>
      <Button variant="secondary" icon="alarm-outline" label="Remover lembrete" busy={busy} onPress={() => void change()} />
    </> : timing.state === 'sem-horario' ? <Copy muted>Não há horário definido para agendar o lembrete.</Copy> :
      timing.state === 'encerrado' ? <Copy muted>O horário do lembrete já passou. Para ativá-lo, o evento precisa começar daqui a mais de uma hora.</Copy> :
      webInactive && prefsReady ? <>
        <Copy muted>Ative os avisos por push neste aparelho para receber o lembrete.</Copy>
        <Button variant="secondary" icon="settings-outline" label="Abrir Configurações" onPress={() => router.push('/configuracoes')} />
      </> : <>
        <Copy muted>{displayDate(timing.when.toISOString(), true)} · horário neste aparelho</Copy>
        <Button icon="alarm-outline" label="Lembrar uma hora antes" busy={busy} disabled={!prefsReady} onPress={() => void change()} />
      </>}
    {!!message && <Copy muted>{message}</Copy>}
  </Card>;
}
function PocketDetails({ item }: { item: Item }) {
  const sections = [['tema', 'Tema'], ['pregador', 'Pregador'], ['condutor', 'Condutor'], ['topicos', 'Tópicos'], ['referencias', 'Referências'], ['frases', 'Frases'], ['reflexao', 'Reflexão'], ['recados', 'Recados']] as const;
  return <>{sections.map(([key, label]) => {
    const value = item[key];
    if (!value || (Array.isArray(value) && !value.length)) return null;
    return <Card key={key}><Kicker>{label.toUpperCase()}</Kicker><Copy>{Array.isArray(value) ? value.map((v) => `• ${text(v)}`).join('\n') : text(value)}</Copy></Card>;
  })}</>;
}
function Novena({ item }: { item: Item }) {
  const { prefs, update } = usePrefs();
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const days = Array.isArray(item.dias) ? item.dias : [];
  const progress = prefs.novenas[item.id] ?? { day: 0 };
  const day = days[Math.min(progress.day, days.length - 1)];
  const complete = progress.day >= days.length;
  const save = (next: typeof progress) => update((p) => ({ ...p, novenas: { ...p.novenas, [item.id]: next } }));
  async function reminder() {
    setBusy(true); setMsg('');
    try {
      if (progress.reminder) {
        await cancelReminder(progress.reminder);
        save({ day: progress.day });
        setMsg('Lembrete removido.');
      } else {
        const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1); tomorrow.setHours(8, 0, 0, 0);
        const reminder = await scheduleReminder(titleOf(item), 'Reserve um tempo para continuar sua novena.', tomorrow);
        save({ ...progress, reminder }); setMsg('Lembrete agendado para amanhã às 8h.');
      }
    } catch (error) { setMsg(error instanceof Error ? error.message : 'Não foi possível agendar.'); }
    finally { setBusy(false); }
  }
  return <Card>
    <Copy>{field(item, 'introducao')}</Copy><Copy muted>{field(item, 'instrucoes')}</Copy>
    {!!days.length && <><Kicker>{complete ? 'NOVENA CONCLUÍDA' : `DIA ${progress.day + 1} DE ${days.length}`}</Kicker>
      {!complete && <><Copy bold>Oração</Copy><Copy>{text(day?.oracao)}</Copy><Copy bold>Reflexão</Copy><Copy>{text(day?.reflexao)}</Copy><Button label="Concluir este dia" disabled={busy} onPress={() => save({ ...progress, day: progress.day + 1 })} /></>}
      {complete && <Button variant="secondary" label="Recomeçar novena" disabled={busy} onPress={() => save({ ...progress, day: 0 })} />}
      <Button variant="secondary" icon="alarm-outline" busy={busy} label={progress.reminder ? 'Remover lembrete' : 'Lembrar amanhã às 8h'} onPress={() => void reminder()} />
    </>}
    {!!msg && <Copy muted>{msg}</Copy>}
  </Card>;
}

function Presence({ item }: { item: Item }) {
  const queryClient = useQueryClient();
  const code = field(item, 'codigo');
  const [presence, setPresence] = useState<DevicePresence>();
  const [restoring, setRestoring] = useState(true);
  const [msg, setMsg] = useState('');
  const statusInFlight = useRef(false);
  const save = async (next: DevicePresence) => {
    setPresence(next);
    await writePresence(code, next).catch(() => setMsg('Não foi possível salvar a referência com segurança. Mantenha esta tela aberta.'));
  };
  useEffect(() => {
    let active = true;
    if (code) void readPresence(code).then((stored) => { if (active) setPresence(stored); }).catch(() => {
      if (active) setMsg('Não foi possível recuperar a confirmação salva.');
    }).finally(() => { if (active) setRestoring(false); });
    return () => { active = false; };
  }, [code]);
  const confirmed = presence?.status === 'confirmado';
  const expired = !!presence?.expiraEm && Date.parse(presence.expiraEm) <= Date.now();
  const pending = !!presence?.referencia && !expired && (!presence.status || presence.status === 'pendente');
  const simulated = __DEV__ && process.env.EXPO_PUBLIC_WHATSAPP_SIMULATOR === 'true' && presence?.url === '/api/v1/webhooks/whatsapp';
  const check = useMutation({
    mutationFn: async (simulate: boolean) => {
      if (!presence?.referencia) throw new Error('Nenhuma confirmação pendente.');
      if (simulate && simulated) await api('/webhooks/whatsapp', { method: 'POST', body: { simulado: true, referencia: presence.referencia } });
      return api<{ codigo: string; status: string }>('/presencas/status', { method: 'POST', body: { referencia: presence.referencia } });
    },
    onSuccess: async ({ status }) => {
      const labels: Record<string, string> = { confirmado: 'Sua presença foi confirmada!', pendente: 'Aguardando a mensagem no WhatsApp.', expirado: 'A referência expirou. Tente iniciar novamente.', lotado: 'Este evento atingiu o limite de participantes.', prazo_encerrado: 'O prazo de confirmação terminou.', indisponivel: 'Não foi possível confirmar para este evento.' };
      setMsg(labels[status] || 'Situação indisponível.');
      if (presence) await save({ ...presence, status, ...(status === 'pendente' ? {} : { referencia: '', url: '' }) });
      if (status === 'confirmado') {
        void queryClient.invalidateQueries({ queryKey: ['public-detail', 'eventos', code] });
        void queryClient.invalidateQueries({ queryKey: ['public-detail', 'hope-fit', code] });
      }
    },
    onError: (e) => setMsg(e.message),
    onSettled: () => { statusInFlight.current = false; },
  });
  function checkStatus(simulate: boolean) {
    if (statusInFlight.current) return;
    statusInFlight.current = true;
    check.mutate(simulate);
  }
  useEffect(() => {
    const listener = AppState.addEventListener('change', (state) => { if (state === 'active' && pending) checkStatus(false); });
    return () => listener.remove();
  }, [presence?.referencia, pending]);
  function openWhatsApp(url: string) {
    if (!/^https:\/\/(wa\.me|api\.whatsapp\.com)\/|^whatsapp:\/\//i.test(url)) { setMsg('O link recebido não é um endereço válido do WhatsApp.'); return; }
    void Linking.openURL(url).catch(() => setMsg('Não foi possível abrir o WhatsApp.'));
  }
  const start = useMutation({
    mutationFn: () => api<{ referencia: string; url: string; expiraEm: string }>('/presencas/iniciar', { method: 'POST', body: { codigo: code } }),
    onSuccess: async ({ referencia, url, expiraEm }) => {
      const simulatorLink = url === '/api/v1/webhooks/whatsapp';
      if (simulatorLink && !(__DEV__ && process.env.EXPO_PUBLIC_WHATSAPP_SIMULATOR === 'true')) { setMsg('O simulador só está disponível no ambiente de desenvolvimento.'); return; }
      setMsg(simulatorLink ? 'Confirmação simulada pronta para teste.' : 'Preencha seu nome e envie a mensagem pelo WhatsApp sem alterar os demais dados. Não encaminhe a mensagem. Depois volte para verificar a confirmação.');
      await save({ referencia, expiraEm, url, status: 'pendente' });
      if (!simulatorLink) openWhatsApp(url);
    },
    onError: (e) => setMsg(e.message),
  });
  if (!code) return null;
  return <Card><Kicker>HOPIOU · PRESENÇA</Kicker>
    <Copy bold>{code}</Copy>
    {confirmed ? <Reveal><Copy bold>✓ Presença confirmada</Copy></Reveal> : item.confirmacaoHabilitada === true && item.status === 'publicado' ? <>
      {simulated && pending ? <Button label="Simular confirmação (dev)" busy={check.isPending} onPress={() => checkStatus(true)} /> :
        <Button label={pending ? 'Abrir WhatsApp novamente' : 'Confirmar pelo WhatsApp'} variant="green" icon="logo-whatsapp" busy={start.isPending} disabled={restoring || check.isPending} onPress={() => { setMsg(''); if (pending && presence) openWhatsApp(presence.url); else start.mutate(); }} />}
      {pending && presence && <Copy muted>Pedido válido até {displayDate(presence.expiraEm, true)} (horário do aparelho). Se já enviou a mensagem, aguarde a confirmação.</Copy>}
      {!!presence?.referencia && <Button label="Verificar confirmação" variant="secondary" busy={check.isPending} disabled={start.isPending} onPress={() => checkStatus(false)} />}
    </> : <Copy muted>Este evento não está aceitando confirmações pelo app.</Copy>}
    {!!msg && <Copy muted>{msg}</Copy>}
  </Card>;
}

export function todayKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
const liturgicalSwatches: Record<string, string> = {
  branco: '#FFFFFF', vermelho: '#E85D5D', verde: '#7BC96F', roxo: '#B596F7', rosa: '#F3A6C8', preto: '#3A3442',
};
function readingLook(tipo: string): { tone: (typeof memberTones)[keyof typeof memberTones]; icon: IconName } {
  if (tipo === 'salmo') return { tone: memberTones.cyan, icon: 'musical-notes-outline' };
  if (tipo === 'segunda') return { tone: memberTones.lime, icon: 'library-outline' };
  if (tipo === 'evangelho') return { tone: memberTones.amber, icon: 'sparkles-outline' };
  return { tone: memberTones.purple, icon: 'book-outline' };
}

export function Daily({ initialDate }: { initialDate?: string } = {}) {
  const { prefs, update, theme } = usePrefs();
  const today = readingDay();
  const [selectedDate, setSelectedDate] = useState<string | undefined>(() => initialDate && initialDate < today ? initialDate : undefined);
  const [error, setError] = useState('');
  const [fontSize, setFontSize] = useState(17);
  useEffect(() => {
    if (initialDate) setSelectedDate(initialDate < today ? initialDate : undefined);
  }, [initialDate, today]);
  const date = selectedDate ?? today;
  const query = useQuery({
    queryKey: ['daily', 'leituras-diarias', date],
    staleTime: 5 * 60 * 1000,
    queryFn: ({ signal }) => api<DailyReadingDay | null>(`/leituras-diarias?data=${date}`, { signal }),
  });
  const readings = query.data?.leituras ?? [];
  const fromTeam = query.data?.origem === 'equipe';
  const gospel = readings.find((reading) => reading.tipo === 'evangelho' && reading.texto);
  const move = (delta: number) => {
    const day = new Date(`${date}T12:00:00Z`);
    day.setUTCDate(day.getUTCDate() + delta);
    const next = day.toISOString().slice(0, 10);
    if (next <= today) setSelectedDate(next === today ? undefined : next);
    setError('');
  };
  const bookmark = gospelBookmark(date);
  const saved = prefs.saved.includes(bookmark);
  const swatch = query.data?.cor ? liturgicalSwatches[query.data.cor.toLowerCase()] : undefined;
  const readingRings: Record<keyof typeof memberTones, RingName> = { cyan: 'blueCyan', lime: 'greenCyan', amber: 'amberOrange', purple: 'purplePink' };
  return <Screen title={catalog.liturgia[0]} subtitle={catalog.liturgia[1]} back variant="prayer">
    <Card style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 14, gap: 10 }}>
      <Action icon="chevron-back" label="Dia anterior" onPress={() => move(-1)} />
      <Text style={{ flex: 1, textAlign: 'center', color: theme.text, fontFamily: fonts.serif, fontSize: 18, lineHeight: 24, fontWeight: '600' }}>{date === today ? 'Hoje · ' : ''}{displayDate(date)}</Text>
      <Action icon="chevron-forward" label="Dia seguinte" disabled={date >= today} onPress={() => move(1)} />
    </Card>
    <Feedback loading={query.isPending} error={query.error} retry={() => void query.refetch()} empty={!readings.length ? 'Nenhuma leitura disponível para esta data.' : undefined} />
    {!!query.data && !!readings.length && <>
      <View style={[{ borderRadius: radius.card, padding: 18, flexDirection: 'row', alignItems: 'center', gap: 14, overflow: 'hidden', backgroundColor: '#162A55', borderWidth: 1, borderColor: theme.dark ? 'rgba(231, 198, 139, 0.42)' : 'rgba(214, 178, 110, 0.55)' }, gradient('#1D3566', '#0F1B3A', 135), lift(theme, 2)]}>
        <View pointerEvents="none" aria-hidden style={{ position: 'absolute', width: 170, height: 170, borderRadius: 85, backgroundColor: 'rgba(246, 182, 79, 0.14)', right: -58, top: -96 }} />
        <View style={{ flex: 1, gap: 5 }}>
          {!!query.data.cor && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View aria-hidden style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: swatch ?? '#FFD08A', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.35)' }} />
            <Kicker color="#E7C68B">{query.data.cor.toUpperCase()}</Kicker>
          </View>}
          <Text style={{ color: '#FFFFFF', fontSize: 23, lineHeight: 29, fontFamily: fonts.serif, fontWeight: '700', letterSpacing: -0.2 }}>{query.data.titulo}</Text>
        </View>
        <View aria-hidden style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: 'rgba(255, 255, 255, 0.08)', borderWidth: 1.4, borderColor: '#E3B660', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="flame-outline" color="#E7C68B" size={23} />
        </View>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <View style={{ flex: 1, minWidth: 150 }}>
          <Copy size={13} muted>{fromTeam ? 'Conteúdo litúrgico preparado pela equipe Hope.' : 'Texto bíblico: Bíblia Portuguesa Mundial, domínio público. Não é a tradução oficial do lecionário da CNBB.'}</Copy>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Action icon="remove" label="Diminuir texto" disabled={fontSize <= 13} onPress={() => setFontSize(n => n - 1)} />
          <Action icon="add" label="Aumentar texto" disabled={fontSize >= 28} onPress={() => setFontSize(n => n + 1)} />
        </View>
      </View>
      {readings.map((reading, index) => {
        const look = readingLook(reading.tipo);
        const isGospel = reading === gospel;
        return <Card key={`${reading.referencia}:${index}`} style={isGospel ? { backgroundColor: theme.dark ? '#1C150D' : '#FFFBF2', borderColor: theme.dark ? '#5C4523' : '#E3B660' } : undefined}>
          {isGospel && <View pointerEvents="none" aria-hidden style={{ position: 'absolute', top: 0, left: 24, right: 24, height: 2, borderRadius: 1, backgroundColor: '#D9AE62' }} />}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <RingIcon name={look.icon} ring={readingRings[look.tone === memberTones.cyan ? 'cyan' : look.tone === memberTones.lime ? 'lime' : look.tone === memberTones.amber ? 'amber' : 'purple']} size={46} />
            <View style={{ flex: 1, gap: 2 }}>
              <Kicker>{reading.rotulo}</Kicker>
              <Text style={{ color: theme.text, fontFamily: fonts.serif, fontSize: 21, lineHeight: 27, fontWeight: '700', letterSpacing: -0.2 }}>{reading.referencia}</Text>
            </View>
          </View>
          {reading.tipo === 'salmo' && !fromTeam && !reading.referencia.includes(',') && <Copy size={13} muted>Salmo bíblico completo, sem o refrão litúrgico.</Copy>}
          {reading.texto ? <Copy size={fontSize}>{reading.texto}</Copy> : <Copy muted>{fromTeam ? 'O texto desta leitura não foi informado.' : 'O texto desta referência não está disponível nesta edição.'}</Copy>}
          {isGospel && <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            <Action quiet icon={saved ? 'bookmark' : 'bookmark-outline'} label={saved ? 'Remover favorito' : 'Salvar evangelho'} onPress={() => update((p) => ({ ...p, saved: saved ? p.saved.filter((s) => s !== bookmark) : [...p.saved, bookmark] }))} />
            {Platform.OS !== 'web' && <Action quiet icon="share-social-outline" label="Compartilhar leitura" onPress={() => void Share.share({ message: `${gospel.referencia}\n\n${gospel.texto}\n\n${fromTeam ? 'Liturgia Diária — Hope' : 'Bíblia Portuguesa Mundial'}` }).catch(() => setError('Não foi possível compartilhar.'))} />}
          </View>}
        </Card>;
      })}
      {!!query.data.reflexao && <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <RingIcon name="heart-outline" ring="pinkOrange" size={46} />
          <Kicker>REFLEXÃO</Kicker>
        </View>
        <Copy size={fontSize}>{query.data.reflexao}</Copy>
      </Card>}
      {!!query.data.fonte && <Copy size={12} muted>Fonte: {query.data.fonte}</Copy>}
    </>}
    {!!error && <Copy>{error}</Copy>}
  </Screen>;
}
