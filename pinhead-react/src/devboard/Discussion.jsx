import { useCallback, useEffect, useRef, useState } from 'react';
import { addComment, deleteComment, fetchComments, removeShots } from './boardApi';
import { formatMoment } from './boardModel';
import { Icon } from './Icon';
import { LinkedText } from './LinkedText';
import { ShotList, ShotZone } from './Shots';
import styles from './TaskDialog.module.css';
import ui from './theme.module.css';

function Comment({ comment, author, own, onDeleted }) {
  const [step, setStep] = useState('idle');
  const [error, setError] = useState('');
  const remove = async () => {
    if (step === 'idle') { setStep('confirm'); return; }
    setStep('busy');
    try {
      await deleteComment(comment.id);
    } catch {
      setError('Не\u00A0удалось удалить. Попробуйте ещё раз.');
      setStep('idle');
      return;
    }
    void removeShots(comment.images);
    onDeleted();
  };
  return (
    <li className={styles.comment}>
      <div className={styles.commentHead}>
        <b>{author}</b>
        <time dateTime={comment.created_at}>{formatMoment(comment.created_at)}</time>
        {own && (
          <button type="button" className={styles.textBtn} disabled={step === 'busy'} onClick={remove} onBlur={() => setStep((s) => (s === 'confirm' ? 'idle' : s))}>
            {step === 'idle' ? 'Удалить' : 'Точно удалить'}
          </button>
        )}
      </div>
      {comment.body && <LinkedText text={comment.body} />}
      <ShotList images={comment.images} />
      <p className={styles.error} role="alert">{error}</p>
    </li>
  );
}

/** Обсуждение задачи. Неотправленное хранит окно: оно не даст его потерять */
export function Discussion({ taskId, me, names, body, setBody, shots, busy, setBusy, onSent, onFailed, fieldRef }) {
  const [comments, setComments] = useState(null);
  const [failed, setFailed] = useState(false);
  const [error, setError] = useState('');
  const [sentNote, setSentNote] = useState(false);
  const listRef = useRef(null);
  // Ответ, запрошенный до отправки или удаления, вернул бы список без них
  const lastRequest = useRef(0);
  const empty = !body.trim() && shots.images.length === 0;

  const load = useCallback(() => {
    const request = (lastRequest.current += 1);
    return fetchComments(taskId).then((fresh) => {
      if (request !== lastRequest.current) return;
      setComments(fresh);
      setFailed(false);
    }, () => { if (request === lastRequest.current) setFailed(true); });
  }, [taskId]);

  useEffect(() => {
    void load();
    const onVisible = () => { if (document.visibilityState === 'visible') void load(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [load]);

  // Свежее — внизу, рядом с полем ответа
  const count = comments?.length ?? 0;
  useEffect(() => { if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight; }, [count]);

  const send = async () => {
    if (busy || shots.uploading) return;
    if (empty) { fieldRef.current.focus(); return; }
    setBusy(true);
    setSentNote(false);
    setError('');
    try {
      const sent = await addComment(taskId, body.trim(), shots.images);
      if (comments) {
        lastRequest.current += 1;
        setComments((prev) => [...prev, sent]);
      } else void load();
      onSent();
      setSentNote(true);
      fieldRef.current?.focus();
    } catch {
      onFailed();
      setError('Не\u00A0удалось отправить. Текст остался в\u00A0поле, попробуйте ещё раз.');
    }
    setBusy(false);
  };

  const note = !empty ? 'Комментарий ещё не\u00A0отправлен.' : sentNote && 'Комментарий отправлен.';

  return (
    <section className={styles.talk} aria-labelledby="dev-task-talk">
      <h3 id="dev-task-talk">Обсуждение</h3>
      <div ref={listRef} className={styles.talkList} tabIndex={-1}>
        {!comments && !failed && <p className={styles.hint} role="status">Загружаем комментарии…</p>}
        {comments?.length === 0 && <p className={styles.hint}>Комментариев пока нет.</p>}
        {comments?.length > 0 && (
          <ul className={styles.comments}>
            {comments.map((comment) => (
              <Comment
                key={comment.id}
                comment={comment}
                author={names.get(comment.author_id) ?? 'Бывший участник'}
                own={comment.author_id === me}
                onDeleted={() => {
                  lastRequest.current += 1;
                  listRef.current.focus();
                  setComments((prev) => prev.filter((c) => c.id !== comment.id));
                }}
              />
            ))}
          </ul>
        )}
        {failed && (
          <div className={styles.attach} role="status">
            <span className={styles.hint}>Не&nbsp;удалось загрузить комментарии.</span>
            <button type="button" className={`${ui.btn} ${ui.sm}`} onClick={load}><Icon name="refresh" />Повторить</button>
          </div>
        )}
      </div>
      <ShotZone shots={shots}>
        <textarea
          ref={fieldRef} className={styles.input} rows={3} maxLength={5000} aria-label="Новый комментарий" placeholder="Напишите комментарий"
          value={body} readOnly={busy} onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); void send(); } }}
        />
      </ShotZone>
      <p className={styles.error} role="alert">{error}</p>
      <p className={styles.hint} role="status">{!busy && note}</p>
      <button type="button" className={`${ui.btn} ${empty ? '' : ui.primary}`} disabled={busy || shots.uploading} aria-disabled={empty} onClick={send}>
        <Icon name="send" />{busy ? 'Отправляем…' : 'Отправить'}
      </button>
    </section>
  );
}
