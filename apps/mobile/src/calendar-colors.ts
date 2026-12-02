export const calendarColors = {
  Geral: '#91C4FF',
  Oração: '#C5A5F6',
  Evento: '#89D9AE',
  Voluntariado: '#F5D76C',
  'Hope Fit': '#FFB27C',
} as const;
export type CalendarCategory = keyof typeof calendarColors;
export const calendarCategories = Object.keys(calendarColors) as CalendarCategory[];

export function calendarCategory(resource: 'avisos' | 'eventos', category: string): CalendarCategory {
  if (resource === 'avisos') return Object.hasOwn(calendarColors, category) ? category as CalendarCategory : 'Geral';
  if (category === 'Hope Fit') return 'Hope Fit';
  if (category === 'Voluntariados') return 'Voluntariado';
  return 'Evento';
}

export function calendarFill(markers: Iterable<CalendarCategory>) {
  const categories = new Set(markers);
  const colors = calendarCategories.filter(category => categories.has(category)).map(category => calendarColors[category]);
  if (colors.length < 2) return { color: colors[0] };
  // Give each color an equal share, with a soft transition around each boundary.
  const halfBlend = 20 / colors.length;
  const stops = colors.flatMap((color, i) => [
    `${color} ${i === 0 ? 0 : i * 100 / colors.length + halfBlend}%`,
    `${color} ${i === colors.length - 1 ? 100 : (i + 1) * 100 / colors.length - halfBlend}%`,
  ]);
  return { color: colors[0], gradient: `linear-gradient(135deg, ${stops.join(', ')})` };
}
