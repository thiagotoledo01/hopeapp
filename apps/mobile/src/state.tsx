import AsyncStorage from '@react-native-async-storage/async-storage';
import { brand, tokens } from '@hope/shared';
import * as SecureStore from 'expo-secure-store';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';
import { api } from './api';
import { nativeAuth } from './native';
import { supabaseLogout, supabaseMode, supabasePassword, supabaseRecover, supabaseRefresh } from './supabase-auth';

function palette(isDark: boolean) {
  const t = isDark ? tokens.dark : tokens.light;
  return {
    purple: brand.purple, sky: brand.cyan, lime: brand.lime, gold: brand.amber, green: t.success, red: t.danger, dark: isDark,
    // Fundo creme quente (claro) e roxo-noite profundo (escuro): mais marca, menos "app genérico".
    bg: isDark ? '#0E0917' : '#FBF8F2', surface: isDark ? '#1A1326' : t.surface, line: isDark ? '#2F2542' : '#E9E2EE',
    text: isDark ? t.text : '#1E1330', muted: isDark ? t.muted : '#5B5368', accent: isDark ? t.primary : '#5B21B6', onAccent: t.onPrimary,
    soft: isDark ? t.soft : '#F3ECFB',
    // Superfícies de destaque e sombra tingida de roxo.
    deep: isDark ? '#241A36' : '#2A1250', onDeep: '#FFFFFF', onDeepMuted: '#D9CCEE', shadow: isDark ? '#000000' : '#2A1250',
  };
}
const light = palette(false), dark = palette(true);
export type Theme = ReturnType<typeof palette>;
type Mode = 'light' | 'dark';
type Progress = { day: number; reminder?: string };
type Prefs = { mode: Mode; notifications: boolean; pushIntroSeen: boolean; releaseSeen: string; novenas: Record<string, Progress>; read: string[]; saved: string[]; eventReminders: Record<string, string>; indulgenceReminders: Record<string, string> };
const defaults: Prefs = { mode: 'light', notifications: false, pushIntroSeen: false, releaseSeen: '', novenas: {}, read: [], saved: [], eventReminders: {}, indulgenceReminders: {} };
const PrefsContext = createContext<{ theme: Theme; prefs: Prefs; prefsReady: boolean; update: (fn: (p: Prefs) => Prefs) => void } | null>(null);
const prefsKey = 'hope.member.settings.v1';
export function Preferences({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState(defaults);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => { AsyncStorage.getItem(prefsKey).then((s) => {
    if (!s) return;
    const { mode, notifications = false, pushIntroSeen = false, releaseSeen = '', novenas = {}, read = [], saved = [], eventReminders = {}, indulgenceReminders = {} } = JSON.parse(s) as Partial<Prefs>;
    setPrefs({ mode:mode==='dark'?'dark':'light', notifications, pushIntroSeen, releaseSeen, novenas, read, saved, eventReminders, indulgenceReminders });
  }).catch(() => {}).finally(() => setLoaded(true)); }, []);
  useEffect(() => { if (loaded) AsyncStorage.setItem(prefsKey, JSON.stringify(prefs)).catch(() => {}); }, [loaded, prefs]);
  const theme = prefs.mode === 'dark' ? dark : light;
  return <PrefsContext.Provider value={{ theme, prefs, prefsReady: loaded, update: setPrefs }}>{children}</PrefsContext.Provider>;
}
export function usePrefs() { return useContext(PrefsContext)!; }

type Refresh = { refreshToken: string };
const authKey = supabaseMode ? 'hope.admin.supabase.v1' : 'hope.admin.firebase.v1';
const activeNativeAuth=()=>supabaseMode?undefined:nativeAuth();
const emulatorUrl = __DEV__ ? process.env.EXPO_PUBLIC_FIREBASE_AUTH_EMULATOR_URL?.replace(/\/+$/, '') : undefined;
const apiKey = process.env.EXPO_PUBLIC_FIREBASE_API_KEY || (emulatorUrl ? 'demo-hope-app' : '');
type Admin = { uid: string; nome: string; role: string; permissoes: string[] };
type AdminContextValue = { admin: Admin | null; loading: boolean; token: () => Promise<string>; login: (email: string, password: string) => Promise<void>; logout: () => Promise<void>; recover: (email: string) => Promise<void> };
const AdminContext = createContext<AdminContextValue | null>(null);

