import { useEffect, useState } from 'react';
import { Archive, ArrowRight, Bell, CalendarDays, Clock3, HandHeart, ImagePlus, Lightbulb, MapPin, Megaphone, MessageCircleQuestion, NotebookTabs, Sparkles, Users, type LucideIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import { list, type Page, type RecordItem } from './api';
import { canAccess, dateLabel, idOf, rowTitle, text, type ResourceKey } from './resources';
import { Badge, Heading } from './Management';

type Feed = { items: RecordItem[]; error?: boolean };
const feeds = [
  { key: 'eventos', status: 'publicado' },
  { key: 'avisos', status: '' },
  { key: 'perguntas', status: 'pendente' },
  { key: 'sugestoes', status: 'nao_lida' },
  { key: 'presencas', status: '' },
] as const;
const quick: [ResourceKey, string, LucideIcon, string, boolean?][] = [
  ['avisos', 'Novo aviso', Megaphone, 'purple', true],
  ['eventos', 'Novo evento', CalendarDays, 'amber', true],
  ['oracoes', 'Nova oração', HandHeart, 'green', true],
  ['novenas', 'Nova novena', NotebookTabs, 'purple', true],
  ['pocket', 'Novo Pocket', Archive, 'blue', true],
  ['perguntas', 'Responder pergunta', MessageCircleQuestion, 'blue'],
  ['sugestoes', 'Analisar sugestão', Lightbulb, 'amber'],
  ['galeria', 'Nova galeria', ImagePlus, 'pink', true],
  ['notificacoes', 'Enviar notificação', Bell, 'purple', true],
];

function Banner() {
  return <section className="hero">
    <svg className="hero-art" viewBox="0 0 1060 300" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="hill-back" x2="1" y1="1" y2="0"><stop stopColor="#d99fc4" /><stop offset="1" stopColor="#f2b68e" /></linearGradient>
        <linearGradient id="hill-front" x2="1" y1="1" y2="0"><stop stopColor="#94708b" /><stop offset="1" stopColor="#583c5d" /></linearGradient>
        <radialGradient id="sun"><stop stopColor="#fff8e0" /><stop offset="1" stopColor="#fff0d6" stopOpacity="0" /></radialGradient>
      </defs>
      <circle cx="872" cy="125" r="170" fill="url(#sun)" />
      <circle cx="872" cy="149" r="58" fill="#fff5dd" opacity=".7" />
      <path d="M0 290 Q199 235 320 254 T530 267 Q650 266 753 218 Q860 161 1060 205 V300H0Z" fill="url(#hill-back)" opacity=".65" />
      <path d="M340 300 Q534 251 674 262 Q773 269 868 203 Q946 153 1060 174 V300Z" fill="#b38aa6" opacity=".66" />
      <path d="M527 300 Q679 274 750 275 Q829 276 904 217 Q967 181 1060 197 V300Z" fill="url(#hill-front)" opacity=".93" />
      <path d="M958 99h10v113h-10z M933 122h61v10h-61z" fill="#5f4257" />
      <path d="M640 300Q840 204 1060 262M761 300Q880 245 1060 232M906 300Q979 242 1060 224" fill="none" stroke="#fff0df" strokeWidth="1" opacity=".67" />
    </svg>
    <div className="hero-content">
      <span className="eyebrow"><Sparkles size={15} /> ADMINISTRAÇÃO HOPE</span>
      <h2>Bem-vindo ao<br />Painel Administrativo</h2>
      <p>Gerencie conteúdos, organize eventos e acompanhe as atividades da nossa comunidade.</p>
    </div>
    <div className="hero-logo"><img src="/hope-admin-192.png" alt="" /></div>
  </section>;
}

export function Dashboard({ profile }: { profile: RecordItem }) {
  const [results, setResults] = useState<Partial<Record<typeof feeds[number]['key'], Feed>>>({});
  useEffect(() => {
    const controller = new AbortController();
    for (const { key, status } of feeds) {
      if (!canAccess(profile, key)) continue;
      const run = async () => {
        const items: RecordItem[] = [];
        let cursor: string | undefined;
        do {
          const page: Page = await list(key, controller.signal, { status, cursor, limit: 50 });
          items.push(...page.items);
          cursor = page.nextCursor || undefined;
        } while (cursor && !controller.signal.aborted);
        if (!controller.signal.aborted) setResults((current) => ({ ...current, [key]: { items } }));
      };
      void run().catch(() => { if (!controller.signal.aborted) setResults((current) => ({ ...current, [key]: { items: [], error: true } })); });
    }
    return () => controller.abort();
  }, [profile]);
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date());
  const events = results.eventos?.items.filter((event) => String(event.data ?? '') >= today).sort((a, b) => String(a.data).localeCompare(String(b.data))) ?? [];
  const notices = results.avisos?.items.slice().sort((a, b) => String(b.criadoEm ?? '').localeCompare(String(a.criadoEm ?? ''))).slice(0, 3) ?? [];
  const presenceCounts = results.presencas?.items ?? [];
  const confirmations = presenceCounts.reduce((total, row) => total + (Number(row.quantidadeConfirmados) || 0), 0);
  const metric: [typeof feeds[number]['key'], string, LucideIcon, string, number][] = [
    ['eventos', 'Próximos eventos', CalendarDays, 'purple', events.length],
    ['presencas', 'Confirmações (total)', Users, 'green', confirmations],
    ['perguntas', 'Perguntas pendentes', MessageCircleQuestion, 'pink', results.perguntas?.items.length ?? 0],
    ['sugestoes', 'Sugestões não lidas', Lightbulb, 'amber', results.sugestoes?.items.length ?? 0],
  ];
  const available = metric.filter(([key]) => canAccess(profile, key));
  const showEvents = canAccess(profile, 'eventos');
  const showNotices = canAccess(profile, 'avisos');
  const shortcuts = quick.filter(([key]) => canAccess(profile, key));
  return <div className="dashboard">
    <Heading title="Visão geral" description="Acompanhe as atividades da comunidade Hope." />
    {(showNotices || showEvents || canAccess(profile, 'presencas')) && <nav className="mobile-quick" aria-label="Ações principais">
      {showNotices && <Link className="button primary" to="/avisos?novo=1"><Megaphone size={16} /> Novo aviso</Link>}
      {showEvents && <Link className="button" to="/eventos?novo=1"><CalendarDays size={16} /> Novo evento</Link>}
      {canAccess(profile, 'presencas') && <Link className="button" to="/presencas"><Users size={16} /> Hopiou</Link>}
    </nav>}
    <Banner />
    {!!available.length && <section className="metric-grid" aria-label="Indicadores do painel">{available.map(([key, label, Icon, color, count]) =>
      <Link className="panel metric" key={key} to={`/${key}`}><span className={`metric-icon ${color}`}><Icon size={23} /></span><span><small>{label}</small><strong aria-label={results[key]?.error ? 'Indisponível' : results[key] ? undefined : 'Carregando'} title={results[key]?.error ? 'Indisponível' : undefined}>{results[key]?.error ? '—' : results[key] ? count.toLocaleString('pt-BR') : '…'}</strong></span></Link>,
    )}</section>}
    {(showEvents || showNotices) && <div className={`dashboard-grid ${showEvents && showNotices ? '' : 'one-column'}`}>
      {showEvents && <section className="panel dash-panel">
        <div className="dash-header"><h2>Próximos eventos</h2><Link to="/eventos" className="text-button">Ver agenda <ArrowRight size={15} /></Link></div>
        {events.slice(0, 3).map((row, index) => {
          const date = new Date(`${row.data}T12:00:00`);
          const dateOk = !Number.isNaN(date.valueOf());
          return <div className="dash-row" key={idOf(row) || index}><span className="calendar-chip"><small>{dateOk ? new Intl.DateTimeFormat('pt-BR', { month: 'short' }).format(date).replace('.', '') : 'DATA'}</small><strong>{dateOk ? date.getDate() : '—'}</strong></span><div className="dash-row-main"><strong>{rowTitle(row)}</strong><div className="row-detail">{row.horario != null && <span><Clock3 size={13} />{text(row.horario)}</span>}{row.local != null && <span><MapPin size={13} />{text(row.local)}</span>}</div></div>{row.quantidadeConfirmados != null && <span className="badge green">{text(row.quantidadeConfirmados)} confirmados</span>}</div>;
        })}
        {!events.length && <p className="dash-empty">{results.eventos?.error ? 'Não foi possível carregar os eventos.' : results.eventos ? 'Nenhum evento futuro publicado.' : 'Carregando eventos…'}</p>}
      </section>}
      {showNotices && <section className="panel dash-panel">
        <div className="dash-header"><h2>Avisos recentes</h2><Link to="/avisos" className="text-button">Ver todos <ArrowRight size={15} /></Link></div>
        {notices.map((row, index) => <div className="dash-row" key={idOf(row) || index}><span className={`list-icon dash-icon ${['purple', 'green', 'amber'][index]}`}><Megaphone size={19} /></span><div className="dash-row-main"><strong>{rowTitle(row)}</strong><div className="row-detail"><span><Clock3 size={13} />{dateLabel(row.criadoEm ?? row.publicadoEm, true)}</span></div></div>{row.status != null && <Badge value={row.status} />}</div>)}
        {!notices.length && <p className="dash-empty">{results.avisos?.error ? 'Não foi possível carregar os avisos.' : results.avisos ? 'Nenhum aviso cadastrado.' : 'Carregando avisos…'}</p>}
      </section>}
    </div>}
    {!!shortcuts.length && <section className="panel dash-panel"><div className="dash-header"><h2>Acesso rápido</h2></div><div className="quick-grid">{shortcuts.map(([key, label, Icon, color, create]) => <Link to={`/${key}${create ? '?novo=1' : ''}`} key={key}><span className={`list-icon ${color}`}><Icon size={18} /></span><strong>{label}</strong></Link>)}</div></section>}
  </div>;
}
