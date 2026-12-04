import { useEffect, useRef, useState, type FormEvent, type ReactNode, type Ref } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, ClipboardList, Copy, Eye, Filter, Pencil, Plus, Search, Send, Trash2, X } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { api, errorMessage, list, supabaseMode, type Page, type RecordItem } from './api';
import { attendance, canAccess, config, dateLabel, idOf, nice, rowTitle, schemaFor, statuses, text, type Field, type ResourceKey } from './resources';
import { eventCanBeRemoved, noticeExpiryDay } from '../../../packages/shared/src/index';

const labels: Record<string, string> = { categoria: 'Categoria', data: 'Data', local: 'Local', status: 'Status', atividade: 'Atividade', criadoEm: 'Registrado em', tema: 'Tema', destino: 'Destino', email: 'E-mail', role: 'Papel', ativo: 'Acesso', acao: 'Ação', recurso: 'Recurso', nivel: 'Nível', codigo: 'Código', quantidadeConfirmados: 'Confirmados', limiteParticipantes: 'Limite', url: 'Link', respostasComunidade: 'Respostas pendentes' };
const displayNames: Record<string, string> = { nao_lida: 'Não lida', em_analise: 'Em análise', oracao: 'Oração', superadministrador: 'Superadministrador', administrador: 'Administrador', rejeitado: 'Rejeitado', POST: 'Criação', PUT: 'Edição', DELETE: 'Exclusão' };
const valueName = (value: unknown) => displayNames[String(value)] ?? nice(value);
const dateKeys = ['data', 'criadoEm', 'atualizadoEm', 'publicadoEm', 'expiraEm'];
const noStatus = ['administradores', 'auditoria', 'termos', 'notificacoes'];
const createLabels: Partial<Record<ResourceKey, string>> = { notificacoes: 'Enviar notificação', administradores: 'Novo administrador', avisos: 'Novo aviso', eventos: 'Novo evento' };
const normalize = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
const communityAnswers = (value: unknown): RecordItem[] => Array.isArray(value) ? value : [];

export function Heading({ title, description, actions, headingRef }: { title: string; description: string; actions?: ReactNode; headingRef?: Ref<HTMLHeadingElement> }) {
  return <div className="page-heading"><div><h1 ref={headingRef} tabIndex={headingRef ? -1 : undefined}>{title}</h1><p>{description}</p></div>{actions}</div>;
}

export function Badge({ value }: { value: unknown }) {
  const key = String(value);
  const color = ['publicado', 'ativa', 'ativo', 'true', 'aceita', 'concluida'].includes(key) ? 'green'
    : ['pendente', 'nao_lida', 'em_analise', 'suspeito'].includes(key) ? 'amber'
    : ['cancelado', 'rejeitado', 'bloqueado'].includes(key) ? 'red' : ['rascunho', 'lida'].includes(key) ? 'purple' : 'neutral';
  return <span className={`badge ${color}`}>{valueName(value)}</span>;
}

function Code({ code }: { code: string }) {
  const [feedback, setFeedback] = useState('');
  return <div className="event-code"><code>{code || '—'}</code>{code && <button type="button" className="icon-button" aria-label="Copiar código" title="Copiar código" onClick={() => {
    if (!navigator.clipboard) { setFeedback('Selecione o código para copiá-lo.'); return; }
    void navigator.clipboard.writeText(code).then(() => setFeedback('Copiado.')).catch(() => setFeedback('Selecione o código para copiá-lo.'));
  }}><Copy size={14} /></button>}<small role="status">{feedback}</small></div>;
}

function cell(row: RecordItem, key: string) {
  if (key === 'respostasComunidade') return communityAnswers(row[key]).filter(answer => answer.status === 'pendente').length;
  if (key === 'ativo') return <Badge value={row.ativo === false ? 'inativo' : row.ativo === true ? 'ativo' : undefined} />;
  if (['status', 'nivel'].includes(key)) return <Badge value={row[key]} />;
  if (dateKeys.includes(key)) return dateLabel(row[key], String(row[key] ?? '').includes('T'));
  return key === 'role' || key === 'destino' ? valueName(row[key]) : text(row[key]);
}

function MobileRecord({ title, icon, fields, children }: { title: string; icon?: ReactNode; fields: [string, ReactNode][]; children?: ReactNode }) {
  return <li className="mobile-record">
    <div className="mobile-record-title">{icon && <span className="list-icon" aria-hidden="true">{icon}</span>}<h2>{title}</h2></div>
    {!!fields.length && <dl className="mobile-record-fields">{fields.map(([label, value]) =>
      <div key={label}><dt>{label}</dt><dd>{value}</dd></div>,
    )}</dl>}
    {children && <div className="button-row mobile-record-actions">{children}</div>}
  </li>;
}

function Summary({ row, omit = [] }: { row: RecordItem; omit?: string[] }) {
  return <dl className="summary">
    {Object.entries(row).filter(([key, value]) => !omit.includes(key) && value != null).map(([key, value]) =>
      <div key={key}><dt>{labels[key] ?? valueName(key.replace(/([A-Z])/g, ' $1'))}</dt><dd>{typeof value === 'object' && value !== null ? <pre>{JSON.stringify(value, null, 2)}</pre> : cell(row, key)}</dd></div>,
    )}
  </dl>;
}

