import { useEffect, useReducer } from 'react';
import { getCollectionStatus } from './api';

const pollInterval = 4000;
const resultGrace = 20000;
const dateTime = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'short', timeStyle: 'short' });
const initial = {
  observed: false,
  unavailable: false,
  phase: 'idle',
  resultId: null,
  idleSince: null,
  refreshCount: 0,
  notice: null,
};

function resultNotice(result) {
  const time = dateTime.format(new Date(result.finishedAt));
  return result.outcome === 'success'
    ? { text: 'Сбор завершён ' + time + '.', kind: 'success' }
    : { text: 'Сбор завершился с ошибкой ' + time + '.', kind: 'error' };
}

function observe(state, { running, latest }, now) {
  const justFinished = state.observed && latest && latest.id !== state.resultId;
  const next = {
    ...state,
    unavailable: false,
    observed: true,
    resultId: latest?.id ?? state.resultId,
    refreshCount: state.refreshCount + (justFinished ? 1 : 0),
  };

  if (running) return { ...next, phase: 'running', idleSince: null, notice: null };
  if (justFinished || (!state.observed && latest && state.phase === 'idle')) {
    return { ...next, phase: 'idle', idleSince: null, notice: resultNotice(latest) };
  }

  if (state.phase !== 'running') return next;
  const idleSince = state.idleSince ?? now;
  if (now - idleSince < resultGrace) return { ...next, idleSince };

  return {
    ...next,
    phase: 'idle',
    idleSince: null,
    refreshCount: next.refreshCount + 1,
    notice: { text: 'Сбор больше не выполняется. Результат задания не подтверждён.', kind: 'info' },
  };
}

function reduce(state, action) {
  switch (action.type) {
    case 'status':
      return observe(state, action.status, action.now);
    case 'unavailable':
      return { ...state, unavailable: true };
    case 'dismiss':
      return { ...state, notice: null };
    default:
      return state;
  }
}

export function useCollection(reload) {
  const [state, dispatch] = useReducer(reduce, initial);

  useEffect(() => {
    const controller = new AbortController();
    let timer;

    async function poll() {
      try {
        const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(6000)]);
        const status = await getCollectionStatus(signal);
        if (!controller.signal.aborted) dispatch({ type: 'status', status, now: Date.now() });
      } catch {
        if (!controller.signal.aborted) dispatch({ type: 'unavailable' });
      } finally {
        if (!controller.signal.aborted) timer = setTimeout(poll, pollInterval);
      }
    }

    poll();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    if (state.refreshCount > 0) reload();
  }, [state.refreshCount, reload]);

  return { ...state, dismiss: () => dispatch({ type: 'dismiss' }) };
}
