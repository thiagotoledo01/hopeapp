import { initializeApp } from 'firebase/app';
import { initializeAppCheck, ReCaptchaEnterpriseProvider, getToken, type AppCheck } from 'firebase/app-check';
import { connectAuthEmulator, getAuth, onAuthStateChanged, sendPasswordResetEmail, signInWithEmailAndPassword, signOut, type Auth } from 'firebase/auth';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const env = import.meta.env;
const config = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
};
const siteKey = env.VITE_RECAPTCHA_ENTERPRISE_SITE_KEY || env.VITE_FIREBASE_APPCHECK_SITE_KEY;
const base = String(env.VITE_API_URL || env.VITE_API_BASE_URL || '/api/v1').replace(/\/+$/, '');
const authEmulatorUrl = env.DEV ? String(env.VITE_AUTH_EMULATOR_URL || '') : '';
let firebaseAuth: Auth | undefined;
let supabaseAuth: SupabaseClient | undefined;
export const supabaseMode = env.VITE_BACKEND_PROVIDER !== 'firebase';
let appCheck: AppCheck | undefined;
let localEmulator = false;
export let configError = '';

function isLoopbackHttp(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) && !url.username && !url.password;
  } catch { return false; }
}

try {
  if (supabaseMode) {
    const url = String(env.VITE_SUPABASE_URL ?? '');
    const key = String(env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '');
    if ((!url.startsWith('https://') && !(env.DEV && isLoopbackHttp(url))) || !key.startsWith('sb_publishable_')) {
      throw new Error('Configure a URL do Supabase e somente a Publishable key do projeto.');
    }
    supabaseAuth = createClient(url, key, { auth: { flowType: 'implicit', detectSessionInUrl: true } });
  } else {
  if (authEmulatorUrl) {
    if (!String(config.projectId).startsWith('demo-') || !isLoopbackHttp(authEmulatorUrl) || !isLoopbackHttp(base) || !new URL(base).pathname.startsWith(`/${config.projectId}/`)) {
      throw new Error('Use o Auth Emulator somente com um projeto demo e uma API local.');
    }
    localEmulator = true;
  }
  if (!config.apiKey || !config.projectId || !config.appId || !config.authDomain || (!localEmulator && !siteKey)) {
    throw new Error('Configure o Firebase e a chave do reCAPTCHA Enterprise para acessar o painel.');
  }
  const app = initializeApp(config);
  if (!localEmulator) {
    if (env.DEV && env.VITE_FIREBASE_APPCHECK_DEBUG_TOKEN) {
      Object.assign(globalThis, { FIREBASE_APPCHECK_DEBUG_TOKEN: env.VITE_FIREBASE_APPCHECK_DEBUG_TOKEN });
    }
    appCheck = initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider(siteKey),
      isTokenAutoRefreshEnabled: true,
    });
  }
  const auth = getAuth(app);
  if (localEmulator) connectAuthEmulator(auth, authEmulatorUrl);
  firebaseAuth = auth;
  }
} catch (error) {
  configError = error instanceof Error ? error.message : 'Não foi possível inicializar a autenticação.';
}

export type User = { uid:string; email?:string|null; displayName?:string|null };
export const authAvailable=()=>!!(supabaseAuth||firebaseAuth);
export function observeAuth(update:(user:User|null)=>void,recovery:()=>void){
  if(supabaseAuth){
    const {data:{subscription}}=supabaseAuth.auth.onAuthStateChange((event,session)=>{
      if(event==='PASSWORD_RECOVERY') recovery();
      update(session?.user ? {uid:session.user.id,email:session.user.email}:null);
    });
    return ()=>subscription.unsubscribe();
  }
  if(firebaseAuth) return onAuthStateChanged(firebaseAuth,update);
}
export async function loginAdmin(email:string,password:string){
  if(supabaseAuth){
    const {error}=await supabaseAuth.auth.signInWithPassword({email,password});
    if(error) throw new Error(error.status===429?'Muitas tentativas. Tente novamente mais tarde.':'Não foi possível entrar. Confira o e-mail e a senha.');
  }else if(firebaseAuth) await signInWithEmailAndPassword(firebaseAuth,email,password);
}
export async function requestReset(email:string){
  if(supabaseAuth){
    const {error}=await supabaseAuth.auth.resetPasswordForEmail(email,{redirectTo:new URL('/recuperar',location.origin).href});
    if(error?.status===429) throw new Error('Muitas tentativas. Tente novamente mais tarde.');
    if(error && error.code!=='user_not_found') throw new Error('Não foi possível encaminhar a solicitação no momento.');
  }else if(firebaseAuth){
    try {await sendPasswordResetEmail(firebaseAuth,email);}
    catch(error){if((error as {code?:string}).code!=='auth/user-not-found') throw error;}
  }
}
export async function finishReset(password:string){
  if(!supabaseAuth) throw new Error('Recuperação de senha indisponível.');
  const {error}=await supabaseAuth.auth.updateUser({password});
  if(error) throw new Error('Não foi possível redefinir a senha. Confira o link e a política de senha.');
  await logoutAdmin();
}
export async function logoutAdmin(){
  if(supabaseAuth){const {error}=await supabaseAuth.auth.signOut({scope:'local'});if(error) throw new Error('Não foi possível encerrar a sessão.');}
  else if(firebaseAuth) await signOut(firebaseAuth);
}

