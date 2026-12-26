import { useId, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { toast } from '../store/useToastStore';
import { Dialog } from '../ui/Drawer';
import kit from '../ui/kit.module.css';
import ui from '../ui/theme.module.css';
import styles from './dialogs.module.css';

/** Сообщение о проблеме становится задачей на доске разработки вместе с адресом экрана */
export function IssueDialog({ onClose }) {
  const id = useId();
  const { pathname, search } = useLocation();
  const where = `${pathname}${search}`;
  const title = useRef(null);
  const [draft, setDraft] = useState({ title: '', details: '' });
  const [error, setError] = useState('');
  const [state, setState] = useState('idle');
  const busy = state === 'busy';

  const submit = async (e, close) => {
    e.preventDefault();
    if (busy) return;
    if (!draft.title.trim()) {
      setError('Напишите, что\u00a0случилось');
      title.current.focus();
      return;
    }
    setState('busy');
    try {
      // Код доски нужен только здесь
      const [{ createTask }, { EMPTY_DRAFT }] = await Promise.all([import('../devboard/boardApi'), import('../devboard/boardModel')]);
      await createTask({
        ...EMPTY_DRAFT,
        kind: 'bug',
        title: draft.title.trim(),
        description: [draft.details.trim(), `Экран: ${where}`].filter(Boolean).join('\n\n'),
      });
    } catch (cause) {
      console.error('issue', cause);
      setState('failed');
      return;
    }
    toast.success('Задача добавлена на доску');
    close(true);
  };

  return (
    <Dialog title="Сообщить о&nbsp;проблеме" form locked={busy} onClose={onClose}>
      {(close) => (
        <form className={styles.form} noValidate onSubmit={(e) => submit(e, close)}>
          <label className={kit.field}>
            Что случилось
            <input
              ref={title} className={kit.input} maxLength={200} autoFocus value={draft.title}
              aria-invalid={Boolean(error)} aria-describedby={error ? id : undefined}
              onChange={(e) => { setDraft({ ...draft, title: e.target.value }); setError(''); }}
            />
            {error && <span id={id} className={kit.fieldError}>{error}</span>}
          </label>
          <label className={kit.field}>
            Подробности, необязательно
            <textarea className={kit.input} maxLength={4000} placeholder="Что нажали и что ожидали увидеть" value={draft.details} onChange={(e) => setDraft({ ...draft, details: e.target.value })} />
          </label>
          <p className={kit.note}>Адрес экрана добавим сами. Задача появится на&nbsp;доске разработки.</p>
          {state === 'failed' && <p role="alert" className={`${kit.note} ${kit.noteErr}`}>Не&nbsp;удалось отправить. Текст на&nbsp;месте, попробуйте ещё раз.</p>}
          <div className={styles.answers}>
            <button type="button" className={ui.btn} disabled={busy} onClick={close}>Отмена</button>
            <button type="submit" className={`${ui.btn} ${ui.primary}`} disabled={busy}>{busy ? 'Отправляем…' : 'Отправить'}</button>
          </div>
        </form>
      )}
    </Dialog>
  );
}
