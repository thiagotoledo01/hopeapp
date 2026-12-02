import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { prepareRemoteNotifications, setRemoteNotifications } from './notifications';
import { usePrefs } from './state';

const messageOf = (e: unknown, fallback: string) => e instanceof Error ? e.message : fallback;

export function useNotificationSettings() {
  const { update } = usePrefs();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [pushReady, setPushReady] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    void prepareRemoteNotifications().then(() => { if (active) setPushReady(true); }).catch((e: unknown) => {
      if (active) setMessage(messageOf(e, 'Avisos indisponíveis.'));
    });
    return () => { active = false; };
  }, [attempt]);

  async function notifications(enabled: boolean) {
    setBusy(true); setMessage('');
    try {
      await setRemoteNotifications(enabled);
      update((p) => ({ ...p, notifications: enabled, pushIntroSeen: p.pushIntroSeen || enabled, ...(!enabled && Platform.OS === 'web' ? {
        eventReminders: {}, indulgenceReminders: {}, novenas: Object.fromEntries(Object.entries(p.novenas).map(([key, value]) => [key, { day: value.day }])),
      } : {}) }));
    } catch (e) { setMessage(messageOf(e, 'Não foi possível alterar as notificações.')); }
    finally { setBusy(false); }
  }
  const retry = () => { setMessage(''); setAttempt((n) => n + 1); };
  return { busy, message, pushReady, notifications, retry };
}
