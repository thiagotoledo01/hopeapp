import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, Bell, ChevronDown, CircleHelp, Eye, EyeOff, LogOut, Menu, Moon, Search, Sparkles, Sun, X } from 'lucide-react';
import { Link, NavLink, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import { api, configError, errorMessage, authAvailable, finishReset, loginAdmin, logoutAdmin, observeAuth, requestReset, supabaseMode, type RecordItem, type User } from './api';
import { attendance, canAccess, config, navGroups, navLink, overview, resources, type ResourceKey } from './resources';
import { Attendance, ResourcePage } from './Management';
import { Dashboard } from './Dashboard';
import { InstallAdmin, useAdminInstall } from './InstallAdmin';
import { incomingPresence } from './presence-entry';
import { PresenceReview } from './PresenceReview';

function Logo({ compact = false }: { compact?: boolean }) {
  return <div className={`brand ${compact ? 'brand-compact' : ''}`}>
    <div className="brand-mark"><img src="/hope-admin-192.png" alt="" /></div>
    <div><strong>Hope Admin</strong><small>Painel Administrativo</small></div>
  </div>;
}

function useTheme() {
  const [theme, setTheme] = useState(() => localStorage.getItem('hope-admin-theme') ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  useEffect(() => { document.documentElement.dataset.theme = theme; localStorage.setItem('hope-admin-theme', theme); }, [theme]);
  return { theme, toggle: () => setTheme((value) => value === 'dark' ? 'light' : 'dark') };
}
type Theme = ReturnType<typeof useTheme>;
function ThemeButton({ theme, toggle }: Theme) {
  return <button className="icon-button" type="button" onClick={toggle} aria-label={theme === 'dark' ? 'Ativar tema claro' : 'Ativar tema escuro'} title={theme === 'dark' ? 'Tema claro' : 'Tema escuro'}>{theme === 'dark' ? <Sun size={19} /> : <Moon size={19} />}</button>;
}

function Login({ theme, install }: { theme: Theme; install: ReturnType<typeof useAdminInstall> }) {
  const [reset, setReset] = useState(false);
  const [visible, setVisible] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ message: string; success?: boolean }>();
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!authAvailable()) return;
    setBusy(true); setFeedback(undefined);
    try {
      if (reset) {
        await requestReset(email.trim());
        setFeedback({ success: true, message: 'Se houver uma conta com esse e-mail, você receberá instruções para redefinir a senha.' });
      } else { await loginAdmin(email.trim(), password); }
    } catch (error) { setFeedback({ message: errorMessage(error) }); }
    finally { setBusy(false); }
  }
  function toggleReset() { setReset(!reset); setFeedback(undefined); setPassword(''); }
  return <main className="login">
    <aside className="login-aside">
      <Logo />
      <div className="login-motto"><span className="eyebrow"><Sparkles size={15} /> COMUNIDADE HOPE</span><h1>Onde há fé,<br />há <em>Hope.</em></h1><p>Um espaço para cuidar da nossa comunidade, fortalecer vínculos e transformar a esperança em ação.</p></div>
      <small>HOPE APP · PAINEL ADMINISTRATIVO</small>
    </aside>
    <section className="login-main">
      <div className="login-theme"><ThemeButton {...theme} /></div>
      <div className="login-card">
        <div className="mobile-brand"><Logo /></div>
        {incomingPresence && <p className="notice">Hopiou · Para revisar o pedido, confira se o endereço é exatamente <strong>hope-painel.onrender.com</strong>. Em caso de dúvida, feche esta página e abra o painel pelos seus favoritos.</p>}
        <span className="eyebrow violet">{reset ? 'RECUPERAÇÃO DE ACESSO' : 'ACESSO RESTRITO'}</span>
        <h2>{reset ? 'Redefinir senha' : 'Boas-vindas ao Hope!'}</h2>
        <p>{reset ? 'Informe o e-mail associado à sua conta.' : 'Entre com sua conta para acessar o painel administrativo.'}</p>
        <form onSubmit={submit}>
          <label>E-mail<input autoComplete="email" type="email" placeholder="voce@exemplo.com" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
          {!reset && <label>Senha<span className="password-field"><input type={visible ? 'text' : 'password'} autoComplete="current-password" required value={password} placeholder="Sua senha" onChange={(e) => setPassword(e.target.value)} /><button type="button" className="icon-button" onClick={() => setVisible(!visible)} aria-label={visible ? 'Ocultar senha' : 'Mostrar senha'}>{visible ? <EyeOff size={18} /> : <Eye size={18} />}</button></span></label>}
          {configError && <p className="notice danger" role="alert">{configError}</p>}
          {feedback && <p className={`notice ${feedback.success ? 'success' : 'danger'}`} role={feedback.success ? 'status' : 'alert'}>{feedback.message}</p>}
          <button className="button primary" disabled={busy || !authAvailable()}>{busy ? 'Aguarde…' : reset ? 'Enviar link de recuperação' : 'Entrar no painel'} <ArrowRight size={17} /></button>
          <button type="button" className="text-button login-link" onClick={toggleReset}>{reset && <ArrowLeft size={15} />}{reset ? 'Voltar para o login' : 'Esqueci minha senha'}</button>
        </form>
        <InstallAdmin {...install} />
      </div>
    </section>
  </main>;
}

