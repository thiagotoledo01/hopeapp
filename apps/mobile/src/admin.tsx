import { eventCanBeRemoved, fitCategories, permissions } from '@hope/shared';
import { useInfiniteQuery, useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { Redirect } from 'expo-router';
import { router } from './navigation';
import { useState } from 'react';
import { Image, Switch, View } from 'react-native';
import { api, asPage, displayDate, field, text, type Item, type Page } from './api';
import { fields, initialValues, labelOf, noCreate, noDelete, noEdit, payload, type AdminResource, type Editable } from './admin-fields';
import { useAdmin, usePrefs } from './state';
import { todayKey } from './member';
import { Button, Card, Chips, Copy, Feedback, Input, Kicker, PageHero, logo, Row, Screen, type IconName } from './ui';
import { memberTones } from './member-tones';

export const adminResources: Record<AdminResource, [string, IconName, string]> = {
  avisos: ['Avisos', 'megaphone-outline', 'avisos'], eventos: ['Eventos', 'calendar-outline', 'eventos'],
  presencas: ['Presenças', 'people-outline', 'presencas'], perguntas: ['Hope Responde', 'chatbubbles-outline', 'perguntas'],
  sugestoes: ['Sugestões', 'bulb-outline', 'sugestoes'], pocket: ['Hope Pocket', 'layers-outline', 'pocket'],
  oracoes: ['Roteiros de Oração', 'heart-outline', 'oracoes'], intencoes: ['Intenções de Oração', 'hand-left-outline', 'oracoes'],
  novenas: ['Novenas', 'flame-outline', 'novenas'], galeria: ['Galeria', 'images-outline', 'galeria'],
  'hope-fit': ['Hope Fit', 'fitness-outline', 'hope-fit'],
  notificacoes: ['Notificações', 'notifications-outline', 'notificacoes'], termos: ['Moderação', 'shield-outline', 'moderacao'],
  auditoria: ['Auditoria', 'list-outline', 'auditoria'], administradores: ['Administradores', 'person-circle-outline', 'superadministrador'],
};
function allowed(admin: NonNullable<ReturnType<typeof useAdmin>['admin']>, resource: AdminResource) {
  return admin.role === 'superadministrador' || admin.permissoes.includes(adminResources[resource][2]);
}
const adminPath = (resource: AdminResource, create = false) => ({ pathname: '/admin/[resource]' as const, params: { resource, ...(create ? { novo: '1' } : {}) } });
export function AdminLogin({ recovery = false }: { recovery?: boolean }) {
  const { admin, login, recover } = useAdmin();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const mutation = useMutation({
    mutationFn: () => {
      if (!email.trim().includes('@') || (!recovery && !password)) throw new Error('Preencha os dados de acesso.');
      return recovery ? recover(email.trim()) : login(email.trim(), password);
    },
    onSuccess: () => { if (!recovery) router.replace('/admin'); },
  });
  if (admin) return <Redirect href="/admin" />;
  return <Screen admin back title={recovery ? 'Recuperar senha' : 'Acesso administrativo'}>
    <Card>
      <Image source={logo} resizeMode="contain" accessibilityLabel="Hope" style={{ width: 100, height: 100, alignSelf: 'center' }} />
      <Copy muted>{recovery ? 'Informe o e-mail usado pela equipe do Hope.' : 'Apenas para a equipe do Hope. Os membros usam o aplicativo sem criar conta.'}</Copy>
      <Input label="E-mail" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" value={email} onChangeText={setEmail} />
      {!recovery && <><Input label="Senha" secureTextEntry={!show} autoCapitalize="none" autoComplete="current-password" value={password} onChangeText={setPassword} /><Button variant="secondary" label={show ? 'Ocultar senha' : 'Mostrar senha'} onPress={() => setShow(!show)} /></>}
      {mutation.error && <Copy>{mutation.error.message}</Copy>}
      {recovery && mutation.isSuccess && <Copy bold>Se a conta existir, você receberá instruções por e-mail.</Copy>}
      <Button label={recovery ? 'Enviar instruções' : 'Entrar'} busy={mutation.isPending} onPress={() => mutation.mutate()} />
      {!recovery && <Button label="Esqueci minha senha" variant="secondary" onPress={() => router.push('/admin/recuperar')} />}
    </Card>
  </Screen>;
}
export function AdminHome() {
  const { admin, logout, loading } = useAdmin();
  const client = useQueryClient();
  const mutation = useMutation({
    mutationFn: logout,
    onSettled: () => { client.removeQueries({ queryKey: ['admin'] }); router.replace('/configuracoes'); },
  });
  if (loading) return <Screen admin><Feedback loading /></Screen>;
  if (!admin) return <Redirect href="/admin/login" />;
  return <Screen admin title={`Olá, ${admin.nome}!`} subtitle="Painel administrativo do Hope">
    <Overview admin={admin} />
    <Copy bold size={20}>Áreas de gestão</Copy>
    {(Object.keys(adminResources) as AdminResource[]).filter((resource) => allowed(admin, resource)).map((resource) => {
      const [title, icon] = adminResources[resource];
      return <Row key={resource} title={title} icon={icon} onPress={() => router.push(adminPath(resource))} />;
    })}
    <Button label="Voltar ao app de membros" variant="secondary" onPress={() => router.replace('/')} />
    <Button label="Sair do painel" variant="danger" busy={mutation.isPending} onPress={() => mutation.mutate()} />
  </Screen>;
}
function Overview({ admin }: { admin: NonNullable<ReturnType<typeof useAdmin>['admin']> }) {
  const { token } = useAdmin();
  const indicators = ([
    ['eventos', 'Próximos eventos', `?status=publicado&de=${todayKey()}&limit=30`],
    ['presencas', admin.role === 'superadministrador' ? 'Confirmações · todos os eventos' : 'Confirmações · seus eventos', '?limit=30'],
    ['perguntas', 'Perguntas pendentes', '?status=pendente&limit=30'],
    ['sugestoes', 'Sugestões não lidas', '?status=nao_lida&limit=30'],
  ] as const).filter(([resource]) => allowed(admin, resource));
  const queries = useQueries({ queries: indicators.map(([resource, , query]) => ({
    queryKey: ['admin', resource, admin.uid, 'overview', query],
    queryFn: async ({ signal }: { signal: AbortSignal }) => asPage(await api<Page>(`/admin/${resource}${query}`, { token: await token(), signal })),
  })) });
  const actions = ([
    ['avisos', 'Novo aviso', true],
    ['eventos', 'Novo evento', true],
    ['perguntas', 'Responder perguntas', false],
    ['notificacoes', 'Enviar notificação', true],
  ] as const).filter(([resource]) => allowed(admin, resource));
  const indicatorTones = { eventos: 'purple', presencas: 'cyan', perguntas: 'lime', sugestoes: 'amber' } as const;
  return <>
    <PageHero title="Gestão do Hope" subtitle="Acompanhe as áreas sob sua responsabilidade." kicker="VISÃO GERAL" icon="shield-checkmark-outline" color="purple" dot={memberTones.amber.bright} />
    {indicators.map(([resource, label], i) => {
      const query = queries[i];
      const items = query?.data?.items ?? [];
      const count = resource === 'presencas' ? items.reduce((sum, item) => sum + (Number(item.quantidadeConfirmados) || 0), 0)
        : resource === 'eventos' ? items.filter((item) => Date.parse(field(item, 'inicioEm')) > Date.now()).length : items.length;
      const detail = query?.isPending ? 'Carregando…' : query?.error ? 'Indicador indisponível' : `${count}${query?.data?.nextCursor ? '+' : ''}${resource === 'presencas' ? ' presenças confirmadas' : ''}`;
      return <Row key={resource} title={label} subtitle={detail} icon={adminResources[resource][1]} tone={memberTones[indicatorTones[resource]].bright} onPress={() => router.push(adminPath(resource))} />;
    })}
    {!!actions.length && <><Copy size={20} bold>Ações rápidas</Copy>{actions.map(([resource, label, create]) => <Button key={resource} label={label} variant="secondary" icon={adminResources[resource][1]} onPress={() => router.push(adminPath(resource, create))} />)}</>}
  </>;
}
export function AdminSection({ resource, create = false }: { resource: AdminResource; create?: boolean }) {
  const { admin, loading } = useAdmin();
  if (loading) return <Screen admin back><Feedback loading /></Screen>;
  if (!admin) return <Redirect href="/admin/login" />;
  if (!allowed(admin, resource)) return <Screen admin back title={adminResources[resource][0]}><Feedback empty="Você não tem acesso a esta área." /></Screen>;
  if (resource === 'presencas') return <Attendance />;
  return <Manager resource={resource} create={create} />;
}

function Manager({ resource, create }: { resource: Exclude<AdminResource, 'presencas'>; create: boolean }) {
  const { admin, token } = useAdmin();
  const [editor, setEditor] = useState<Item | 'new' | undefined>(create && !noCreate.includes(resource) ? 'new' : undefined);
  const [preview, setPreview] = useState<Item>();
  const [notice, setNotice] = useState('');
  const [input, setInput] = useState('');
  const [search, setSearch] = useState('');
  const [activity, setActivity] = useState('Todas');
  const activityFilter = resource === 'hope-fit' && activity !== 'Todas' ? activity : '';
  const [title, icon] = adminResources[resource];
  const endpoint = resource === 'administradores' ? '/administradores' : `/admin/${resource}`;
  const client = useQueryClient();
  const list = useInfiniteQuery({
    queryKey: ['admin', resource, admin?.uid, search, activityFilter], initialPageParam: '',
    queryFn: async ({ pageParam, signal }) => {
      const params = new URLSearchParams();
      if (pageParam) params.set('cursor', pageParam);
      if (search) params.set('q', search);
      if (activityFilter) params.set('atividade', activityFilter);
      return asPage(await api<Page>(`${endpoint}?${params}`, { token: await token(), signal }));
    },
    getNextPageParam: (last) => last.nextCursor || undefined,
  });
  const finish = (message: string) => {
    setEditor(undefined); setNotice(message);
    void client.invalidateQueries({ queryKey: ['admin', resource] });
    void client.invalidateQueries({ queryKey: ['public'] });
    void client.invalidateQueries({ queryKey: ['public-detail'] });
    void client.invalidateQueries({ queryKey: ['daily'] });
  };
  const items = list.data?.pages.flatMap((page) => page.items) ?? [];
  if (editor && resource === 'administradores' && editor !== 'new') return <Grant editor={editor} dismiss={() => setEditor(undefined)} done={finish} />;
  if (editor && resource !== 'administradores' && resource !== 'auditoria') return <Editor key={editor === 'new' ? 'new' : editor.id} resource={resource} item={editor === 'new' ? undefined : editor} dismiss={() => setEditor(undefined)} done={finish} />;
  return <Screen title={title} admin back>
    {!!notice && <Card><Copy bold>{notice}</Copy></Card>}
    {!noCreate.includes(resource) && <Button label={resource === 'notificacoes' ? 'Nova notificação' : 'Novo conteúdo'} icon="add" onPress={() => { setPreview(undefined); setEditor('new'); }} />}
    {resource !== 'administradores' && resource !== 'auditoria' && <Card>
      <Input label="Buscar conteúdo" value={input} onChangeText={setInput} onSubmitEditing={() => setSearch(input.trim())} maxLength={80} returnKeyType="search" />
      <Button label="Buscar" variant="secondary" onPress={() => setSearch(input.trim())} />
      {resource === 'hope-fit' && <><Copy bold size={13}>Filtrar por atividade</Copy><Chips values={['Todas', ...fitCategories]} current={activity} select={setActivity} /></>}
    </Card>}
    {resource === 'administradores' && <Copy muted>As contas são provisionadas fora do aplicativo. Aqui você pode alterar o acesso das contas existentes.</Copy>}
    <Feedback loading={list.isPending} error={list.error} retry={() => void list.refetch()} empty={!items.length ? 'Nenhum item encontrado.' : undefined} />
    {items.map((item) => <View key={item.id} style={{ gap: 7 }}>
      <Row title={labelOf(item)} icon={icon} subtitle={[(resource === 'hope-fit' ? field(item, 'atividade') : ''), field(item, 'status', 'role', 'codigo', 'descricao', 'email')].filter(Boolean).join(' · ')} onPress={() => noEdit.includes(resource) ? setPreview(preview?.id === item.id ? undefined : item) : setEditor(item)} />
      {preview?.id === item.id && <Card><Copy>{field(item, 'descricao', 'texto', 'data', 'criadoEm')}</Copy>{resource === 'auditoria' && <Copy muted>ID: {item.id}</Copy>}</Card>}
    </View>)}
    {list.hasNextPage && <Button variant="secondary" label="Carregar mais" busy={list.isFetchingNextPage} onPress={() => void list.fetchNextPage()} />}
  </Screen>;
}

function Editor({ resource, item, dismiss, done }: { resource: Editable; item?: Item; dismiss: () => void; done: (s: string) => void }) {
  const { admin, token } = useAdmin();
  const { theme } = usePrefs();
  const canChooseFit = admin?.role === 'superadministrador' || !!admin?.permissoes.includes('hope-fit');
  const [draft, setDraft] = useState(() => initialValues(resource, item));
  const [confirm, setConfirm] = useState<'delete' | 'notify'>();
  const change = (key: string, value: unknown) => setDraft((d) => ({ ...d, [key]: value }));
  const isEvent = resource === 'eventos' || resource === 'hope-fit';
  const showDelete = !!item && !noDelete.includes(resource) && (!isEvent || admin?.role === 'superadministrador');
  const canDelete = showDelete && (!isEvent || eventCanBeRemoved(item?.status, item?.inicioEm));
  const request = useMutation({
    mutationFn: async (method: 'POST' | 'PUT' | 'DELETE') => api(`/admin/${resource}${item ? `/${encodeURIComponent(item.id)}` : ''}`, {
      method, token: await token(), body: method === 'DELETE' ? undefined : payload(resource, draft),
    }),
    onSuccess: (_, method) => done(method === 'DELETE' ? (isEvent ? 'Evento excluído da agenda e do histórico.' : 'Conteúdo excluído.') : resource === 'notificacoes' ? 'Notificação enviada.' : 'Alterações salvas.'),
  });
  return <Screen title={`${item ? 'Editar' : 'Novo'} · ${adminResources[resource][0]}`} admin back>
    {(resource === 'perguntas' || resource === 'sugestoes') && item && <Card><Kicker>ENVIO ANÔNIMO</Kicker><Copy>{field(item, 'texto')}</Copy><Copy muted>{field(item, 'categoria')}</Copy></Card>}
    <Card>
      {fields[resource].map((field) => {
        const value = draft[field.id];
        if (field.id === 'atividade' && resource === 'eventos' && draft.categoria !== 'Hope Fit') return null;
        if (field.kind === 'responsible') return <Responsible key={field.id} selected={text(value)} select={(id) => change(field.id, id)} />;
        if (field.kind === 'event-picker') return <EventPicker key={field.id} selected={text(value)} select={(id) => change(field.id, id)} />;
        if (field.kind === 'choices') {
          const options = [...(field.options ?? [])].filter((v) => resource !== 'eventos' || field.id !== 'categoria' || canChooseFit || v !== 'Hope Fit');
          return <View key={field.id} style={{ gap: 5 }}><Copy bold size={13}>{field.label}</Copy><Chips current={text(value)} values={options} select={(v) => change(field.id, v)} /></View>;
        }
        if (field.kind === 'boolean') return <Row key={field.id} title={field.label} trailing={<Switch accessibilityLabel={field.label} trackColor={{ true: theme.purple }} value={value === true} onValueChange={(v) => change(field.id, v)} />} />;
        if (field.kind === 'reading') {
          const reading = value && typeof value === 'object' ? value as Record<string, unknown> : {};
          return <View key={field.id} style={{ gap: 5 }}><Kicker>{field.label.toUpperCase()}</Kicker><Input label={`${field.label} · referência`} value={text(reading.referencia)} onChangeText={(referencia) => change(field.id, { ...reading, referencia })} /><Input label={`${field.label} · texto`} multiline value={text(reading.texto)} onChangeText={(texto) => change(field.id, { ...reading, texto })} /></View>;
        }
        if (field.kind === 'days') {
          const days = Array.isArray(value) ? value : [];
          return <View key={field.id} style={{ gap: 8 }}>
            {days.map((day, idx) => <View key={idx} style={{ gap: 6 }}><Kicker>DIA {idx + 1}</Kicker>
              <Input label={`Oração do dia ${idx + 1}`} multiline value={text(day.oracao)} onChangeText={(oracao) => change(field.id, days.map((d, n) => n === idx ? { ...d, oracao } : d))} />
              <Input label={`Reflexão do dia ${idx + 1}`} multiline value={text(day.reflexao)} onChangeText={(reflexao) => change(field.id, days.map((d, n) => n === idx ? { ...d, reflexao } : d))} />
              {days.length > 1 && <Button label={`Remover dia ${idx + 1}`} variant="secondary" onPress={() => change(field.id, days.filter((_, n) => n !== idx))} />}
            </View>)}
            {days.length < 31 && <Button label="Adicionar dia" variant="secondary" onPress={() => change(field.id, [...days, { oracao: '', reflexao: '' }])} />}
          </View>;
        }
        return <Input key={field.id} label={`${field.label}${field.required ? ' *' : ''}`} value={text(value)} onChangeText={(v) => change(field.id, v)} placeholder={field.placeholder} keyboardType={field.kind === 'number' ? 'number-pad' : 'default'} multiline={field.kind === 'long' || field.kind === 'lines'} />;
      })}
    </Card>
    {request.error && <Card><Copy>{request.error.message}</Copy></Card>}
    {confirm ? <Card>
      <Copy bold>{confirm === 'notify' ? 'Enviar esta notificação a todos os inscritos?' : isEvent && item ? `Excluir “${labelOf(item)}” (${item.id}) da agenda e do histórico? O código não será reutilizado.` : 'Excluir este conteúdo de forma permanente?'}</Copy>
      <Button label={confirm === 'notify' ? 'Confirmar envio real' : 'Confirmar exclusão'} variant="danger" busy={request.isPending} disabled={confirm === 'delete' && !canDelete} onPress={() => request.mutate(confirm === 'notify' ? 'POST' : 'DELETE')} />
      <Button label="Voltar à edição" disabled={request.isPending} variant="secondary" onPress={() => setConfirm(undefined)} />
    </Card> : <>
      <Button label={resource === 'notificacoes' ? 'Revisar envio' : 'Salvar'} busy={request.isPending} onPress={() => resource === 'notificacoes' ? setConfirm('notify') : request.mutate(item ? 'PUT' : 'POST')} />
      {showDelete && !canDelete && <Copy muted>Só é possível excluir rascunhos ou eventos cuja data e hora de início já passaram.</Copy>}
      {showDelete && <Button label={isEvent ? 'Excluir evento' : 'Excluir'} variant="danger" disabled={request.isPending || !canDelete} onPress={() => setConfirm('delete')} />}
      <Button label="Cancelar" variant="secondary" disabled={request.isPending} onPress={dismiss} />
    </>}
  </Screen>;
}

function EventPicker({ selected, select }: { selected: string; select: (id: string) => void }) {
  const { admin, token } = useAdmin();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [limit, setLimit] = useState(10);
  const query = useQuery({
    queryKey: ['admin', 'eventos-vinculaveis', admin?.uid], enabled: open,
    queryFn: async ({ signal }) => api<Page>('/admin/eventos-vinculaveis', { token: await token(), signal }),
  });
  const normalize = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
  const input = normalize(search.trim());
  const items = (query.data?.items ?? []).filter(item => normalize(`${field(item, 'titulo')} ${field(item, 'codigo')}`).includes(input));
  return <View style={{ gap: 6 }}>
    <Row title={selected ? `Evento vinculado · ${selected}` : 'Vincular evento'} icon="calendar-outline" onPress={() => setOpen(!open)} />
    {open && <>
      <Input label="Buscar por nome ou código" value={search} onChangeText={(next) => { setSearch(next); setLimit(10); }} />
      <Feedback loading={query.isPending} error={query.error} retry={() => void query.refetch()} empty={!items.length ? 'Nenhum evento publicado encontrado.' : undefined} />
      {items.slice(0, limit).map(item => <Row key={item.id} title={field(item, 'titulo')} subtitle={`${field(item, 'codigo')} · ${displayDate(field(item, 'data'))}`} onPress={() => { select(field(item, 'codigo')); setOpen(false); }} />)}
      {items.length > limit && <Button label="Mais eventos" variant="secondary" onPress={() => setLimit(n => n + 10)} />}
      {!!selected && <Button label="Desvincular evento" variant="secondary" onPress={() => { select(''); setOpen(false); }} />}
    </>}
  </View>;
}

function Responsible({ selected, select }: { selected: string; select: (id: string) => void }) {
  const { admin, token } = useAdmin();
  const list = useInfiniteQuery({
    queryKey: ['admin', 'responsaveis', admin?.uid], initialPageParam: '',
    queryFn: async ({ pageParam, signal }) => api<Page>(`/admin/responsaveis${pageParam ? `?cursor=${encodeURIComponent(pageParam)}` : ''}`, { token: await token(), signal }),
    getNextPageParam: (last) => last.nextCursor || undefined,
  });
  const people = list.data?.pages.flatMap((page) => page.items) ?? [];
  return <View style={{ gap: 5 }}>
    <Copy bold>Responsável pelo evento *</Copy>
    <Feedback loading={list.isPending} error={list.error} retry={() => void list.refetch()} empty={!people.length ? 'Não encontramos administradores ativos.' : undefined} />
    {people.map((person) => <Row key={person.id} title={field(person, 'nome')} icon={selected === person.id ? 'checkmark-circle' : 'person-outline'} subtitle={selected === person.id ? 'Selecionado' : undefined} onPress={() => select(person.id)} />)}
    {list.hasNextPage && <Button label="Mais responsáveis" variant="secondary" busy={list.isFetchingNextPage} onPress={() => void list.fetchNextPage()} />}
  </View>;
}
function Grant({ editor, dismiss, done }: { editor: Item; dismiss: () => void; done: (s: string) => void }) {
  const { admin, token } = useAdmin();
  const [role, setRole] = useState(field(editor, 'role') || 'administrador');
  const [active, setActive] = useState(editor.ativo === true);
  const [grants, setGrants] = useState<string[]>(Array.isArray(editor.permissoes) ? editor.permissoes : []);
  const uid = field(editor, 'uid') || editor.id;
  const disabled = uid === admin?.uid || editor.inicial === true;
  const request = useMutation({
    mutationFn: async () => api(`/administradores/${encodeURIComponent(uid)}`, { method: 'PATCH', token: await token(), body: { ativo: active, role, permissoes: grants } }),
    onSuccess: () => done('Permissões atualizadas.'),
  });
  return <Screen admin back title={field(editor, 'nome') || 'Administrador'} subtitle={field(editor, 'email')}>
    <Card>
      {disabled && <Copy muted>Esta conta não pode ser alterada por aqui.</Copy>}
      <Copy bold>Perfil de acesso</Copy>
      {disabled ? <Copy>{role}</Copy> : <Chips values={['administrador', 'superadministrador']} current={role} select={setRole} />}
      <Row title="Acesso ativo" trailing={<Switch accessibilityLabel="Acesso ativo" disabled={disabled} value={active} onValueChange={setActive} />} />
      <Copy bold>Permissões</Copy>
      {permissions.filter(permission => permission !== 'liturgia').map((permission) => <Row key={permission} title={permission} trailing={<Switch accessibilityLabel={permission} disabled={disabled} value={grants.includes(permission)} onValueChange={(on) => setGrants((prev) => on ? [...new Set([...prev, permission])] : prev.filter((p) => p !== permission))} />} />)}
    </Card>
    {request.error && <Copy>{request.error.message}</Copy>}
    <Button label="Salvar permissões" busy={request.isPending} disabled={disabled} onPress={() => request.mutate()} />
    <Button label="Voltar à lista" variant="secondary" onPress={dismiss} />
  </Screen>;
}

const reasons = { 'Correção de contagem': 'correcao_contagem', 'Duplicidade': 'duplicidade', 'Registro indevido': 'registro_indevido', Outro: 'outro' } as const;
function Attendance() {
  const { admin, token } = useAdmin();
  const client = useQueryClient();
  const events = useInfiniteQuery({
    queryKey: ['admin', 'presencas', admin?.uid], initialPageParam: '',
    queryFn: async ({ pageParam, signal }) => asPage(await api<Page>(`/admin/presencas${pageParam ? `?cursor=${encodeURIComponent(pageParam)}` : ''}`, { token: await token(), signal })),
    getNextPageParam: (last) => last.nextCursor || undefined,
  });
  const [code, setCode] = useState('');
  const [mode, setMode] = useState('Registro manual');
  const [reference, setReference] = useState('');
  const [count, setCount] = useState('');
  const [reason, setReason] = useState<keyof typeof reasons>('Correção de contagem');
  const [confirm, setConfirm] = useState(false);
  const [requestId, setRequestId] = useState('');
  const request = useMutation({
    mutationFn: async () => {
      const codigo = code.trim().toUpperCase();
      if (!/^HOPE-\d{4}-\d{4,}$/.test(codigo)) throw new Error('Informe o código do evento no formato HOPE-AAAA-0000.');
      const n = Number(count);
      const manual = mode === 'Registro manual';
      if (manual && !reference.trim()) throw new Error('Informe a referência recebida pelo WhatsApp.');
      if (!manual && (!count.trim() || !Number.isSafeInteger(n) || n < 0)) throw new Error('Informe um total válido.');
      const body = manual ? { codigo, referencia: reference.trim() } : { codigo, quantidadeConfirmados: n, motivo: reasons[reason], idempotencia: requestId };
      return api<{ codigo: string; quantidadeConfirmados: number }>(`/presencas/${manual ? 'manual' : 'ajuste'}`, { method: 'POST', token: await token(), body });
    },
    onSuccess: () => { setConfirm(false); setReference(''); void client.invalidateQueries({ queryKey: ['public-detail'] }); void client.invalidateQueries({ queryKey: ['admin', 'eventos'] }); void client.invalidateQueries({ queryKey: ['admin', 'presencas'] }); },
  });
  const items = events.data?.pages.flatMap((page) => page.items) ?? [];
  return <Screen title="Presenças" subtitle="Registre ou ajuste contagens dos eventos sob sua responsabilidade." admin back>
    <Copy bold size={20}>{admin?.role === 'superadministrador' ? 'Eventos com confirmação habilitada' : 'Seus eventos'}</Copy>
    <Feedback loading={events.isPending} error={events.error} retry={() => void events.refetch()} empty={!items.length ? 'Nenhum evento sob sua responsabilidade.' : undefined} />
    {items.map((item) => {
      const id = field(item, 'codigo') || item.id;
      const selected = code === id;
      const total = field(item, 'quantidadeConfirmados') || '0';
      const canManage = !item.administradorId || item.administradorId === admin?.uid;
      return <Row key={item.id} title={field(item, 'titulo') || id} subtitle={[id, displayDate(field(item, 'data')), `${total} confirmados`, !canManage && 'Somente leitura'].filter(Boolean).join(' · ')} icon={selected ? 'checkmark-circle' : 'calendar-outline'} onPress={confirm || !canManage ? undefined : () => { setCode(id); setCount(total); setReference(''); request.reset(); }} />;
    })}
    {events.hasNextPage && <Button label="Mais eventos" variant="secondary" busy={events.isFetchingNextPage} onPress={() => void events.fetchNextPage()} />}
    <Card>
      <Chips values={['Registro manual', 'Ajuste de contador']} current={mode} select={(v) => { if (!confirm) { setMode(v); request.reset(); } }} />
      <Input label="Código do evento" autoCapitalize="characters" editable={!confirm} value={code} onChangeText={setCode} placeholder="HOPE-AAAA-0000" />
      {mode === 'Registro manual' ? <Input label="Referência recebida pelo WhatsApp" autoCapitalize="none" autoCorrect={false} editable={!confirm} value={reference} onChangeText={setReference} /> :
        <><Input label="Novo total de confirmados" keyboardType="number-pad" editable={!confirm} value={count} onChangeText={setCount} /><Copy bold>Motivo</Copy><Chips values={Object.keys(reasons)} current={reason} select={(s) => { if (!confirm) setReason(s as keyof typeof reasons); }} /></>}
      {confirm ? <><Copy bold>Confirma a alteração no contador?</Copy><Button label="Confirmar alteração" busy={request.isPending} onPress={() => request.mutate()} /><Button label="Cancelar" variant="secondary" disabled={request.isPending} onPress={() => setConfirm(false)} /></> :
        <Button label="Revisar alteração" onPress={() => { setRequestId(`${Date.now()}-${Math.random().toString(36).slice(2).padEnd(12, '0')}`); setConfirm(true); request.reset(); }} />}
    </Card>
    {request.error && <Card><Copy>{request.error.message}</Copy></Card>}
    {request.data && <Card><Copy bold>Alteração salva: {request.data.quantidadeConfirmados} confirmados em {request.data.codigo}.</Copy></Card>}
  </Screen>;
}