export type RecordItem = Record<string, unknown>;
export type Page<T = RecordItem> = { items: T[]; nextCursor?: string | null };
export class ApiError extends Error {
  constructor(message: string, public readonly code: string, public readonly status: number) { super(message); }
}

export function errorMessage(error: unknown): string {
  const code = typeof error === 'object' && error !== null && 'code' in error ? error.code : '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/user-not-found':
    case 'auth/wrong-password': return 'E-mail ou senha incorretos.';
    case 'auth/invalid-email': return 'Informe um endereço de e-mail válido.';
    case 'auth/too-many-requests': return 'Muitas tentativas. Aguarde um pouco e tente novamente.';
    case 'auth/network-request-failed': return 'Sem conexão com o Firebase. Verifique sua internet.';
    case 'appCheck/recaptcha-error': return 'Não foi possível validar o App Check. Verifique a configuração do reCAPTCHA.';
    default: return error instanceof Error ? error.message : 'Algo deu errado. Tente novamente.';
  }
}

export async function api<T>(path: string, options: { method?: string; body?: unknown; signal?: AbortSignal } = {}): Promise<T> {
  let idToken:string|undefined, appToken:{token:string}|null=null;
  if(supabaseAuth) idToken=(await supabaseAuth.auth.getSession()).data.session?.access_token;
  else if(firebaseAuth?.currentUser&&(localEmulator||appCheck)){
    [idToken,appToken]=await Promise.all([firebaseAuth.currentUser.getIdToken(), appCheck?getToken(appCheck):null]);
  }
  if(!idToken) throw new Error('Entre novamente para continuar.');
  const response = await fetch(`${base}${path}`, {
    cache: 'no-store',
    redirect: 'error',
    credentials: 'omit',
    signal: options.signal,
    method: options.method ?? 'GET',
    headers: {
      Authorization: `Bearer ${idToken}`,
      ...(appToken ? { 'X-Firebase-AppCheck': appToken.token } : {}),
      Accept: 'application/json',
      ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const envelope = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok || envelope?.error) {
    throw new ApiError(envelope?.error?.message ?? `Não foi possível concluir a solicitação (${response.status}).`,
      envelope?.error?.code ?? 'HTTP_ERROR', response.status);
  }
  if (response.status === 204) return undefined as T;
  if (!envelope || !Object.prototype.hasOwnProperty.call(envelope, 'data')) {
    throw new ApiError('A API retornou uma resposta inesperada.', 'INVALID_RESPONSE', response.status);
  }
  return envelope.data as T;
}

export async function list(resource: string, signal: AbortSignal, options: { cursor?: string; q?: string; status?: string; categoria?: string; atividade?: string; limit?: number } = {}): Promise<Page> {
  const path = resource === 'administradores' ? '/administradores' : `/admin/${resource}`;
  const params = new URLSearchParams();
  Object.entries(options).forEach(([key, value]) => { if (value !== undefined && value !== '') params.set(key, String(value)); });
  const data = await api<Page | RecordItem[]>(`${path}${params.size ? `?${params}` : ''}`, { signal });
  return Array.isArray(data) ? { items: data } : data;
}
