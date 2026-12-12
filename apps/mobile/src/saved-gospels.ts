const GOSPEL_BOOKMARK = 'evangelho:';
const isoDate = /^\d{4}-\d{2}-\d{2}$/;

export function gospelBookmark(date: string) {
  return `${GOSPEL_BOOKMARK}${date}`;
}

function isDate(value: string) {
  if (!isoDate.test(value)) return false;
  const date = new Date(`${value}T12:00:00Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

/** Datas com evangelho salvo, da mais recente para a mais antiga. */
export function savedGospelDates(saved: readonly string[]) {
  return [...new Set(saved)]
    .filter((entry) => entry.startsWith(GOSPEL_BOOKMARK))
    .map((entry) => entry.slice(GOSPEL_BOOKMARK.length))
    .filter(isDate)
    .sort((a, b) => b.localeCompare(a));
}
