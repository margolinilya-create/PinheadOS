import { useRef, useState } from 'react';
import { addComment, deleteComment, removeShots } from './boardApi';
import { formatMoment } from './boardModel';
import { Icon } from '../ui/Icon';
import { LinkedText } from './LinkedText';
import { ShotList, ShotZone } from './Shots';
import { GrowText } from './TaskFields';
import board from './DevBoard.module.css';
import styles from './TaskPanel.module.css';
import ui from '../ui/theme.module.css';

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
      <span className={board.avatar} aria-hidden="true">{author.charAt(0)}</span>
      <div className={styles.commentBody}>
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
      </div>
    </li>
  );
}

export function CommentList({ comments, me, names }) {
  const { list, failed, load, remove } = comments;
  const ref = useRef(null);
  return (
    <section ref={ref} className={list?.length === 0 && !failed ? styles.srOnly : styles.talk} aria-label="Обсуждение" tabIndex={-1}>
      {!list && !failed && <p className={styles.hint} role="status">Загружаем комментарии…</p>}
      {list?.length === 0 && <p>Комментариев пока нет.</p>}
      {list?.length > 0 && (
        <ul className={styles.comments}>
          {list.map((comment) => (
            <Comment
              key={comment.id}
              comment={comment}
              author={names.get(comment.author_id) ?? 'Бывший участник'}
              own={comment.author_id === me}
              onDeleted={() => { ref.current.focus(); remove(comment.id); }}
            />
          ))}
        </ul>
      )}
      {failed && (
        <div className={styles.question} role="status">
          <span>Не&nbsp;удалось загрузить комментарии.</span>
          <button type="button" className={`${ui.btn} ${ui.sm}`} onClick={load}><Icon name="refresh" />Повторить</button>
        </div>
      )}
    </section>
  );
}

/** Ответ внизу панели. Неотправленное хранит панель: она не даст его потерять */
export function CommentForm({ taskId, first, body, setBody, shots, busy, setBusy, onSent, onFailed, fieldRef }) {
  const [error, setError] = useState('');
  const [sentNote, setSentNote] = useState(false);
  const empty = !body.trim() && shots.images.length === 0;

  const send = async () => {
    if (busy || shots.uploading) return;
    if (empty) { fieldRef.current.focus(); return; }
    setBusy(true);
    setSentNote(false);
    setError('');
    try {
      onSent(await addComment(taskId, body.trim(), shots.images));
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
    <>
      <ShotZone
        shots={shots} compact
        action={(
          <button
            type="button" className={`${styles.send} ${empty ? '' : styles.sendReady}`} aria-label={busy ? 'Отправляем…' : 'Отправить'} title="Отправить"
            disabled={busy || shots.uploading} aria-disabled={empty} onClick={send}
          >
            <Icon name="send" />
          </button>
        )}
      >
        <GrowText
          ref={fieldRef} className={styles.reply} maxLength={5000} aria-label="Новый комментарий" placeholder={first ? 'Напишите первый комментарий' : 'Комментарий'}
          value={body} readOnly={busy} onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); void send(); } }}
        />
      </ShotZone>
      <p className={styles.error} role="alert">{error}</p>
      <p className={styles.hint} role="status">{busy ? 'Отправляем…' : note}</p>
    </>
  );
}
