import { useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { profileDivisions } from './divisions';

export const emptyFilters = {
  division: '',
  minRelevance: '',
  city: '',
  application_deadline_from: '',
  application_deadline_to: '',
  is_price_defined: '',
};

export default function Filters({ cities, divisions, applied, onApply, onRetry }) {
  const [draft, setDraft] = useState(emptyFilters);
  const activeCount = Object.values(applied).filter(Boolean).length;

  function update(event) {
    const { name, value } = event.target;
    setDraft((current) => ({ ...current, [name]: value }));
  }

  return (
    <aside className="filters" aria-labelledby="filters-heading">
      <div className="filters-heading">
        <SlidersHorizontal size={18} />
        <h2 id="filters-heading">Фильтры</h2>
        {activeCount > 0 && <span className="filter-count">{activeCount}</span>}
      </div>
      <form onSubmit={(event) => {
        event.preventDefault();
        onApply(draft);
      }}>
        <div className="field division-field">
          <label htmlFor="filter-division">Подразделение</label>
          <select id="filter-division" name="division" value={draft.division} onChange={update}>
            <option value="">Все подразделения</option>
            {(divisions.data ?? profileDivisions).map((name) => <option key={name}>{name}</option>)}
          </select>
        </div>
        <div className="field relevance-field">
          <label htmlFor="filter-min-relevance">Минимальный балл релевантности</label>
          <input
            id="filter-min-relevance"
            name="minRelevance"
            type="number"
            inputMode="numeric"
            min={0}
            max={100}
            step={1}
            placeholder="Например, 60"
            value={draft.minRelevance ?? ''}
            onChange={update}
          />
        </div>
        <div className="field">
          <label htmlFor="filter-city">Город</label>
          <select id="filter-city" name="city" value={draft.city} onChange={update} disabled={cities.loading}>
            <option value="">{cities.loading ? 'Загрузка городов…' : 'Все города'}</option>
            {cities.data?.map((city) => <option key={city}>{city}</option>)}
          </select>
        </div>
        {cities.error && (
          <button type="button" className="text-button small" onClick={onRetry}>
            Повторить загрузку городов
          </button>
        )}
        <fieldset>
          <legend>Срок подачи заявки</legend>
          <label className="field compact">
            От
            <input
              type="date"
              name="application_deadline_from"
              max={draft.application_deadline_to || undefined}
              value={draft.application_deadline_from}
              onChange={update}
            />
          </label>
          <label className="field compact">
            До
            <input
              type="date"
              name="application_deadline_to"
              min={draft.application_deadline_from || undefined}
              value={draft.application_deadline_to}
              onChange={update}
            />
          </label>
        </fieldset>
        <div className="field">
          <label htmlFor="filter-price">Начальная цена</label>
          <select id="filter-price" name="is_price_defined" value={draft.is_price_defined} onChange={update}>
            <option value="">Любая</option>
            <option value="true">Указана</option>
            <option value="false">Не указана</option>
          </select>
        </div>
        <button className="button primary full" type="submit">Применить фильтры</button>
        <button className="text-button full" type="button" onClick={() => {
          setDraft(emptyFilters);
          onApply(emptyFilters);
        }}>
          Сбросить
        </button>
      </form>
    </aside>
  );
}
