// Não carrega expo-notifications no navegador: os lembretes são nativos.
export function setupNotifications() {}

export async function notificationPermission() {
  return false;
}

export async function scheduleReminder(_title: string, _body: string, _date: Date): Promise<string> {
  throw new Error('Lembretes locais não estão disponíveis no navegador. Use o app para Android ou iOS.');
}

export async function cancelReminder(_id: string): Promise<void> {
  throw new Error('Não é possível cancelar um lembrete nativo pelo navegador.');
}

export function listenForPush(_open: (target: unknown) => void): (() => void) | undefined {
  return undefined;
}
