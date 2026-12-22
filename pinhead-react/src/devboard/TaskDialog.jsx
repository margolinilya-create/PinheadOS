import { useEffect, useRef, useState } from 'react';
import { createTask, updateTask } from './boardApi';
import { COLUMNS, EMPTY_DRAFT, PRIORITY_LABELS } from './boardModel';
import { growIn, shrinkOut } from './growFrom';
import { Icon } from './Icon';
import styles from './DevBoard.module.css';
import ui from './theme.module.css';

const FIELDS = Object.keys(EMPTY_DRAFT);

/**
 * Создание и правка задачи: окно вырастает из `opener` и сжимается в него.
 * После ошибки введённое остаётся в форме.
 */
export function TaskDialog({ task, opener, members, projects, onClose, onSaved }) {
  const dialogRef = useRef(null);
  const titleRef = useRef(null);
  const closing = useRef(false);
  const [initial] = useState(() => (task ? Object.fromEntries(FIELDS.map((k) => [k, task[k]])) : EMPTY_DRAFT));
  const [draft, setDraft] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [titleMissing, setTitleMissing] = useState(false);
  const changed = Object.fromEntries(FIELDS.filter((k) => draft[k] !== initial[k]).map((k) => [k, draft[k]]));
  const dirty = Object.keys(changed).length > 0;
  const set = (key) => (e) => setDraft((prev) => ({ ...prev, [key]: e.target.value }));
  const setNullable = (key, value) => setDraft((prev) => ({ ...prev, [key]: value || null }));

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    titleRef.current.focus();
    growIn(dialog, opener);
    return () => dialog.close();
  }, [opener]);

  const leave = async (then) => {
    if (closing.current) return;
    closing.current = true;
    await shrinkOut(dialogRef.current, opener);
    // Закрываем до размонтирования: тогда браузер сам вернёт фокус на карточку или кнопку
    dialogRef.current?.close();
    then();
  };

  const run = async (action) => {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch {
      setError('Не\u00A0удалось сохранить. Введённое осталось в\u00A0форме, попробуйте ещё раз.');
      setBusy(false);
      return;
    }
    await leave(onSaved);
  };

  const submit = (e) => {
    e.preventDefault();
    if (busy) return;
    if (!draft.title.trim()) {
      setTitleMissing(true);
      titleRef.current.focus();
      return;
    }
    const trimmed = (fields) => Object.fromEntries(
      Object.entries(fields).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v]),
    );
    if (!task) void run(() => createTask(trimmed(draft)));
    else if (dirty) void run(() => updateTask(task.id, trimmed(changed)));
    else void leave(onClose);
  };

  const titleError = titleMissing && !draft.title.trim() ? 'Укажите название задачи.' : '';
  const onKeyDown = (e) => {
    if (e.key !== 'Escape') return;
    // Escape не закрывает форму с несохранёнными правками, клик мимо не закрывает её вовсе
    e.preventDefault();
    if (!dirty && !busy) void leave(onClose);
  };

  return (
    <dialog ref={dialogRef} className={styles.dialog} aria-labelledby="dev-task-title" onKeyDown={onKeyDown} onCancel={(e) => e.preventDefault()}>
      <form className={styles.form} onSubmit={submit} noValidate>
        <h2 id="dev-task-title">{task ? 'Задача' : 'Новая задача'}</h2>
        <div className={styles.field}>
          <label htmlFor="dev-task-name">Название <span aria-hidden="true">*</span></label>
          <input
            ref={titleRef} id="dev-task-name" className={styles.input} type="text" required maxLength={200}
            value={draft.title} onChange={set('title')} aria-invalid={!!titleError} aria-describedby="dev-task-name-error"
          />
          <span id="dev-task-name-error" className={styles.error}>{titleError}</span>
        </div>
        <label className={styles.field}>
          Описание
          <textarea className={styles.input} rows={4} maxLength={5000} value={draft.description} onChange={set('description')} />
        </label>
        <div className={styles.fields}>
          {!task && (
            <label className={styles.field}>
              Колонка
              <span className={styles.select}>
                <select className={styles.input} value={draft.status} onChange={set('status')}>
                  {COLUMNS.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                </select>
                <Icon name="chevronDown" />
              </span>
            </label>
          )}
          <label className={styles.field}>
            Приоритет
            <span className={styles.select}>
              <select className={styles.input} value={draft.priority} onChange={set('priority')}>
                {Object.entries(PRIORITY_LABELS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
              </select>
              <Icon name="chevronDown" />
            </span>
          </label>
          <label className={styles.field}>
            Срок
            <input className={styles.input} type="date" value={draft.due_on ?? ''} onChange={(e) => setNullable('due_on', e.target.value)} />
          </label>
          <label className={styles.field}>
            Ответственный
            <span className={styles.select}>
              <select className={styles.input} value={draft.assignee_id ?? ''} onChange={(e) => setNullable('assignee_id', e.target.value)}>
                <option value="">Не&nbsp;назначен</option>
                {members.map((m) => <option key={m.user_id} value={m.user_id}>{m.name}</option>)}
              </select>
              <Icon name="chevronDown" />
            </span>
          </label>
          <label className={styles.field}>
            Проект
            <input className={styles.input} type="text" value={draft.project} maxLength={60} list="dev-board-projects" onChange={set('project')} />
          </label>
          <datalist id="dev-board-projects">
            {projects.map((p) => <option key={p} value={p} />)}
          </datalist>
        </div>
        <p className={styles.error} role="alert">{error}</p>
        <div className={styles.dialogFoot}>
          {task && (
            <button
              type="button" className={ui.btn} disabled={busy} aria-disabled={dirty}
              title={dirty ? 'Сначала сохраните правки' : undefined}
              onClick={dirty ? undefined : () => run(() => updateTask(task.id, { archived_at: new Date().toISOString() }))}
            >
              <Icon name="archive" />В&nbsp;архив
            </button>
          )}
          <button type="button" className={ui.btn} disabled={busy} onClick={() => leave(onClose)}>Отмена</button>
          <button type="submit" className={`${ui.btn} ${ui.primary}`} disabled={busy}>{busy ? 'Сохраняем…' : 'Сохранить'}</button>
        </div>
      </form>
    </dialog>
  );
}
