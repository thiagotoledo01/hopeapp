const penitentiary = 'https://www.vatican.va/roman_curia/tribunals/apost_penit/documents/';
const novemberSource = `${penitentiary}rc_trib_appen_pro_20201022_decreto-indulgenze_po.html`;
const doctrine = 'https://www.vatican.va/content/paul-vi/pt/apost_constitutions/documents/hf_p-vi_apc_01011967_indulgentiarum-doctrina.html';
export const indulgenceGuide = `${penitentiary}rc_trib_appen_pro_20000129_indulgence_po.html`;

// Computus gregoriano (Meeus/Jones/Butcher).
export function easterSunday(year: number) {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return new Date(year, Math.floor(n / 31) - 1, n % 31 + 1);
}

function shift(date: Date, days: number, hour = 0) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days, hour);
}

type Occasion = {
  id: string; title: string; practice: string; source: string; onlyDeceased?: boolean;
  start: (year: number) => Date; extraDays?: number;
};
const occasions: Occasion[] = [
  {
    id: 'misericordia', title: 'Domingo da Divina Misericórdia',
    practice: 'Em uma igreja ou capela, participe das orações e devoções à Divina Misericórdia. Outra forma é rezar o Pai-Nosso e o Credo diante do Santíssimo Sacramento e acrescentar uma invocação a Jesus Misericordioso.',
    source: `${penitentiary}rc_trib_appen_doc_20020629_decree-ii_en.html`, start: year => shift(easterSunday(year), 7),
  },
  {
    id: 'porciuncula', title: 'Indulgência da Porciúncula',
    practice: 'Visite piedosamente uma igreja paroquial e reze o Pai-Nosso e o Credo. Confirme com a paróquia se a data foi transferida localmente.',
    source: doctrine, start: year => new Date(year, 7, 2),
  },
  {
    id: 'cemiterio', title: 'Oração pelos defuntos no cemitério',
    practice: 'Visite piedosamente um cemitério e reze pelos defuntos, ainda que em silêncio. O período habitual vai de 1º a 8 de novembro.',
    source: novemberSource, onlyDeceased: true, start: year => new Date(year, 10, 1), extraDays: 7,
  },
  {
    id: 'finados', title: 'Comemoração dos Fiéis Defuntos',
    practice: 'Visite piedosamente uma igreja ou oratório e reze o Pai-Nosso e o Credo. Confirme com a paróquia se houver orientação local sobre a data.',
    source: doctrine, onlyDeceased: true, start: year => new Date(year, 10, 2),
  },
];

export function upcomingIndulgences(now = new Date()) {
  return occasions.map(({ start: dateFor, extraDays = 0, ...occasion }) => {
    let year = now.getFullYear();
    let start = dateFor(year);
    if (shift(start, extraDays + 1) <= now) start = dateFor(++year);
    return {
      ...occasion, key: `${occasion.id}:${year}`, start, end: shift(start, extraDays),
      reminderAt: shift(start, -7, 9),
    };
  }).sort((a, b) => a.start.getTime() - b.start.getTime());
}
