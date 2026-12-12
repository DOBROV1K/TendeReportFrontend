import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ArrowUpDown, CalendarDays, CircleCheck,
  CircleAlert, ClipboardList, FileText, Files, MapPin, RotateCw,
} from 'lucide-react';
import { getAllTenders, getCities, getTender, getTenders } from './api';
import Filters, { emptyFilters } from './Filters';
import RelevanceHelp from './RelevanceHelp';
import TenderDialog from './TenderDialog';
import { getTenderCatalog, matchesDivision } from './divisions';
import { useCollection } from './useCollection';
import { decimalCents, defaultSort, nextSort, orderTenders, relevanceScore, relevanceSort, sortFields } from './tenderSort';
import { formatDate, formatPrice, formatRelevanceScore, numberFormat } from './format';

const pageSize = 10;

function useResource(load, revision = 0) {
  const [result, setResult] = useState(null);

  useEffect(() => {
    const request = new AbortController();
    load(request.signal)
      .then((data) => {
        if (!request.signal.aborted) setResult({ load, revision, data });
      })
      .catch((error) => {
        if (!request.signal.aborted) setResult({ load, revision, error: error.message });
      });
    return () => request.abort();
  }, [load, revision]);

  return result?.load === load && result?.revision === revision ? result : { loading: true };
}

function SortHeader({ field, children, sort }) {
  const order = sort.direction === 'asc' ? 'ascending' : 'descending';
  return <th scope="col" aria-sort={sort.field === field ? order : undefined}>{children}</th>;
}

