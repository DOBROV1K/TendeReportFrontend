import { useId, useState } from 'react';
import { Info } from 'lucide-react';

export default function RelevanceHelp() {
  const id = useId();
  const [dismissed, setDismissed] = useState(false);

  return (
    <span className="relevance-help" onPointerEnter={() => setDismissed(false)}>
      <button
        type="button"
        aria-label="Как читать релевантность"
        aria-describedby={id}
        onFocus={() => setDismissed(false)}
        onClick={() => setDismissed(false)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') setDismissed(true);
        }}
      >
        <Info size={15} aria-hidden="true" />
      </button>
      <span className="relevance-tooltip" id={id} role="tooltip" hidden={dismissed}>
        Шкала от 0 до 100%. Чем выше процент, тем лучше тендер подходит подразделению.
        Если подразделение не выбрано, показан наибольший процент среди подразделений.
      </span>
    </span>
  );
}
