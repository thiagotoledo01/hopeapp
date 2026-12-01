import { prepareWebPush, pushSupported, registerHopeWorker, setWebPush, webCancel, webSchedule } from './web-push-client';

export function setupNotifications() {
  void registerHopeWorker().catch(() => {});
}
export const prepareRemoteNotifications = prepareWebPush;
export const setRemoteNotifications = setWebPush;

export async function notificationPermission() {
  return pushSupported() && Notification.permission === 'granted';
}

export async function scheduleReminder(title: string, body: string, date: Date): Promise<string> {
  return webSchedule(title, body, date);
}

export async function cancelReminder(id: string): Promise<void> {
  return webCancel(id);
}

export function listenForPush(_open: (target: unknown) => void): (() => void) | undefined {
  return undefined;
}
