import { useCallback, useEffect, useRef, useState } from 'react';
import { updateTask } from './boardApi';

const SAVE_DELAY_MS = 600;
/** Год набирают по цифре: «0002» — ещё не срок */
const FIRST_DUE = '2000-01-01';

const isComplete = (key, value) => (key === 'title' ? !!value : key !== 'due_on' || !value || value >= FIRST_DUE);

function pendingPatch(draft, saved) {
  return Object.fromEntries(
    Object.entries(draft)
      .map(([key, value]) => [key, typeof value === 'string' ? value.trim() : value])
      .filter(([key, value]) => value !== saved[key] && isComplete(key, value)),
  );
}

/**
 * Поля задачи с автосохранением: запись уходит после паузы в наборе, по одной
 * за раз и только изменённым. `flush` дожидается записи и отвечает, удалась ли она.
 */
export function useAutosave(id, initial, onSaved) {
  const [draft, setDraft] = useState(initial);
  const [state, setState] = useState('saved');
  const latest = useRef(initial);
  const saved = useRef(initial);
  const running = useRef(null);
  const timer = useRef(0);

  const flush = useCallback(() => {
    clearTimeout(timer.current);
    if (running.current) return running.current;
    if (Object.keys(pendingPatch(latest.current, saved.current)).length === 0) {
      setState('saved');
      return Promise.resolve(true);
    }
    const write = async () => {
      setState('saving');
      try {
        // Пока шла запись, могли набрать ещё
        for (;;) {
          const patch = pendingPatch(latest.current, saved.current);
          if (Object.keys(patch).length === 0) break;
          await updateTask(id, patch);
          saved.current = { ...saved.current, ...patch };
        }
      } catch {
        running.current = null;
        setState('failed');
        return false;
      }
      running.current = null;
      setState('saved');
      onSaved();
      return true;
    };
    running.current = write();
    return running.current;
  }, [id, onSaved]);

  // Ушли со страницы кнопкой «Назад»: набранное всё равно записываем
  useEffect(() => () => { void flush(); }, [flush]);

  const change = (update) => {
    latest.current = { ...latest.current, ...update(latest.current) };
    setDraft(latest.current);
    setState('saving');
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, SAVE_DELAY_MS);
  };
  /** Пустое название и недописанный срок не сохраняются: возвращаем прежние */
  const settle = (key) => {
    const value = latest.current[key];
    if (!isComplete(key, typeof value === 'string' ? value.trim() : value)) change(() => ({ [key]: saved.current[key] }));
  };
  const discard = () => { latest.current = saved.current; };

  return { draft, state, change, settle, flush, discard };
}
