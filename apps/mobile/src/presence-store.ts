import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

export type DevicePresence = { referencia: string; expiraEm: string; url: string; status?: string };
const volatile = new Map<string, DevicePresence>();
const key = (code: string) => `hope.presenca.${code}`;

export async function readPresence(code: string): Promise<DevicePresence | undefined> {
  if (Platform.OS === 'web') return volatile.get(code);
  const value = await SecureStore.getItemAsync(key(code));
  if (!value) return undefined;
  const entry = JSON.parse(value) as DevicePresence;
  if (entry.referencia && Date.parse(entry.expiraEm) <= Date.now()) {
    await SecureStore.deleteItemAsync(key(code));
    return undefined;
  }
  return entry;
}
export async function writePresence(code: string, next: DevicePresence): Promise<void> {
  if (Platform.OS === 'web') { volatile.set(code, next); return; }
  await SecureStore.setItemAsync(key(code), JSON.stringify(next));
}