function Shell({ theme, user, profile, install, children }: { theme: Theme; user: User; profile: RecordItem; install: ReturnType<typeof useAdminInstall>; children: ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [account, setAccount] = useState(false);
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [logoutError, setLogoutError] = useState('');
  const section = location.pathname.split('/')[1];
  const active = section === 'presencas' ? attendance : Object.hasOwn(resources, section) ? config(section as ResourceKey) : overview;
  const entries = navGroups.flatMap((group) => group.items).filter((key) => canAccess(profile, key)).map((key) => ({ key, ...(key === 'inicio' ? overview : key === 'presencas' ? attendance : config(key)) }));
  const normalize = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
  const matches = query.trim() ? entries.filter((entry) => normalize(`${entry.title} ${entry.key}`).includes(normalize(query.trim()))) : [];
  const name = String(profile.nome ?? profile.name ?? user.displayName ?? user.email?.split('@')[0] ?? 'Administrador');
  const role = String(profile.role ?? profile.nivel ?? '');
  return <div className="shell">
    {open && <button type="button" className="mobile-overlay" aria-label="Fechar menu" onClick={() => setOpen(false)} />}
    <aside id="painel-menu" className={`sidebar ${open ? 'is-open' : ''}`}>
      <Link to="/" className="brand-link" onClick={() => setOpen(false)}><Logo compact /></Link>
      <div className="sidebar-nav">
        {navGroups.filter((group) => group.items.some((key) => canAccess(profile, key))).map((group) => <nav key={group.label} aria-label={group.label}>
          <div className="nav-label">{group.label}</div>
          {group.items.filter((key) => canAccess(profile, key)).map((key) => {
            const entry = entries.find((item) => item.key === key)!;
            return <NavLink key={key} to={navLink(key)} end={key === 'inicio'} onClick={() => setOpen(false)}><entry.icon size={17} /> <span>{entry.title}</span></NavLink>;
          })}
        </nav>)}
        <InstallAdmin {...install} />
      </div>
      <div className="account">
        {account && <div className="account-menu">{logoutError && <p role="alert">{logoutError}</p>}<button type="button" onClick={() => { setLogoutError(''); void logoutAdmin().catch((error) => setLogoutError(errorMessage(error))); }}><LogOut size={16} /> Sair da conta</button></div>}
        <button className="account-button" type="button" onClick={() => setAccount(!account)} aria-expanded={account}>
          <span className="avatar">{name.charAt(0).toUpperCase()}</span>
          <span className="account-name"><strong>{name}</strong><small>{role === 'superadministrador' ? 'Superadministrador' : 'Administração'}</small></span><ChevronDown size={14} />
        </button>
      </div>
    </aside>
    <div className="workspace">
      <header className="topbar">
        <button className="icon-button menu-button" aria-label="Abrir menu" aria-expanded={open} aria-controls="painel-menu" onClick={() => setOpen(true)}><Menu size={22} /></button>
        <div className="breadcrumb">Painel <span>/</span> <strong>{active.title}</strong></div>
        <div className="top-actions">
          <form className="global-search" role="search" onSubmit={(event) => { event.preventDefault(); if (matches[0]) { navigate(navLink(matches[0].key)); setSearching(false); setQuery(''); } }}>
            <Search size={17} /><input aria-label="Buscar seção no painel" placeholder="Buscar no painel..." value={query} onFocus={() => setSearching(true)} onBlur={(event) => { if (!event.currentTarget.form?.contains(event.relatedTarget)) setSearching(false); }} onChange={(event) => { setQuery(event.target.value); setSearching(true); }} onKeyDown={(event) => { if (event.key === 'Escape') setSearching(false); }} />
            {query && <button className="text-button" type="button" aria-label="Limpar busca" onClick={() => setQuery('')}><X size={15} /></button>}
            {searching && query.trim() && <div className="search-results">{matches.length ? matches.map((entry) => <Link onClick={() => { setSearching(false); setQuery(''); }} key={entry.key} to={navLink(entry.key)}><entry.icon size={16} />{entry.title}</Link>) : <span>Nenhuma seção encontrada.</span>}</div>}
          </form>
          <ThemeButton {...theme} />{canAccess(profile, 'notificacoes') && <Link to="/notificacoes" className="icon-button" aria-label="Notificações" title="Notificações"><Bell size={19} /></Link>}
        </div>
      </header>
      <main className="content">{children}</main>
    </div>
  </div>;
}

function Forbidden() {
  return <div className="empty"><CircleHelp /><h2>Acesso restrito</h2><p>Sua conta não tem permissão para acessar esta seção.</p><Link to="/" className="text-button">Voltar para o painel</Link></div>;
}

function ManagedRoute({ profile }: { profile: RecordItem }) {
  const { resource } = useParams();
  if (!resource || !Object.hasOwn(resources, resource)) return <div className="empty"><CircleHelp /><h2>Página não encontrada</h2><Link to="/" className="text-button">Voltar para o painel</Link></div>;
  if (!canAccess(profile, resource as ResourceKey)) return <Forbidden />;
  return <ResourcePage key={resource} resource={resource as ResourceKey} profile={profile} />;
}

export function App() {
  const theme = useTheme();
  const install = useAdminInstall();
  const [user, setUser] = useState<User | null | undefined>(authAvailable() ? undefined : null);
  const [recovery,setRecovery]=useState(false);
  const [verified, setVerified] = useState<{ uid: string; profile?: RecordItem; error?: string }>();
  const [retry, setRetry] = useState(0);
  useEffect(() => observeAuth(setUser,()=>setRecovery(true)), []);
  useEffect(() => {
    if (!user || recovery) { setVerified(undefined); return; }
    const controller = new AbortController();
    api<RecordItem>('/auth', { signal: controller.signal }).then((value) => {
      if (!controller.signal.aborted) setVerified({ uid: user.uid, profile: value });
    }).catch((error) => { if (!controller.signal.aborted) setVerified({ uid: user.uid, error: errorMessage(error) }); });
    return () => controller.abort();
  }, [user, retry, recovery]);
  if(supabaseMode&&(recovery||location.pathname==='/recuperar')) return <ResetPassword user={user} recovery={recovery} />;
  if (incomingPresence === null) return <main className="center-screen"><Logo /><h1>Link de presença inválido</h1><p>Não foi possível reconhecer o pedido. Nenhuma presença foi registrada.</p></main>;
  if (user === null) return <Login theme={theme} install={install} />;
  if (!user || verified?.uid !== user.uid) return <div className="center-screen" role="status"><span className="spinner" /> Validando acesso ao painel…</div>;
  if (verified.error || !verified.profile) return <main className="center-screen"><Logo /><h1>Não foi possível acessar o painel</h1><p className="notice danger" role="alert">{verified.error ?? 'A API não retornou os dados de acesso.'}</p><div className="button-row"><button className="button" onClick={() => void logoutAdmin().catch(()=>{})}>Sair</button><button className="button primary" onClick={() => { setVerified(undefined); setRetry((value) => value + 1); }}>Tentar novamente</button></div></main>;
  const profile = verified.profile;
  if (incomingPresence) return canAccess(profile, 'presencas')
    ? <PresenceReview key={user.uid} request={incomingPresence} />
    : <main className="center-screen"><p>Sua conta não tem permissão para confirmar presenças.</p><a className="button" href="/">Voltar ao painel</a></main>;
  return <Shell theme={theme} user={user} profile={profile} install={install}><Routes><Route path="/" element={<Dashboard profile={profile} />} /><Route path="/presencas" element={canAccess(profile, 'presencas') ? <Attendance profile={profile} /> : <Forbidden />} /><Route path="/:resource" element={<ManagedRoute profile={profile} />} /><Route path="*" element={<ManagedRoute profile={profile} />} /></Routes></Shell>;
}

function ResetPassword({user,recovery}:{user:User|null|undefined;recovery:boolean}){
  const [password,setPassword]=useState('');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  return <main className="center-screen"><Logo/><h1>Defina a nova senha</h1>
    {user===undefined ? <p role="status">Validando o link…</p> : !user||!recovery ? <p>O link não está mais disponível. Solicite a recuperação novamente.</p> :
      <form className="form-grid" onSubmit={event=>{
        event.preventDefault();setBusy(true);setError('');
        void finishReset(password).then(()=>location.replace('/')).catch(cause=>setError(errorMessage(cause))).finally(()=>setBusy(false));
      }}><label>Nova senha<input type="password" autoComplete="new-password" minLength={12} required value={password} onChange={event=>setPassword(event.target.value)}/></label>
      <button type="submit" className="button primary" disabled={busy}>Salvar nova senha</button></form>}
    {error&&<p className="notice danger" role="alert">{error}</p>}<a href="/">Voltar ao login</a></main>;
}
