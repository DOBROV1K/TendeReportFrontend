const basePath = '/api/v1';

async function request(path, options) {
  const response = await fetch(`${basePath}${path}`, {
    headers: { Accept: 'application/json' },
    ...options,
  });
  const body = await response.json().catch(() => null);

  if (!response.ok || !body || !('data' in body)) {
    throw new Error(body?.error?.message || 'Сервис временно недоступен. Попробуйте ещё раз.');
  }

  return body;
}

export function getTenders(filters, offset, limit, signal) {
  const params = new URLSearchParams({ offset, limit });
  for (const [name, value] of Object.entries(filters)) {
    if (value !== '') params.set(name, value);
  }
  return request(`/tenders:find?${params}`, { signal });
}

export async function getAllTenders(filters, signal) {
  const pageSize = 100;
  const items = [];
  let total = 0;

  do {
    const page = await getTenders(filters, items.length, pageSize, signal);
    const batch = page.data.items;
    total = page.totalResults;
    if (batch.length === 0) break;
    items.push(...batch);
  } while (items.length < total);

  return items;
}

export async function getCities(signal) {
  const { data } = await request('/cities', { signal });
  return data.filter(Boolean).sort((a, b) => a.localeCompare(b, 'ru'));
}

export async function getTender(id, signal) {
  const { data } = await request(`/tenders/${encodeURIComponent(id)}`, { signal });
  return data;
}

export async function getCollectionStatus(signal) {
  const response = await fetch('/api/frontend/collection-status', { signal, cache: 'no-store' });
  if (!response.ok) throw new Error('Статус сбора временно недоступен.');
  const { data } = await response.json();
  return data;
}