function initialValues(resource: ResourceKey, row: RecordItem | undefined) {
  if (row) return Object.fromEntries(config(resource).fields.map((field) => [field.key, resource === 'avisos' && field.key === 'expiraEm' ? noticeExpiryDay(row[field.key]) : row[field.key]]));
  return {
    status: resource === 'avisos' ? 'publicado' : 'rascunho', prioridade: 'normal', destino: 'inicio', nivel: 'suspeito',
    ...(resource === 'novenas' && { dias: [{ oracao: '', reflexao: '' }] }),
    ...(resource === 'administradores' && { role:'administrador',ativo:true,permissoes:[] }),
  };
}

function formatInput(value: unknown, type: Field['type']): string {
  if (type === 'datetime-local' && typeof value === 'string') {
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return value;
    const date = new Date(value);
    if (!Number.isNaN(date.valueOf())) return new Date(date.valueOf() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
  }
  if (Array.isArray(value) && type === 'lines') return value.join('\n');
  return value == null ? '' : String(value);
}

function serialize(fields: Field[], values: RecordItem): RecordItem {
  const data: RecordItem = {};
  for (const field of fields) {
    const raw = values[field.key];
    if (raw == null || (typeof raw === 'string' && !raw.trim())) continue;
    if (field.type === 'number') data[field.key] = Number(raw);
    else if (field.type === 'datetime-local' && typeof raw === 'string') data[field.key] = new Date(raw).toISOString();
    else if (field.type === 'lines' && typeof raw === 'string') data[field.key] = raw.split('\n').map((line) => line.trim()).filter(Boolean);
    else if (field.type === 'reading' && typeof raw === 'object' && raw && !Object.values(raw).some(Boolean) && !field.required) continue;
    else data[field.key] = typeof raw === 'string' ? raw.trim() : raw;
  }
  return data;
}

function EventPicker({ value, pick, required, error }: { value: string; pick: (code: string) => void; required?: boolean; error?: string }) {
  const [query, setQuery] = useState('');
  const [options, setOptions] = useState<RecordItem[]>();
  const [loadError, setLoadError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    void api<Page>('/admin/eventos-vinculaveis', { signal: controller.signal }).then(page => {
      if (!controller.signal.aborted) setOptions(page.items);
    }).catch(reason => { if (!controller.signal.aborted) setLoadError(errorMessage(reason)); });
    return () => controller.abort();
  }, [attempt]);
  const trimmed = normalize(query.trim());
  const matches = (options ?? []).filter(item => {
    const code = normalize(String(item.codigo ?? ''));
    return !trimmed || trimmed.split(/\s+/).every(word => normalize(`${rowTitle(item)} ${code}`).includes(word) || code.replace(/-/g, '').includes(word));
  });
  const label = (item: RecordItem) => `${rowTitle(item)} · ${dateLabel(item.data)} · ${String(item.codigo)}`;
  const picked = options?.find(item => item.codigo === value);
  return <fieldset className="field-group event-picker span-all">
    <legend>Vincular evento{required ? ' *' : ''}</legend>
    <label>Buscar por nome ou código<input type="search" value={query} onChange={event => setQuery(event.target.value)} autoComplete="off" placeholder="Ex.: Encontro ou HOPE-2026" /></label>
    <label>Evento<select value={value} required={required} aria-invalid={!!error} onChange={event => pick(event.target.value)}>
      <option value="">{required ? 'Selecione um evento' : 'Não vincular evento'}</option>
      {value && !matches.some(item => item.codigo === value) && <option value={value}>{picked ? label(picked) : `Evento vinculado · ${value}`}</option>}
      {matches.map(item => <option key={String(item.codigo)} value={String(item.codigo)}>{label(item)}</option>)}
    </select></label>
    {loadError ? <div className="button-row"><small role="alert">{loadError}</small><button type="button" className="button" onClick={() => { setLoadError(''); setAttempt(n => n + 1); }}>Tentar novamente</button></div> :
      !options ? <small role="status">Buscando eventos…</small> :
        <small>{matches.length ? `${matches.length} ${matches.length===1?'evento encontrado':'eventos encontrados'}. Os próximos aparecem antes dos recentes.` : 'Nenhum evento publicado encontrado.'}</small>}
    {!!error && <small className="field-error">{error}</small>}
  </fieldset>;
}