async function firebase<T>(endpoint: string, body: unknown, refresh = false): Promise<T> {
  if (!apiKey) throw new Error('A autenticação administrativa requer a configuração do Firebase.');
  const host = refresh ? 'securetoken.googleapis.com/v1' : 'identitytoolkit.googleapis.com/v1';
  const response = await fetch(`${emulatorUrl ? `${emulatorUrl}/` : 'https://'}${host}/${endpoint}?key=${encodeURIComponent(apiKey)}`, {
    method: 'POST', headers: { 'Content-Type': refresh ? 'application/x-www-form-urlencoded' : 'application/json' },
    body: refresh ? String(body) : JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) throw new Error('Não foi possível autenticar. Confira os dados e tente novamente.');
  return data;
}

export function AdminSession({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [admin, setAdmin] = useState<Admin | null>(null);
  const [session, setSession] = useState<{ id: string; ends: number; refresh: string }>();
  const token = async () => {
    const native = activeNativeAuth();
    if (native?.auth.currentUser) return native.sdk.getIdToken(native.auth.currentUser);
    if (session && session.ends > Date.now() + 60000) return session.id;
    let refresh = session?.refresh;
    if (!refresh && Platform.OS !== 'web') refresh = (await SecureStore.getItemAsync(authKey)) ?? undefined;
    if (!refresh) throw new Error('Sessão encerrada. Entre novamente.');
    const data = supabaseMode ? await supabaseRefresh(refresh).then(value=>({...value,id_token:value.access_token})) : await firebase<{ id_token: string; expires_in: string; refresh_token: string }>('token', new URLSearchParams({ grant_type: 'refresh_token', refresh_token: refresh }).toString(), true);
    setSession({ id: data.id_token, ends: Date.now() + Number(data.expires_in) * 1000, refresh: data.refresh_token });
    if (Platform.OS !== 'web') await SecureStore.setItemAsync(authKey, data.refresh_token);
    return data.id_token;
  };
  async function validate(id: string) {
    const user = await api<Admin>('/auth', { token: id });
    if (!user?.uid) throw new Error('Acesso administrativo indisponível.');
    setAdmin(user);
  }
  useEffect(() => {
    let active = true;
    const native = activeNativeAuth();
    const restore = async () => {
      try { const id = await token(); if (active) await validate(id); } catch { /* Members do not sign in. */ }
      finally { if (active) setLoading(false); }
    };
    let unsubscribe: (() => void) | undefined;
    if (native) {
      unsubscribe = native.sdk.onAuthStateChanged(native.auth, (user) => {
        unsubscribe?.();
        if (user) void native.sdk.getIdToken(user).then((id) => { if (active) return validate(id); }).catch(() => {}).finally(() => active && setLoading(false));
        else void restore();
      });
    } else void restore();
    return () => { active = false; unsubscribe?.(); };
  }, []);
  const logout = async () => {
    const access=supabaseMode?session?.id:undefined;
    setAdmin(null);
    setSession(undefined);
    const native = activeNativeAuth();
    if (native?.auth.currentUser) await native.sdk.signOut(native.auth);
    if (Platform.OS !== 'web') await SecureStore.deleteItemAsync(authKey);
    if(access) await supabaseLogout(access);
  };
  const login = async (email: string, password: string) => {
    const native = activeNativeAuth();
    if (native) {
      const { user } = await native.sdk.signInWithEmailAndPassword(native.auth, email, password);
      try { await validate(await native.sdk.getIdToken(user)); } catch (error) { await logout(); throw error; }
    } else {
      const result = supabaseMode ? await supabasePassword(email,password).then(value=>({idToken:value.access_token,refreshToken:value.refresh_token,expiresIn:value.expires_in})) :
        await firebase<Refresh & { idToken: string; expiresIn: string }>('accounts:signInWithPassword', { email, password, returnSecureToken: true });
      await validate(result.idToken);
      setSession({ id: result.idToken, refresh: result.refreshToken, ends: Date.now() + Number(result.expiresIn) * 1000 });
      if (Platform.OS !== 'web') await SecureStore.setItemAsync(authKey, result.refreshToken);
    }
  };
  const recover = async (email: string) => {
    if(supabaseMode){await supabaseRecover(email);return;}
    const native = activeNativeAuth();
    if (native) await native.sdk.sendPasswordResetEmail(native.auth, email);
    else await firebase('accounts:sendOobCode', { requestType: 'PASSWORD_RESET', email });
  };
  return <AdminContext.Provider value={{ admin, loading, token, login, logout, recover }}>{children}</AdminContext.Provider>;
}
export function useAdmin() { return useContext(AdminContext)!; }