function SortControls({ sort, onSort }) {
  const ascending = sort.direction === 'asc';
  const Icon = ascending ? ArrowUp : ArrowDown;
  const orderLabel = ascending ? 'Сейчас по возрастанию' : 'Сейчас по убыванию';
  return (
    <section className="sort-panel" aria-labelledby="sort-heading">
      <div className="sort-heading">
        <ArrowUpDown size={18} aria-hidden="true" />
        <h2 id="sort-heading">Сортировка</h2>
      </div>
      <div className="sort-controls">
        <select aria-labelledby="sort-heading" value={sort.field} onChange={(event) => onSort(event.target.value)}>
          {sortFields.map(({ field, label }) => <option key={field} value={field}>{label}</option>)}
        </select>
        <button
          type="button"
          className="icon-button sort-direction"
          aria-label="Изменить направление сортировки"
          aria-description={orderLabel}
          title={orderLabel}
          onClick={() => onSort(sort.field)}
        >
          <Icon size={16} aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}

function RelevanceCell({ tender, division }) {
  const score = relevanceScore(tender, division);
  return (
    <td>
      <span className="mobile-label">
        <span className="relevance-label">Релевантность <RelevanceHelp /></span>
      </span>
      <span className={score == null ? 'muted' : 'division-score'}>
        {score == null ? '—' : formatRelevanceScore(score)}
      </span>
    </td>
  );
}

function TenderTable({ items, onSelect, sort, division }) {
  return (
    <table className="tender-table">
      <thead>
        <tr>
          <SortHeader field="title" sort={sort}>Тендер / Заказчик</SortHeader>
          <SortHeader field="city" sort={sort}>Город</SortHeader>
          <SortHeader field="applicationDeadline" sort={sort}>Приём заявок до</SortHeader>
          <SortHeader field="estimatedPrice" sort={sort}><span className="price-heading">Начальная цена</span></SortHeader>
          <SortHeader field={relevanceSort.field} sort={sort}>
            <span className="relevance-label">Релевантность <RelevanceHelp /></span>
          </SortHeader>
        </tr>
      </thead>
      <tbody>
        {items.map((tender) => (
          <tr key={tender.id}>
            <td>
              <span className="tender-number">№ {tender.id}</span>
              <button type="button" className="tender-title" aria-haspopup="dialog" onClick={() => onSelect(tender)}>
                {tender.title}<FileText size={16} aria-hidden="true" />
              </button>
              <span className="company">{tender.company}</span>
            </td>
            <td>
              <span className="mobile-label">Город</span>
              <span className="cell-value"><MapPin size={15} />{tender.city || '—'}</span>
            </td>
            <td>
              <span className="mobile-label">Приём заявок до</span>
              <span className="cell-value table-date">
                <CalendarDays size={15} aria-hidden="true" />
                <span>{formatDate(tender.applicationDeadline)}</span>
              </span>
            </td>
            <td>
              <span className="mobile-label">Начальная цена</span>
              <span className={tender.estimatedPrice == null ? 'muted' : 'price'}>
                {formatPrice(tender.estimatedPrice)}
              </span>
            </td>
            <RelevanceCell tender={tender} division={division} />
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function ResultState({ result, hasFilters, onRetry }) {
  let title = 'Загружаем тендеры…';
  let message = '';
  let Icon = RotateCw;
  if (result.error) {
    title = 'Не удалось загрузить тендеры';
    message = result.error;
    Icon = CircleAlert;
  } else if (!result.loading) {
    title = 'Тендеры не найдены';
    message = hasFilters ? 'Измените параметры поиска или сбросьте фильтры.' : 'Тендеры появятся после автоматического сбора.';
    Icon = ClipboardList;
  }
  return (
    <div className="result-state" role="status">
      <div className="state-icon"><Icon size={24} className={result.loading ? 'spin' : undefined} /></div>
      <h3>{title}</h3>
      {message && <p>{message}</p>}
      {result.error && <button className="button secondary" onClick={onRetry}>Повторить</button>}
    </div>
  );
}

export default function App() {
  const [filters, setFilters] = useState(emptyFilters);
  const [sort, setSort] = useState(defaultSort);
  const [page, setPage] = useState(0);
  const [revision, setRevision] = useState(0);
  const [selected, setSelected] = useState(null);
  const [detailRevision, setDetailRevision] = useState(0);
  const reload = useCallback(() => setRevision((value) => value + 1), []);
  const collection = useCollection(reload);
  const collecting = collection.phase === 'running';
  const notice = collecting
    ? {
        kind: 'busy',
        text: collection.unavailable
          ? 'Уточняем статус сбора. Проверка повторится автоматически.'
          : 'Идёт сбор тендеров. Список обновится автоматически.',
      }
    : collection.notice;

  const division = filters.division;
  const localPagination = Boolean(division || filters.minRelevance || filters.minPrice || filters.maxPrice)
    || sort.field !== 'id' || sort.direction !== 'asc';
  const offset = localPagination ? 0 : page * pageSize;
  const loadTenders = useCallback(async (signal) => {
    const { division, minRelevance, minPrice, maxPrice, ...apiFilters } = filters;
    if (localPagination) {
      const tenders = await getAllTenders(apiFilters, signal);
      const minimumScore = minRelevance ? Number(minRelevance) : null;
      const minimumPrice = decimalCents(minPrice);
      const maximumPrice = decimalCents(maxPrice);
      const items = tenders.filter((tender) => {
        if (division && !matchesDivision(tender, division)) return false;
        if (minimumPrice !== null || maximumPrice !== null) {
          const price = decimalCents(tender.estimatedPrice);
          if (price === null || (minimumPrice !== null && price < minimumPrice)
            || (maximumPrice !== null && price > maximumPrice)) return false;
        }
        if (minimumScore === null) return true;
        const score = relevanceScore(tender, division);
        return score !== null && score >= minimumScore;
      });
      return { items, totalResults: items.length };
    }

    const { data, totalResults } = await getTenders(apiFilters, offset, pageSize, signal);
    return { items: data.items, totalResults };
  }, [filters, localPagination, offset]);
  const selectedId = selected?.id;
  const loadTender = useCallback(
    (signal) => selectedId == null ? Promise.resolve(null) : getTender(selectedId, signal),
    [selectedId],
  );
  const cities = useResource(getCities, revision);
  const catalog = useResource(getTenderCatalog, revision);
  const result = useResource(loadTenders, revision);
  const detail = useResource(loadTender, detailRevision);

  const total = result.data?.totalResults;
  const ordered = useMemo(() => {
    const matches = result.data?.items ?? [];
    return localPagination ? orderTenders(matches, sort, { division }) : matches;
  }, [result.data, localPagination, sort, division]);
  const items = localPagination ? ordered.slice(page * pageSize, (page + 1) * pageSize) : ordered;
  const lastPage = Math.max(0, Math.ceil((total ?? 0) / pageSize) - 1);
  const hasFilters = Object.values(filters).some(Boolean);

  useEffect(() => {
    if (total != null && page > lastPage) setPage(lastPage);
  }, [total, page, lastPage]);

  function changeSort(field) {
    setPage(0);
    setSort((current) => nextSort(current, field));
  }

  function applyFilters(values) {
    setPage(0);
    if (values.division && values.division !== division) setSort(relevanceSort);
    setFilters(values);
  }

  return (
    <>
      <header className="site-header">
        <div className="container header-content">
          <a className="brand" href="/">
            <span className="brand-icon"><Files size={22} strokeWidth={2} /></span>
            TendeReport
          </a>
        </div>
      </header>
      <div className="page-decoration" aria-hidden="true"><div /><div /><div /></div>
      <main className="container main-content">
        <div role="status">
          {notice && (
            <div className={'inline-notice ' + notice.kind}>
              <span className="notice-text">
                {notice.kind === 'busy' && <RotateCw size={17} className="spin" />}
                {notice.kind === 'success' && <CircleCheck size={17} />}
                {notice.kind === 'error' && <CircleAlert size={17} />}
                {notice.text}
              </span>
              {!collecting && (
                <button type="button" className="text-button small" onClick={collection.dismiss}>
                  Закрыть
                </button>
              )}
            </div>
          )}
        </div>
        <div className="workspace">
          <div className="workspace-sidebar">
            <SortControls sort={sort} onSort={changeSort} />
            <Filters cities={cities} catalog={catalog} applied={filters} onApply={applyFilters} onRetry={reload} />
          </div>
          <section className="results" aria-labelledby="result-heading" aria-busy={!!result.loading}>
            <header className="results-header">
              <h1 id="result-heading">Тендеры</h1>
              {total != null && <p>Найдено: {numberFormat.format(total)}</p>}
            </header>
            {items.length > 0
              ? <TenderTable items={items} onSelect={setSelected} sort={sort} division={division} />
              : <ResultState result={result} hasFilters={hasFilters} onRetry={reload} />}
            {items.length > 0 && (
              <footer className="pagination">
                <span>Показано {numberFormat.format(page * pageSize + 1)}–{numberFormat.format(page * pageSize + items.length)} из {numberFormat.format(total)}</span>
                {lastPage > 0 && (
                  <nav className="page-controls" aria-label="Страницы тендеров">
                    <button className="icon-button" disabled={page === 0} onClick={() => setPage(page - 1)} aria-label="Предыдущая страница"><ArrowLeft size={17} /></button>
                    <span>Страница {page + 1} из {lastPage + 1}</span>
                    <button className="icon-button" disabled={page >= lastPage} onClick={() => setPage(page + 1)} aria-label="Следующая страница"><ArrowRight size={17} /></button>
                  </nav>
                )}
              </footer>
            )}
          </section>
        </div>
      </main>
      <TenderDialog
        selected={selected}
        detail={detail}
        onClose={() => setSelected(null)}
        onRetry={() => setDetailRevision((value) => value + 1)}
      />
    </>
  );
}