function QuestionAnswers({ row }: { row: RecordItem }) {
  const [answers, setAnswers] = useState(() => communityAnswers(row.respostasComunidade));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  if (row.status !== 'publicado') return null;
  async function moderateAnswer(answer: RecordItem, status: 'publicado' | 'rejeitado') {
    setBusy(true); setError(''); setMessage('');
    try {
      const page = await api<Page>(`/admin/perguntas/${encodeURIComponent(idOf(row))}/respostas/${encodeURIComponent(idOf(answer))}`, { method: 'PUT', body: { status } });
      setAnswers(page.items);
      setMessage(status === 'publicado' ? 'Resposta publicada.' : 'Resposta removida.');
    } catch (reason) { setError(errorMessage(reason)); }
    finally { setBusy(false); }
  }
  return <section className="panel editor answer-moderation">
    <h2>Respostas da comunidade</h2>
    {!!error && <p className="notice danger" role="alert">{error}</p>}
    {!!message && <p className="notice success" role="status">{message}</p>}
    {!answers.length && <p>Nenhuma resposta recebida nesta pergunta.</p>}
    {answers.map(answer => <div key={idOf(answer)} className="inbox-message">
      <Badge value={answer.status} /><p>{String(answer.texto ?? '')}</p>
      <div className="button-row">
        {answer.status === 'pendente' && <button type="button" className="button primary" disabled={busy} onClick={() => void moderateAnswer(answer, 'publicado')}>Publicar resposta</button>}
        <button type="button" className="button" disabled={busy} onClick={() => void moderateAnswer(answer, 'rejeitado')}>{answer.status === 'publicado' ? 'Remover resposta' : 'Rejeitar resposta'}</button>
      </div>
    </div>)}
  </section>;
}

function FieldInput({ field, value, onChange, responsibles, error }: { field: Field; value: unknown; onChange: (value: unknown) => void; responsibles: RecordItem[]; error?: string }) {
  const { type, label, required, options } = field;
  const title = <span>{label}{required && <span className="required" aria-hidden="true"> *</span>}</span>;
  const feedback = error && <small className="field-error">{error}</small>;
  if (type === 'event-picker') return <EventPicker value={String(value ?? '')} pick={onChange} required={required} error={error} />;
  if (type === 'days') {
    const days = Array.isArray(value) ? value as RecordItem[] : [];
    const set = (index: number, key: string, content: string) => onChange(days.map((day, i) => i === index ? { ...day, [key]: content } : day));
    return <fieldset className="field-group span-all"><legend>{title}</legend>
      {days.map((day, index) => <div className="day-card" key={index}>
        <div className="day-title"><strong>Dia {index + 1}</strong><button type="button" disabled={days.length <= 1} className="icon-button" aria-label={`Remover dia ${index + 1}`} onClick={() => onChange(days.filter((_, i) => index !== i))}><X size={16} /></button></div>
        <div className="form-grid"><label>Oração<textarea required value={String(day.oracao ?? '')} onChange={(event) => set(index, 'oracao', event.target.value)} /></label><label>Reflexão<textarea required value={String(day.reflexao ?? '')} onChange={(event) => set(index, 'reflexao', event.target.value)} /></label></div>
      </div>)}
      <button type="button" className="button" disabled={days.length >= 31} onClick={() => onChange([...days, { oracao: '', reflexao: '' }])}><Plus size={16} /> Adicionar dia</button>{feedback}
    </fieldset>;
  }
  if (type === 'reading') {
    const reading = typeof value === 'object' && value ? value as RecordItem : {};
    const mandatory = required || Boolean(reading.referencia || reading.texto);
    return <fieldset className="field-group span-all"><legend>{title}</legend><div className="form-grid">
      <label>Referência<input required={mandatory} value={String(reading.referencia ?? '')} onChange={(event) => onChange({ ...reading, referencia: event.target.value })} /></label>
      <label>Texto<textarea required={mandatory} value={String(reading.texto ?? '')} onChange={(event) => onChange({ ...reading, texto: event.target.value })} /></label>
    </div>{feedback}</fieldset>;
  }
  if (type === 'permissions') {
    const picked = Array.isArray(value) ? value : [];
    return <fieldset className="field-group span-all"><legend>{title}</legend><div className="permission-grid">{options?.map((item) => <label className="check-line" key={item}>
      <input type="checkbox" checked={picked.includes(item)} onChange={(event) => onChange(event.target.checked ? [...picked, item] : picked.filter((entry) => entry !== item))} />{item === 'presencas' ? 'Presenças' : item === 'moderacao' ? 'Moderação' : config(item as ResourceKey)?.title ?? valueName(item)}
    </label>)}</div>{feedback}</fieldset>;
  }
  if (type === 'checkbox') return <label className="check-line"><input type="checkbox" checked={value === true} onChange={(event) => onChange(event.target.checked)} />{title}{feedback}</label>;
  const val = formatInput(value, type);
  return <label className={type === 'textarea' ? 'span-all' : ''}>{title}
    {type === 'select' || type === 'responsible'
      ? <select required={required} aria-invalid={!!error} value={val} onChange={(event) => onChange(event.target.value)}><option value="">Selecione…</option>
        {type === 'select' ? options?.map((item) => <option key={item} value={item}>{valueName(item)}</option>) : <>
          {val && !responsibles.some((row) => idOf(row) === val) && <option value={val}>{val}</option>}
          {responsibles.filter((row) => idOf(row)).map((row) => <option key={idOf(row)} value={idOf(row)}>{rowTitle(row)}</option>)}
        </>}</select>
      : type === 'textarea' || type === 'lines'
        ? <textarea required={required} aria-invalid={!!error} value={val} onChange={(event) => onChange(event.target.value)} />
        : <input type={type ?? 'text'} required={required} aria-invalid={!!error} value={val} onChange={(event) => onChange(event.target.value)} min={type === 'number' ? 1 : undefined} />}
    {feedback}
  </label>;
}

