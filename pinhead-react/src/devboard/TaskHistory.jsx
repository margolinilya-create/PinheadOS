import { useEffect, useRef, useState } from 'react';
import { fetchEvents } from './boardApi';
import { formatMoment } from './boardModel';
import { describeEvent } from './history';
import { Icon } from '../ui/Icon';
import styles from './TaskPanel.module.css';
import ui from '../ui/theme.module.css';

/** История изменений: свёрнута, читается при раскрытии и после каждой записи задачи */
export function TaskHistory({ task, names }) {
  const [open, setOpen] = useState(false);
  const [list, setList] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const heading = useRef(null);

  // `task` — новый объект после каждого чтения доски: раскрытая история не отстаёт от панели
  useEffect(() => {
    if (!open) return undefined;
    let current = true;
    fetchEvents(task.id).then(
      (fresh) => { if (current) { setList(fresh); setFailed(false); } },
      () => { if (current) setFailed(true); },
    );
    return () => { current = false; };
  }, [open, task, attempt]);

  const retry = () => {
    heading.current.focus();
    setAttempt((n) => n + 1);
  };

  return (
    <details className={styles.history} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary ref={heading}>История<Icon name="chevronDown" /></summary>
      {!list && !failed && <p className={styles.hint} role="status">Загружаем историю…</p>}
      {list?.length === 0 && <p className={styles.hint}>Изменений пока нет.</p>}
      {list?.length > 0 && (
        <ul className={styles.events} aria-label="История">
          {list.map((event) => (
            <li key={event.id}>
              <span>{describeEvent(event, names)}</span>
              <small>{names.get(event.actor_id) ?? 'Бывший участник'}, <time dateTime={event.created_at}>{formatMoment(event.created_at)}</time></small>
            </li>
          ))}
        </ul>
      )}
      {failed && (
        <div className={styles.question} role="status">
          <span>Не&nbsp;удалось загрузить историю.</span>
          <button type="button" className={`${ui.btn} ${ui.sm}`} onClick={retry}><Icon name="refresh" />Повторить</button>
        </div>
      )}
    </details>
  );
}
