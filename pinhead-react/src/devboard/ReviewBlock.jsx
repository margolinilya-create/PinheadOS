import { useEffect, useRef, useState } from 'react';
import { StageChangedError, markReleased, reviewTask } from './boardApi';
import { isWaitingRelease } from './boardModel';
import { GrowText } from './TaskFields';
import styles from './TaskPanel.module.css';
import ui from '../ui/theme.module.css';

const FAILED = {
  release: 'Не\u00A0удалось отметить. Попробуйте ещё раз.',
  accept: 'Не\u00A0удалось принять. Попробуйте ещё раз.',
  return: 'Не\u00A0удалось вернуть. Причина на\u00A0месте, попробуйте ещё раз.',
};

/**
 * Проверка: сначала отметка «на сайте», потом «Принять». Вернуть можно в любой момент, с причиной.
 * Причину хранит панель: она не даст её потерять. `onStale` — этап успел сменить кто-то другой.
 */
export function ReviewBlock({ task, reason, setReason, onDone, onStale }) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [missing, setMissing] = useState(false);
  const block = useRef(null);
  const field = useRef(null);
  const start = useRef(null);
  const onReview = task.status === 'review' && !task.archived_at;
  const waiting = isWaitingRelease(task);

  useEffect(() => { if (asking) field.current?.focus(); }, [asking]);

  /** Нажатая кнопка гаснет или исчезает, поэтому фокус после ответа — на блоке, рядом с итогом */
  const run = async (kind, action, done) => {
    if (busy) return;
    setBusy(kind);
    setError('');
    setNote('');
    try {
      await action();
      await onDone(kind);
      setNote(done);
    } catch (cause) {
      if (cause instanceof StageChangedError) setNote(await onStale());
      else {
        setError(FAILED[kind]);
        setBusy('');
        block.current?.focus();
        return;
      }
    }
    setAsking(false);
    setBusy('');
    block.current?.focus();
  };

  const release = async () => {
    // Ноль — задачу уже увели с проверки или отметили без нас
    if (await markReleased([task.id]) === 0) throw new StageChangedError();
  };
  const giveBack = () => {
    if (!reason.trim()) {
      setMissing(true);
      field.current.focus();
      return;
    }
    void run('return', () => reviewTask(task.id, reason.trim()), 'Задача снова в\u00A0работе.');
  };
  const cancel = () => {
    setAsking(false);
    setReason('');
    setMissing(false);
    setError('');
    requestAnimationFrame(() => start.current?.focus());
  };

  return (
    <section ref={block} tabIndex={-1} className={onReview ? styles.review : styles.reviewNote} aria-label="Проверка">
      <p role="status" className={styles.hint}>{note}</p>
      {onReview && (
        <>
          <p className={styles.reviewState}>
            <span className={`${ui.badge} ${waiting ? '' : ui.ok}`}>{waiting ? 'Ждёт выкладки' : <>На&nbsp;сайте</>}</span>
            {waiting ? <>Отметьте, когда исправление появится на&nbsp;сайте.</> : <>Проверьте исправление и&nbsp;примите задачу.</>}
          </p>
          {asking && (
            <div className={styles.reason}>
              <label htmlFor="dev-task-reason">Что ещё не&nbsp;так</label>
              <GrowText
                id="dev-task-reason" ref={field} className={styles.reasonField} maxLength={2000} value={reason} readOnly={!!busy}
                aria-invalid={missing && !reason.trim()} aria-describedby="dev-task-reason-error" onChange={(e) => setReason(e.target.value)}
              />
              <span id="dev-task-reason-error" className={styles.error}>{missing && !reason.trim() ? 'Напишите, что\u00A0ещё не\u00A0так.' : ''}</span>
            </div>
          )}
          <div className={styles.reviewActions}>
            {asking ? (
              <>
                <button type="button" className={`${ui.btn} ${ui.sm} ${ui.primary}`} disabled={!!busy} onClick={giveBack}>{busy === 'return' ? 'Возвращаем…' : 'Вернуть'}</button>
                <button type="button" className={`${ui.btn} ${ui.sm}`} disabled={!!busy} onClick={cancel}>Отмена</button>
              </>
            ) : (
              <>
                {waiting ? (
                  <button type="button" className={`${ui.btn} ${ui.sm} ${ui.primary}`} disabled={!!busy} onClick={() => run('release', release, 'Отмечено: на\u00A0сайте.')}>
                    {busy === 'release' ? 'Отмечаем…' : 'Отметить: на\u00A0сайте'}
                  </button>
                ) : (
                  <button type="button" className={`${ui.btn} ${ui.sm} ${ui.primary}`} disabled={!!busy} onClick={() => run('accept', () => reviewTask(task.id), 'Задача принята.')}>
                    {busy === 'accept' ? 'Принимаем…' : 'Принять'}
                  </button>
                )}
                <button ref={start} type="button" className={`${ui.btn} ${ui.sm}`} disabled={!!busy} onClick={() => { setNote(''); setMissing(false); setAsking(true); }}>
                  Вернуть в&nbsp;работу
                </button>
              </>
            )}
          </div>
          <p className={styles.error} role="alert">{error}</p>
        </>
      )}
    </section>
  );
}