function Editor({ resource, row, profile, onBack, onSaved }: { resource: ResourceKey; row?: RecordItem; profile: RecordItem; onBack: () => void; onSaved: (message: string) => void }) {
  const setup = config(resource);
  const [values, setValues] = useState<RecordItem>(() => initialValues(resource, row));
  const [responsibles, setResponsibles] = useState<RecordItem[]>([]);
  const [loadError, setLoadError] = useState('');
  const [issues, setIssues] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => { headingRef.current?.focus(); }, []);
  const isEvent = resource === 'eventos' || resource === 'hope-fit';
  const fields = setup.fields.filter((field) => (field.key !== 'atividade' || resource === 'hope-fit' || values.categoria === 'Hope Fit')&&(resource!=='administradores'||supabaseMode||field.key!=='email')).map((field) =>
    field.key === 'atividade' ? { ...field, required: true }
      : field.key === 'eventoCodigo' && resource === 'avisos' && values.confirmacaoHabilitada === true ? { ...field, required: true }
        : field,
  );
  useEffect(() => {
    if (!isEvent) return;
    const controller = new AbortController();
    async function load() {
      const items: RecordItem[] = [];
      let cursor: string | undefined;
      do {
        const page: Page = await list('responsaveis', controller.signal, { cursor, limit: 50 });
        items.push(...page.items);
        cursor = page.nextCursor || undefined;
      } while (cursor && !controller.signal.aborted);
      if (!controller.signal.aborted) setResponsibles(items);
    }
    void load().catch((reason) => { if (!controller.signal.aborted) setLoadError(errorMessage(reason)); });
    return () => controller.abort();
  }, [isEvent]);
  const protectedAdmin = resource === 'administradores' && row && (row.inicial === true || idOf(row) === profile.uid);
  const protectedEvent = resource === 'eventos' && row?.categoria === 'Hope Fit' && !canAccess(profile, 'hope-fit');
  const viewOnly = setup.readOnly || (resource === 'notificacoes' && !!row) || protectedAdmin || protectedEvent;
  const path = resource === 'administradores' ? '/administradores' : `/admin/${resource}`;
  const endpoint = row ? `${path}/${encodeURIComponent(idOf(row))}` : path;
  const showDelete = row && !viewOnly && (!isEvent || profile.role === 'superadministrador') && (resource !== 'administradores'||supabaseMode) && resource !== 'notificacoes';
  const canDelete = showDelete && (!isEvent || eventCanBeRemoved(row.status, row.inicioEm));
  const submitLabel = resource === 'notificacoes' ? 'Enviar agora' : row ? 'Salvar alterações' : resource === 'administradores' ? 'Criar administrador' : isEvent ? 'Criar evento' : resource === 'avisos' ? (values.status === 'publicado' ? 'Publicar aviso' : 'Salvar aviso') : 'Criar registro';

  async function submit(event: FormEvent) {
    event.preventDefault(); setError(''); setIssues({});
    if (viewOnly) return;
    try {
      let body = serialize(fields, values);
      if (resource === 'hope-fit') body.categoria = 'Hope Fit';
      if (resource === 'administradores') body = { ...body, ativo: values.ativo === true, permissoes: values.permissoes ?? [] };
      const schema = schemaFor(resource);
      if (schema) {
        const result = schema.safeParse(body);
        if (!result.success) {
          const fieldIssues: Record<string, string> = {};
          for (const issue of result.error.issues) fieldIssues[String(issue.path[0] ?? '')] ??= issue.message;
          setIssues(fieldIssues);
          setError('Revise os campos destacados antes de continuar.');
          return;
        }
        body = result.data;
      }
      setBusy(true);
      const result=await api<{id?:string;redefinirSenha?:boolean;enfileirado?:boolean}>(endpoint, { method: row ? resource === 'administradores' ? 'PATCH' : 'PUT' : 'POST', body });
      onSaved(!row&&isEvent&&result?.id?`Evento criado. Código: ${result.id}.`:resource==='administradores'&&(!row||result?.redefinirSenha)?'Conta salva. A pessoa deve usar “Esqueci minha senha” com o e-mail cadastrado.':resource === 'notificacoes' ? (result?.enfileirado ? 'Aviso publicado e colocado na fila de envio.' : 'Notificação enviada.') : resource==='avisos'&&result?.enfileirado ? 'Aviso salvo. A notificação está na fila para a data de publicação.' : row ? 'Alterações salvas.' : 'Registro criado.');
    } catch (reason) { setError(errorMessage(reason)); }
    finally { setBusy(false); }
  }
  async function remove() {
    if (!canDelete) return;
    setBusy(true); setError('');
    try { await api(endpoint, { method: 'DELETE' }); onSaved(isEvent ? 'Evento excluído da agenda e do histórico do painel.' : 'Registro excluído.'); }
    catch (reason) { setError(errorMessage(reason)); }
    finally { setBusy(false); setConfirmDelete(false); }
  }
  return <>
    <button type="button" className="text-button back-link" onClick={onBack}><ArrowLeft size={17} /> Voltar para {setup.title}</button>
    <Heading headingRef={headingRef} title={viewOnly ? setup.singular : resource === 'notificacoes' ? 'Enviar notificação' : row ? `Editar ${setup.singular.toLocaleLowerCase('pt-BR')}` : `Criar ${setup.singular.toLocaleLowerCase('pt-BR')}`} description={row ? rowTitle(row) : setup.description} />
    <section className="panel editor">
      {viewOnly ? <>{protectedAdmin && <p className="notice">{row?.inicial ? 'A conta inicial é protegida e não pode ser alterada pelo painel.' : 'Você não pode alterar as permissões da sua própria conta.'}</p>}<Summary row={row ?? {}} /></> : <form onSubmit={submit}>
        {setup.inbox && row && <div className="inbox-message"><strong>Mensagem recebida</strong><p>{text(row.texto ?? row.descricao ?? row.pergunta)}</p>{row.categoria != null && <Badge value={row.categoria} />}</div>}
        {resource === 'avisos' && <p className="notice"><strong>Publicado</strong> envia o aviso agora. Para guardar sem enviar, selecione <strong>Rascunho</strong>. Quando informada, a data de expiração é o último dia em que o aviso fica visível.</p>}
        {resource === 'perguntas' && <p className="notice">Após publicar a pergunta, ela poderá receber respostas anônimas. Só aparecem no app as respostas aprovadas pela equipe.</p>}
        {resource === 'notificacoes' && <p className="notice">Ao enviar, a notificação será encaminhada agora. Revise o conteúdo antes de confirmar.</p>}
        {resource === 'administradores' && supabaseMode && <p className="notice">{row?.exclusaoPendente ? 'A conta está inativa. Use Excluir para tentar finalizar a exclusão.' : row ? 'Alterar o e-mail invalida o acesso anterior. A pessoa deve redefinir a senha pelo novo endereço.' : 'Nenhum e-mail é enviado automaticamente. Oriente a pessoa a usar “Esqueci minha senha”.'}</p>}
        {isEvent && row && <div className="inbox-message"><strong>Código do evento</strong><Code code={String(row.codigo ?? idOf(row))} /><p>{text(row.quantidadeConfirmados)} confirmações · Para retirar um evento futuro da Agenda, cancele ou arquive.</p>
          {showDelete && !canDelete && <p>Só é possível excluir rascunhos ou eventos cuja data e hora de início já passaram.</p>}
        </div>}
        {isEvent && !row && <p className="notice">O código do evento será gerado automaticamente ao salvar.</p>}
        {loadError && <p className="notice danger" role="alert">{loadError}</p>}
        <fieldset disabled={busy} className="form-grid editor-fields">
          {fields.map((field) => <FieldInput key={field.key} field={resource === 'eventos' && field.key === 'categoria' && !canAccess(profile, 'hope-fit') ? { ...field, options: field.options?.filter((value) => value !== 'Hope Fit') } : field} value={values[field.key]} onChange={(value) => setValues((current) => ({ ...current, [field.key]: value }))} responsibles={responsibles} error={issues[field.key]} />)}
        </fieldset>
        {error && <p className="notice danger" role="alert">{error} {issues['']}</p>}
        {confirmDelete && <div className="notice danger"><p>{isEvent && row ? `Excluir “${rowTitle(row)}” (${idOf(row)}) da agenda e do histórico do painel? A ação fica registrada na auditoria e o código não será reutilizado.` : resource==='administradores'?'Excluir esta conta e retirar o acesso ao painel? O histórico dos eventos será preservado.':'Excluir este registro permanentemente?'}</p><div className="button-row"><button type="button" className="button" disabled={busy} onClick={() => setConfirmDelete(false)}>Cancelar exclusão</button><button type="button" className="button destructive" onClick={() => void remove()} disabled={busy || !canDelete}>Confirmar exclusão</button></div></div>}
        <div className="editor-actions">{showDelete && !confirmDelete && <button type="button" className="button ghost-danger" onClick={() => setConfirmDelete(true)} disabled={busy || !canDelete}><Trash2 size={16} /> {isEvent ? 'Excluir evento' : 'Excluir'}</button>}
          <div className="button-row"><button className="button" type="button" onClick={onBack}>Cancelar</button><button type="submit" className="button primary" disabled={busy || confirmDelete || row?.exclusaoPendente === true}>{resource === 'notificacoes' && <Send size={16} />}{busy ? 'Aguarde…' : submitLabel}</button></div>
        </div>
      </form>}
    </section>
    {resource === 'perguntas' && row && <QuestionAnswers row={row} />}
  </>;
}

