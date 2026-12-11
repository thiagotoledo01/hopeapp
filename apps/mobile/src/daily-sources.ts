const brasiliaDate = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
});

export function readingDay(now = new Date()) {
  const parts = Object.fromEntries(brasiliaDate.formatToParts(now).map(({ type, value }) => [type, value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export type DailyReadingDay = {
  data: string;
  titulo: string;
  cor: string;
  origem?: 'equipe' | 'automatica';
  leituras: { tipo: string; rotulo: string; referencia: string; texto: string | null }[];
  reflexao?: string;
  fonte?: string;
};
