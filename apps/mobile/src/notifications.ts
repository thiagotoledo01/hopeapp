import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { observePush, setTopic } from './native';

export async function prepareRemoteNotifications() {}
export async function setRemoteNotifications(enabled: boolean) {
  if (enabled && !(await notificationPermission())) throw new Error('Permita notificações no dispositivo para receber avisos.');
  if (!(await setTopic(enabled))) throw new Error('Avisos remotos indisponíveis nesta versão. Os lembretes locais continuam disponíveis.');
}

export function setupNotifications() {
  if (Platform.OS === 'web') return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
}

export async function notificationPermission() {
  if (Platform.OS === 'web') return false;
  if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync('hope-lembretes', {
    name: 'Hope · Lembretes', importance: Notifications.AndroidImportance.DEFAULT,
  });
  let result = await Notifications.getPermissionsAsync();
  if (!result.granted && result.canAskAgain) result = await Notifications.requestPermissionsAsync();
  return result.granted;
}

export async function scheduleReminder(title: string, body: string, date: Date) {
  if (!(await notificationPermission())) throw new Error('Permita notificações no dispositivo para criar um lembrete.');
  if (date.valueOf() <= Date.now()) throw new Error('A data do lembrete já passou.');
  return Notifications.scheduleNotificationAsync({
    content: { title, body },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: 'hope-lembretes' },
  });
}

export function cancelReminder(id: string) {
  return Notifications.cancelScheduledNotificationAsync(id);
}

export function listenForPush(open: (target: unknown) => void) {
  if (Platform.OS === 'web') return;
  const removeNative = observePush((title, body, destino) => {
    void Notifications.scheduleNotificationAsync({ content: { title, body, data: { destino } }, trigger: null }).catch(() => {});
  }, open);
  const localResponse = Notifications.addNotificationResponseReceivedListener((response) => {
    open(response.notification.request.content.data?.destino);
  });
  return () => { removeNative?.(); localResponse.remove(); };
}