function useList(resource: string, q: string, status: string, category = '', activity = '') {
  const [cursors, setCursors] = useState<(string | undefined)[]>([undefined]);
  const [page, setPage] = useState<Page>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  const cursor = cursors.at(-1);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError('');
    list(resource, controller.signal, { q, status, cursor, limit: 20, categoria: category, atividade: activity })
      .then((value) => { if (!controller.signal.aborted) setPage(value); })
      .catch((reason) => { if (!controller.signal.aborted) { setPage(undefined); setError(errorMessage(reason)); } })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [resource, q, status, cursor, version, category, activity]);
  return {
    page, loading, error, number: cursors.length,
    reset: () => setCursors([undefined]),
    refresh: () => setVersion((value) => value + 1),
    back: () => setCursors((current) => current.length > 1 ? current.slice(0, -1) : current),
    next: () => { if (page?.nextCursor) setCursors((current) => [...current, page.nextCursor as string]); },
  };
}

function Pagination({ state, count }: { state: ReturnType<typeof useList>; count: number }) {
  return <footer className="pagination"><span>{count} {count === 1 ? 'registro nesta página' : 'registros nesta página'}</span>
    <div><button className="icon-button" aria-label="Página anterior" onClick={state.back} disabled={state.number === 1 || state.loading}><ChevronLeft size={17} /></button><span>Página {state.number}</span><button className="icon-button" aria-label="Próxima página" onClick={state.next} disabled={!state.page?.nextCursor || state.loading}><ChevronRight size={17} /></button></div>
  </footer>;
}

