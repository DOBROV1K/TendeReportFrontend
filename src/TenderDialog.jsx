import { useEffect, useRef } from 'react';
import { ExternalLink, X } from 'lucide-react';
import { formatDate, formatPrice, formatRelevanceScore, platformLink } from './format';

export default function TenderDialog({ selected, detail, onClose, onRetry }) {
  const dialog = useRef(null);
  const isOpen = selected != null;

  useEffect(() => {
    if (isOpen) dialog.current.showModal();
    else dialog.current.close();
  }, [isOpen]);

  const tender = selected && (detail.data?.id === selected.id ? detail.data : selected);
  const url = platformLink(tender?.platformUrl);

  return (
    <dialog
      ref={dialog}
      className="tender-dialog"
      aria-labelledby="tender-title"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) dialog.current.close();
      }}
    >
      {tender && (
        <div className="dialog-content">
          <div className="dialog-top">
            <span className="tender-number">Тендер № {tender.id}</span>
            <button type="button" className="icon-button" aria-label="Закрыть" onClick={() => dialog.current.close()}>
              <X size={20} />
            </button>
          </div>
          <h2 id="tender-title">{tender.title}</h2>
          {detail.loading && <p className="muted" role="status">Обновляем сведения…</p>}
          {detail.error && (
            <div className="inline-notice" role="status">
              <span>{detail.error}</span>
              <button type="button" className="text-button small" onClick={onRetry}>Повторить</button>
            </div>
          )}
          <dl className="tender-fields">
            <div><dt>Заказчик</dt><dd>{tender.company || '—'}</dd></div>
            <div><dt>Город</dt><dd>{tender.city || '—'}</dd></div>
            <div><dt>Начальная цена</dt><dd>{formatPrice(tender.estimatedPrice)}</dd></div>
            {tender.publishedAt && <div><dt>Опубликован</dt><dd>{formatDate(tender.publishedAt)}</dd></div>}
            <div><dt>Приём заявок до</dt><dd>{formatDate(tender.applicationDeadline)}</dd></div>
            <div><dt>Подведение итогов</dt><dd>{formatDate(tender.summaryDeadline)}</dd></div>
            <div><dt>Заключение договора</dt><dd>{formatDate(tender.contractDeadline)}</dd></div>
          </dl>
          {tender.description && (
            <section>
              <h3>Описание</h3>
              <p className="description">{tender.description}</p>
            </section>
          )}
          {tender.divisions?.length > 0 && (
            <section className="dialog-relevance" aria-labelledby="tender-relevance">
              <h3 id="tender-relevance">Релевантность по подразделениям</h3>
              <p className="relevance-note">Шкала от 0 до 100%. Чем выше процент, тем лучше тендер подходит подразделению.</p>
              <ul className="division-list">
                {tender.divisions.map((division) => (
                  <li key={division.divisionId}>
                    <span className="division-name">{division.divisionName}</span>
                    <span className="division-score">{formatRelevanceScore(division.scoring)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {url && (
            <a className="button primary platform-button" href={url} target="_blank" rel="noreferrer">
              Открыть на площадке <ExternalLink size={16} />
            </a>
          )}
        </div>
      )}
    </dialog>
  );
}
