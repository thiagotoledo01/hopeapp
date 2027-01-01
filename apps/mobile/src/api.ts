import { Platform } from 'react-native';
import { appCheckToken } from './native';
import {supabaseMode} from './supabase-auth';

export type Item = { id: string; [key: string]: unknown };
export type Page<T = Item> = { items: T[]; nextCursor?: string | null };
export function text(value: unknown): string {
  return typeof value === 'string' ? value : typeof value === 'number' ? String(value) : '';
}
export function field(item: Item, ...keys: string[]) {
  for (const key of keys) if (text(item[key])) return text(item[key]);
  return '';
}
export const titleOf = (item: Item) => field(item, 'titulo', 'nome', 'tema', 'pergunta', 'texto', 'referencia', 'email') || 'Sem título';
export const descriptionOf = (item: Item) => field(item, 'descricao', 'resumo', 'conteudo', 'mensagem', 'texto');
export const dateOf = (item: Item) => field(item, 'inicioEm', 'dataInicio', 'dataHora', 'data', 'publicadoEm', 'criadoEm');
export function displayDate(value: string, time = false) {
  if (!value) return '';
  const date = new Date(value.length === 10 ? `${value}T12:00:00` : value);
  return Number.isNaN(date.valueOf()) ? value : date.toLocaleDateString('pt-BR', time && value.length > 10
    ? { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }
    : { day: '2-digit', month: 'short', year: 'numeric' });
}

export class ApiError extends Error {
  constructor(message: string, readonly code: string, readonly status: number) { super(message); }
}

export async function api<T>(path: string, options: { method?: string; body?: unknown; token?: string; signal?: AbortSignal } = {}): Promise<T> {
  const host=Platform.OS === 'android' ? '10.0.2.2' : '127.0.0.1';
  const base = (process.env.EXPO_PUBLIC_API_URL || (__DEV__ ? `http://${host}${supabaseMode?':8080':':5001/demo-hope-app/southamerica-east1/hopeApi'}/api/v1` : '')).replace(/\/+$/, '');
  if (!base.endsWith('/api/v1')) throw new Error('Configure a URL da Hope API com o sufixo /api/v1.');
  if(!__DEV__&&!base.startsWith('https://')) throw new Error('A Hope API deve usar HTTPS no aplicativo distribuído.');
  const check = supabaseMode ? undefined : await appCheckToken();
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  if (check) headers['X-Firebase-AppCheck'] = check;
  const response = await fetch(`${base}${path}`, {
    ...(Platform.OS === 'web' ? { cache: 'no-store', redirect: 'error', credentials: 'omit' } as const : {}),
    method: options.method, headers, body: options.body === undefined ? undefined : JSON.stringify(options.body), signal: options.signal,
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok) throw new ApiError(payload?.error?.message || 'Não foi possível concluir esta operação.', payload?.error?.code || 'HTTP_ERROR', response.status);
  return payload?.data as T;
}

export function asPage(value: Page | Item[] | Item | null | undefined): Page {
  if (!value) return { items: [] };
  if (Array.isArray(value)) return { items: value };
  if ('items' in value && Array.isArray(value.items)) return value as Page;
  return { items: [value as Item] };
}