function SearchForm({ query, setQuery, onSearch, placeholder, children }: { query: string; setQuery: (value: string) => void; onSearch: (value: string) => void; placeholder: string; children?: ReactNode }) {
  return <form className="list-filters" role="search" onSubmit={(event) => { event.preventDefault(); onSearch(query.trim()); }}>
    <div className="filter-search"><Search size={17} /><input aria-label={placeholder} placeholder={placeholder} maxLength={80} value={query} onChange={(event) => setQuery(event.target.value)} />{query && <button type="button" className="text-button" aria-label="Limpar busca" onClick={() => { setQuery(''); onSearch(''); }}><X size={16} /></button>}</div>
    <button className="button" type="submit">Buscar</button>{children}
  </form>;
}

function ListState({ state, count }: { state: ReturnType<typeof useList>; count: number }) {
  if (state.loading) return <div className="empty" role="status"><span className="spinner" /><p>Carregando registros…</p></div>;
  if (state.error) return <div className="empty"><p className="notice danger" role="alert">{state.error}</p><button className="button" onClick={state.refresh}>Tentar novamente</button></div>;
  if (!count) return <div className="empty"><ClipboardList size={28} /><h2>Nenhum registro encontrado</h2><p>Experimente ajustar a busca ou os filtros.</p></div>;
  return null;
}

