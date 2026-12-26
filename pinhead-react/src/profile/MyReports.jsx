import { useEffect, useRef, useState } from 'react';
import { formatMoment, formatNumber, keepShortWords } from '../devboard/boardModel';
import { fetchMyReports, reportState } from '../devboard/reports';
import { Icon } from '../ui/Icon';
import kit from '../ui/kit.module.css';
import ui from '../ui/theme.module.css';
import styles from './dialogs.module.css';

/** Последние сообщения человека: номер и состояние словами */
export function MyReports() {
  const [list, setList] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const box = useRef(null);

  useEffect(() => {
    let current = true;
    fetchMyReports().then(
      (fresh) => { if (current) setList(fresh); },
      () => { if (current) setFailed(true); },
    );
    return () => { current = false; };
  }, [attempt]);

  const retry = () => {
    // Кнопка исчезнет: фокус остаётся в окне
    box.current.focus();
    setFailed(false);
    setAttempt((n) => n + 1);
  };

  return (
    <div ref={box} tabIndex={-1} className={styles.reports}>
      {!list && !failed && <p className={kit.muted} role="status">Загружаем сообщения…</p>}
      {failed && (
        <div className={kit.empty} role="alert">
          <p>Не&nbsp;удалось загрузить сообщения.</p>
          <button type="button" className={ui.btn} onClick={retry}><Icon name="refresh" />Повторить</button>
        </div>
      )}
      {list?.length === 0 && <div className={kit.empty}><p>Вы&nbsp;пока ничего не&nbsp;сообщали.</p></div>}
      {list?.length > 0 && (
        <ul className={styles.list}>
          {list.map((report) => (
            <li key={report.number}>
              <small>{formatNumber(report.number)}, <time dateTime={report.created_at}>{formatMoment(report.created_at)}</time></small>
              <span className={styles.reportTitle}>{keepShortWords(report.title)}</span>
              <span className={`${ui.badge} ${report.status === 'done' ? ui.ok : ''}`}>{reportState(report)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
