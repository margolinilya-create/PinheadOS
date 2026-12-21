import { useEffect, useRef, useState } from 'react';
import { createTask, updateTask } from './boardApi';
import { COLUMNS, EMPTY_DRAFT, PRIORITY_LABELS } from './boardModel';
import styles from './DevBoard.module.css';

const FIELDS = Object.keys(EMPTY_DRAFT);

/** Создание и правка задачи. После ошибки введённое остаётся в форме */
export function TaskDialog({ task, members, projects, onClose, onSaved }) {
  const dialogRef = useRef(null);
  const [initial] = useState(() => (task ? Object.fromEntries(FIELDS.map((k) => [k, task[k]])) : EMPTY_DRAFT));
  const [draft, setDraft] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const changed = Object.fromEntries(FIELDS.filter((k) => draft[k] !== initial[k]).map((k) => [k, draft[k]]));
  const dirty = Object.keys(changed).length > 0;
  const set = (key) => (e) => setDraft((prev) => ({ ...prev, [key]: e.target.value }));
  const setNullable = (key) => (e) => setDraft((prev) => ({ ...prev, [key]: e.target.value || null }));

  useEffect(() => { dialogRef.current?.showModal(); }, []);

  const run = async (action) => {
    setBusy(true);
    setError('');
    try {
      await action();
      onSaved();
    } catch {
      setError('Не\u00A0удалось сохранить. Введённое осталось в\u00A0форме, попробуйте ещё раз.');
      setBusy(false);
    }
  };

  const submit = (e) => {
    e.preventDefault();
    if (busy) return;
    if (!draft.title.trim()) {
      setError('Укажите название задачи.');
      dialogRef.current?.querySelector('[name=title]')?.focus();
      return;
    }
    const trimmed = (fields) => Object.fromEntries(
      Object.entries(fields).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v]),
    );
    if (!task) void run(() => createTask(trimmed(draft)));
    else if (dirty) void run(() => updateTask(task.id, trimmed(changed)));
    else onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby="dev-task-title"
      onClose={onClose}
      // Escape не закрывает форму с несохранёнными правками
      onKeyDown={(e) => { if (e.key === 'Escape' && (dirty || busy)) e.preventDefault(); }}
    >
      <form onSubmit={submit} noValidate>
        <h2 id="dev-task-title" className={styles.dialogTitle}>{task ? 'Задача' : 'Новая задача'}</h2>
        <label className={styles.field}>
          <span>Название</span>
          <input
            name="title" value={draft.title} maxLength={200} onChange={set('title')} autoFocus
            aria-invalid={!!error && !draft.title.trim()} aria-describedby={error ? 'dev-task-error' : undefined}
          />
        </label>
        <label className={styles.field}>
          <span>Описание</span>
          <textarea value={draft.description} rows={5} maxLength={5000} onChange={set('description')} />
        </label>
        <div className={styles.fieldRow}>
          {!task && (
            <label className={styles.field}>
              <span>Колонка</span>
              <select value={draft.status} onChange={set('status')}>
                {COLUMNS.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </select>
            </label>
          )}
          <label className={styles.field}>
            <span>Приоритет</span>
            <select value={draft.priority} onChange={set('priority')}>
              {Object.entries(PRIORITY_LABELS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>
          <label className={styles.field}>
            <span>Срок</span>
            <input type="date" value={draft.due_on ?? ''} onChange={setNullable('due_on')} />
          </label>
          <label className={styles.field}>
            <span>Ответственный</span>
            <select value={draft.assignee_id ?? ''} onChange={setNullable('assignee_id')}>
              <option value="">Не&nbsp;назначен</option>
              {members.map((m) => <option key={m.user_id} value={m.user_id}>{m.name}</option>)}
            </select>
          </label>
          <label className={styles.field}>
            <span>Проект</span>
            <input value={draft.project} maxLength={60} list="dev-board-projects" onChange={set('project')} />
          </label>
          <datalist id="dev-board-projects">
            {projects.map((p) => <option key={p} value={p} />)}
          </datalist>
        </div>
        <p id="dev-task-error" className={styles.error} role="alert">{error}</p>
        <div className={styles.dialogActions}>
          <button type="submit" className={styles.primary} disabled={busy}>{busy ? 'Сохраняем…' : 'Сохранить'}</button>
          <button type="button" className={styles.secondary} disabled={busy} onClick={onClose}>Отмена</button>
          {task && (
            <button
              type="button" className={`${styles.secondary} ${styles.archiveBtn}`} disabled={busy || dirty}
              title={dirty ? 'Сначала сохраните правки' : undefined}
              onClick={() => run(() => updateTask(task.id, { archived_at: new Date().toISOString() }))}
            >
              В&nbsp;архив
            </button>
          )}
        </div>
      </form>
    </dialog>
  );
}