export function ResourcePage({ resource, profile }: { resource: ResourceKey; profile: RecordItem }) {
  const setup = config(resource);
  const [query, setQuery] = useState('');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [category, setCategory] = useState('');
  const [activity, setActivity] = useState('');
  const [message, setMessage] = useState('');
  const [selected, setSelected] = useState<RecordItem>();
  const [params, setParams] = useSearchParams();
  const clientSearch = ['administradores', 'auditoria', 'termos'].includes(resource);
  const state = useList(resource, clientSearch ? '' : q, status, category, activity);
  const canCreate = !setup.readOnly && !setup.inbox && (resource !== 'administradores'||supabaseMode);
  const creating = canCreate && params.get('novo') === '1';
  const categoryOptions = setup.categoryOptions ?? setup.fields.find(({ key }) => key === 'categoria')?.options;
  const activityOptions = resource === 'hope-fit' ? setup.fields.find(({ key }) => key === 'atividade')?.options : undefined;
  const statusOptions = setup.statusOptions ?? (noStatus.includes(resource) ? [] : statuses);
  const columns = setup.columns ?? (categoryOptions ? ['categoria', 'status', 'criadoEm'] : ['status', 'criadoEm']);
  const rows = (state.page?.items ?? []).filter((row) => !clientSearch || !q || normalize(`${rowTitle(row)} ${row.email ?? ''} ${row.acao ?? ''} ${valueName(row.acao)} ${row.recurso ?? ''} ${row.nivel ?? ''}`).includes(normalize(q)));
  const readOnly = (row: RecordItem) => setup.readOnly || resource === 'notificacoes' || (resource === 'administradores' && (row.inicial === true || idOf(row) === profile.uid)) || (resource === 'eventos' && row.categoria === 'Hope Fit' && !canAccess(profile, 'hope-fit'));
  const action = (row: RecordItem, mobile = false) => {
    const label = readOnly(row) ? 'Ver detalhes' : 'Editar';
    return <button type="button" className={mobile ? 'button' : 'icon-button'} title={label} aria-label={`${label}: ${rowTitle(row)}`} onClick={() => { setMessage(''); setSelected(row); }}>{readOnly(row) ? <Eye size={17} /> : <Pencil size={16} />}{mobile && label}</button>;
  };
  function close() { setSelected(undefined); setParams({}, { replace: true }); }
  if (selected || creating) return <Editor key={selected ? idOf(selected) : 'novo'} resource={resource} row={selected} profile={profile} onBack={close} onSaved={(value) => { close(); setMessage(value); state.refresh(); }} />;
  const createLabel = createLabels[resource] ?? 'Criar registro';
  return <>
    <Heading title={setup.title} description={setup.description} actions={canCreate && <button className="button primary" onClick={() => { setMessage(''); setParams({ novo: '1' }); }}>{resource === 'notificacoes' ? <Send size={17} /> : <Plus size={18} />}{createLabel}</button>} />
    {message && <p className="notice success" role="status">{message}</p>}
    <section className="panel">
      <SearchForm query={query} setQuery={setQuery} onSearch={(value) => { state.reset(); setQ(value); }} placeholder={`Buscar em ${setup.title}…`}>
        {!!categoryOptions?.length && <label className="select-filter"><Filter size={15} /><select aria-label="Filtrar por categoria" value={category} onChange={(event) => { state.reset(); setCategory(event.target.value); }}><option value="">Todas as categorias</option>{categoryOptions.map((item) => <option key={item}>{item}</option>)}</select></label>}
        {!!activityOptions?.length && <label className="select-filter"><Filter size={15} /><select aria-label="Filtrar por atividade" value={activity} onChange={(event) => { state.reset(); setActivity(event.target.value); }}><option value="">Todas as atividades</option>{activityOptions.map((item) => <option key={item}>{item}</option>)}</select></label>}
        {!!statusOptions.length && <label className="select-filter"><Filter size={15} /><select aria-label="Filtrar por status" value={status} onChange={(event) => { state.reset(); setStatus(event.target.value); }}><option value="">Todos os status</option>{statusOptions.map((item) => <option key={item} value={item}>{valueName(item)}</option>)}</select></label>}
      </SearchForm>
      <ListState state={state} count={rows.length} />
      {!state.loading && !state.error && !!rows.length && <><div className="table-wrap responsive-table"><table>
        <thead><tr><th>{setup.inbox ? 'Mensagem' : resource === 'administradores' ? 'Nome' : setup.singular}</th>{columns.map((key) => <th key={key}>{labels[key] ?? key}</th>)}<th className="actions-column">Ações</th></tr></thead>
        <tbody>{rows.map((row, index) => <tr key={idOf(row) || index}><td className="row-title"><span className="list-icon"><setup.icon size={16} /></span><span>{rowTitle(row)}</span></td>{columns.map((key) => <td key={key}>{cell(row, key)}</td>)}<td className="actions-column">{action(row)}</td></tr>)}</tbody>
      </table></div>
      <ul className="mobile-record-list" role="list" aria-label={setup.title}>
        {rows.map((row, index) => <MobileRecord key={idOf(row) || index} title={rowTitle(row)} icon={<setup.icon size={16} />}
          fields={columns.filter((key) => row[key] != null && row[key] !== '').map((key) => [labels[key] ?? key, cell(row, key)])}>{action(row, true)}</MobileRecord>)}
      </ul></>}
      {!state.error && <Pagination state={state} count={rows.length} />}
    </section>
    {clientSearch && resource !== 'administradores' && q && <p className="filter-hint">A busca é aplicada aos registros de cada página.</p>}
  </>;
}

const adjustmentReasons = { correcao_contagem: 'Correção de contagem', duplicidade: 'Duplicidade', registro_indevido: 'Registro indevido', outro: 'Outro' };

