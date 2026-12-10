const dateFormat = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

export const numberFormat = new Intl.NumberFormat('ru-RU');
const priceFormat = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 2 });
const scorePlural = new Intl.PluralRules('ru-RU');
const scoreUnits = { one: 'балл', few: 'балла', many: 'баллов', other: 'балла' };

export function formatDate(value) {
  if (!value) return '—';
  return dateFormat.format(new Date(`${value.slice(0, 10)}T00:00:00Z`));
}

export function formatPrice(value) {
  return value == null ? 'Не указана' : priceFormat.format(String(value));
}

export function formatRelevanceScore(score) {
  return numberFormat.format(score) + ' ' + scoreUnits[scorePlural.select(score)];
}

export function platformLink(value) {
  try {
    const url = new URL(value);
    if (['http:', 'https:'].includes(url.protocol)) return url.href;
  } catch {
    return null;
  }
  return null;
}
