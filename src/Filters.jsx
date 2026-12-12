import { useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { profileDivisions } from './divisions';
import { formatPrice } from './format';
import RelevanceHelp from './RelevanceHelp';
import { decimalCents } from './tenderSort';

export const emptyFilters = {
  division: '',
  minRelevance: '',
  city: '',
  application_deadline_from: '',
  application_deadline_to: '',
  is_price_defined: '',
  minPrice: '',
  maxPrice: '',
};

const fallbackPrices = Array.from({ length: 101 }, (_, index) => String(index * 100_000));

function PriceRange({ prices, minPrice, maxPrice, onChange }) {
  const amounts = [...new Set([...prices, minPrice, maxPrice].filter(Boolean))]
    .sort((a, b) => Number(decimalCents(a) - decimalCents(b)));
  const lower = minPrice ? amounts.indexOf(minPrice) + 1 : 0;
  const upper = maxPrice ? amounts.indexOf(maxPrice) + 1 : amounts.length + 1;
  const lowerLabel = minPrice ? formatPrice(minPrice) : 'Без минимума';
  const upperLabel = maxPrice ? formatPrice(maxPrice) : 'Без максимума';

  return (
    <div className="price-range">
      <label className="price-bound">
        <span>От</span>
        <span className="price-bound-value">{lowerLabel}</span>
        <input
          type="range"
          aria-label="Минимальная начальная цена"
          aria-valuetext={lowerLabel}
          min={0}
          max={amounts.length}
          value={lower}
          onChange={(event) => {
            const index = Math.min(event.target.valueAsNumber, upper);
            onChange('minPrice', amounts[index - 1] ?? '');
          }}
        />
      </label>
      <label className="price-bound">
        <span>До</span>
        <span className="price-bound-value">{upperLabel}</span>
        <input
          type="range"
          aria-label="Максимальная начальная цена"
          aria-valuetext={upperLabel}
          min={1}
          max={amounts.length + 1}
          value={upper}
          onChange={(event) => {
            const index = Math.max(event.target.valueAsNumber, lower);
            onChange('maxPrice', amounts[index - 1] ?? '');
          }}
        />
      </label>
    </div>
  );
}

export default function Filters({ cities, catalog, applied, onApply, onRetry }) {
  const [draft, setDraft] = useState(emptyFilters);
  const { minPrice, maxPrice, ...otherFilters } = applied;
  const activeCount = Object.values(otherFilters).filter(Boolean).length + Number(Boolean(minPrice || maxPrice));
  const catalogPrices = catalog.data?.prices;
  const prices = catalogPrices?.length ? catalogPrices : fallbackPrices;

  function update(event) {
    const { name, value } = event.target;
    setDraft((current) => ({
      ...current,
      [name]: value,
      ...(name === 'is_price_defined' && value === 'false' ? { minPrice: '', maxPrice: '' } : {}),
    }));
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
            {(catalog.data?.divisions ?? profileDivisions).map((name) => <option key={name}>{name}</option>)}
          </select>
        </div>
        <div className="field relevance-field">
          <div className="relevance-label">
            <label htmlFor="filter-min-relevance">Минимальная релевантность, %</label>
            <RelevanceHelp />
          </div>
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
        <fieldset className="price-fieldset">
          <legend>Начальная цена</legend>
          <div className="field price-availability">
            <select aria-label="Наличие начальной цены" name="is_price_defined" value={draft.is_price_defined} onChange={update}>
              <option value="">Любая</option>
              <option value="true">Указана</option>
              <option value="false">Не указана</option>
            </select>
          </div>
          {draft.is_price_defined !== 'false' && (
            <>
              <PriceRange
                prices={prices}
                minPrice={draft.minPrice}
                maxPrice={draft.maxPrice}
                onChange={(name, value) => setDraft((current) => ({ ...current, [name]: value }))}
              />
              {catalog.error && (
                <button type="button" className="text-button small" onClick={onRetry}>Повторить загрузку цен</button>
              )}
            </>
          )}
        </fieldset>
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
