const byName = new Intl.Collator('ru', { numeric: true, sensitivity: 'base' });

export const relevanceSort = { field: 'relevance', direction: 'desc' };

export const sortFields = [
  { field: 'id', label: 'Внутренний номер', initialDirection: 'asc' },
  { field: 'title', label: 'Название тендера', initialDirection: 'asc' },
  { field: 'city', label: 'Город', initialDirection: 'asc' },
  { field: 'applicationDeadline', label: 'Срок подачи заявки', initialDirection: 'asc' },
  { field: relevanceSort.field, label: 'Баллы релевантности', initialDirection: relevanceSort.direction },
  { field: 'estimatedPrice', label: 'Начальная цена', initialDirection: 'asc' },
];

export const defaultSort = { field: 'applicationDeadline', direction: 'asc' };

export function nextSort(current, field) {
  const initial = sortFields.find((option) => option.field === field).initialDirection;
  const direction = current.field === field ? (current.direction === 'asc' ? 'desc' : 'asc') : initial;
  return { field, direction };
}

function decimalCents(value) {
  // The API serializes PostgreSQL Numeric(18, 2) as a decimal string.
  const amount = /^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(String(value));
  if (!amount) return null;
  const [, sign, whole, cents = ''] = amount;
  return BigInt(sign + whole + cents.padEnd(2, '0'));
}

export function relevanceScore(tender, divisionName) {
  let best = null;
  for (const { divisionName: name, scoring } of tender.divisions ?? []) {
    if (divisionName && name !== divisionName) continue;
    if (Number.isFinite(scoring) && (best === null || scoring > best)) best = scoring;
  }
  return best;
}

function sortValue(tender, field, divisionName) {
  if (field === relevanceSort.field) return relevanceScore(tender, divisionName);

  const value = tender[field];
  if (value == null || value === '') return null;
  if (field === 'estimatedPrice') return decimalCents(value);
  if (field !== 'applicationDeadline') return value;

  const time = Date.parse(value);
  return Number.isFinite(time) ? time : null;
}

function compareValues(a, b) {
  if (typeof a === 'string') return byName.compare(a, b);
  return (a > b ? 1 : 0) - (a < b ? 1 : 0);
}

export function orderTenders(tenders, { field, direction }, { division = '', now = Date.now() } = {}) {
  const deadlineSort = field === 'applicationDeadline';
  const sign = direction === 'asc' ? 1 : -1;
  return tenders
    .map((tender) => ({ tender, value: sortValue(tender, field, division) }))
    .sort((a, b) => {
      if (a.value == null && b.value != null) return 1;
      if (b.value == null && a.value != null) return -1;

      if (deadlineSort && a.value != null && b.value != null) {
        const aExpired = a.value < now;
        const bExpired = b.value < now;
        if (aExpired !== bExpired) return aExpired ? 1 : -1;
      }

      const primary = a.value == null ? 0 : compareValues(a.value, b.value);
      return sign * (primary || a.tender.id - b.tender.id);
    })
    .map(({ tender }) => tender);
}