export function Attendance({ profile }: { profile: RecordItem }) {
  const [query, setQuery] = useState('');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [mode, setMode] = useState<'manual' | 'ajuste'>();
  const [fields, setFields] = useState<RecordItem>({});
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [operationId, setOperationId] = useState<string>();
  const [focusRequest, setFocusRequest] = useState(0);
  const editorHeading = useRef<HTMLHeadingElement>(null);
  const state = useList('presencas', q, status);
  useEffect(() => {
    if (focusRequest) editorHeading.current?.focus();
  }, [focusRequest]);
  function start(next: 'manual' | 'ajuste', row?: RecordItem) {
    setFields({ codigo: row?.codigo ?? row?.id ?? '', quantidadeConfirmados: row?.quantidadeConfirmados, motivo: '' });
    setOperationId(globalThis.crypto?.randomUUID?.());
    setError(''); setMessage(''); setMode(next); setFocusRequest((value) => value + 1);
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true); setError('');
    try {
      const body = mode === 'manual'
        ? { codigo: fields.codigo, referencia: String(fields.referencia).trim() }
        : { codigo: fields.codigo, quantidadeConfirmados: Number(fields.quantidadeConfirmados), motivo: fields.motivo, idempotencia: operationId };
      await api(`/presencas/${mode}`, { method: 'POST', body });
      setMode(undefined); state.refresh(); setMessage(mode === 'manual' ? 'Presença registrada.' : 'Confirmações ajustadas.');
    } catch (reason) { setError(errorMessage(reason)); }
    finally { setBusy(false); }
  }
  const rows = state.page?.items ?? [];
  const rowActions = (row: RecordItem) => row.administradorId === profile.uid ? <>
    <button type="button" className="button" disabled={busy || row.confirmacaoHabilitada === false} aria-label={`Registrar presença: ${rowTitle(row)}`} onClick={() => start('manual', row)}>Registrar</button>
    <button type="button" className="button" disabled={busy} aria-label={`Ajustar confirmações: ${rowTitle(row)}`} onClick={() => start('ajuste', row)}>Ajustar</button>
  </> : null;
  return <>
    <Heading {...attendance} actions={<div className="button-row"><button className="button" disabled={busy} onClick={() => start('ajuste')}>Ajustar contador</button><button className="button primary" disabled={busy} onClick={() => start('manual')}><Plus size={18} /> Registrar presença</button></div>} />
    {message && <p className="notice success" role="status">{message}</p>}
    {mode && <section className="panel editor attendance-editor"><h2 ref={editorHeading} tabIndex={-1}>{mode === 'manual' ? 'Registrar presença manual' : 'Ajustar confirmações'}</h2>
      <form onSubmit={submit}><p className="notice">{mode === 'manual' ? 'Cole somente a referência temporária recebida pelo WhatsApp. A confirmação ficará vinculada à sessão original.' : 'Informe o novo total do evento, não a diferença. Essa ação não confirma sessões individuais.'}</p><fieldset disabled={busy} className="form-grid editor-fields">
        <label>Código do evento<input required pattern="HOPE-[0-9]{4}-[0-9]{4,}" placeholder="HOPE-2026-0001" value={String(fields.codigo ?? '')} onChange={(event) => setFields({ ...fields, codigo: event.target.value.toUpperCase() })} /></label>
        {mode === 'manual' ? <label>Referência do WhatsApp<input required autoComplete="off" spellCheck={false} pattern={'[A-Za-z0-9_\\-]{32}'} maxLength={32} value={String(fields.referencia ?? '')} onChange={(event) => setFields({ ...fields, referencia: event.target.value.trim() })} /></label> : <>
          <label>Novo total de confirmações<input type="number" min={0} step={1} required value={String(fields.quantidadeConfirmados ?? '')} onChange={(event) => setFields({ ...fields, quantidadeConfirmados: event.target.value })} /></label>
          <label>Motivo<select required value={String(fields.motivo ?? '')} onChange={(event) => setFields({ ...fields, motivo: event.target.value })}><option value="">Selecione…</option>{Object.entries(adjustmentReasons).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        </>}
      </fieldset>{error && <p className="notice danger" role="alert">{error}</p>}<div className="button-row"><button className="button" type="button" disabled={busy} onClick={() => setMode(undefined)}>Cancelar</button><button className="button primary" disabled={busy}>{busy ? 'Aguarde…' : 'Salvar'}</button></div></form>
    </section>}
    <section className="panel">
      <SearchForm query={query} setQuery={setQuery} onSearch={(value) => { state.reset(); setQ(value); }} placeholder="Buscar por código ou evento…">
        <label className="select-filter"><Filter size={15} /><select aria-label="Filtrar por status" value={status} onChange={(event) => { state.reset(); setStatus(event.target.value); }}><option value="">Todos os status</option>{config('eventos').statusOptions?.map((item) => <option key={item} value={item}>{valueName(item)}</option>)}</select></label>
      </SearchForm>
      <ListState state={state} count={rows.length} />
      {!state.loading && !state.error && !!rows.length && <><div className="table-wrap responsive-table"><table><thead><tr><th>Evento</th><th>Código</th><th>Data</th><th>Confirmados</th><th>Limite</th><th>Status</th><th>Ações</th></tr></thead><tbody>
        {rows.map((row, index) => <tr key={idOf(row) || index}><td className="row-title">{rowTitle(row)}</td><td><Code code={String(row.codigo ?? idOf(row))} /></td><td>{cell(row, 'data')}</td><td>{text(row.quantidadeConfirmados)}</td><td>{cell(row, 'limiteParticipantes')}</td><td>{cell(row, 'status')}</td><td><div className="button-row">{rowActions(row) ?? '—'}</div></td></tr>)}
      </tbody></table></div>
      <ul className="mobile-record-list" role="list" aria-label="Eventos com confirmação de presença">
        {rows.map((row, index) => <MobileRecord key={idOf(row) || index} title={rowTitle(row)}
          fields={[
            ['Confirmados', <strong>{text(row.quantidadeConfirmados)}</strong>],
            ['Limite', cell(row, 'limiteParticipantes')],
            ['Data', cell(row, 'data')],
            ['Status', cell(row, 'status')],
            ['Código', <Code code={String(row.codigo ?? idOf(row))} />],
          ]}>{rowActions(row)}</MobileRecord>)}
      </ul></>}
      {!state.error && <Pagination state={state} count={rows.length} />}
    </section>
  </>;
}
