export function eventReminderTime(start: string, now = Date.now()) {
  const time = Date.parse(start);
  if (!Number.isFinite(time)) return { state: 'sem-horario' } as const;
  const when = new Date(time - 60 * 60 * 1000);
  return { state: when.valueOf() > now ? 'disponivel' : 'encerrado', when } as const;
}
