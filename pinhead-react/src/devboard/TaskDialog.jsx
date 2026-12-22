import { useEffect, useRef, useState } from 'react';
import { toast } from '../store/useToastStore';
import { createTask, removeShots, updateTask } from './boardApi';
import { COLUMNS, EMPTY_DRAFT, PRIORITY_LABELS, formatMoment } from './boardModel';
import { Discussion } from './Discussion';
import { growIn, shrinkOut } from './growFrom';
import { Icon } from './Icon';
import { LinkedText } from './LinkedText';
import { ShotZone } from './Shots';
import { useShots } from './useShots';
import styles from './TaskDialog.module.css';
import ui from './theme.module.css';

const FIELDS = Object.keys(EMPTY_DRAFT);

function CopyLink() {
  const [note, setNote] = useState('');
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setNote('Ссылка скопирована');
    } catch {
      setNote('Скопируйте ссылку из\u00A0адресной строки');
    }
  };
  return (
    <button type="button" className={`${ui.btn} ${ui.sm}`} onClick={copy}>
      <Icon name="link" /><span aria-live="polite">{note || 'Скопировать ссылку'}</span>
    </button>
  );
}

/**
 * Создание и правка задачи: окно вырастает из `opener` и сжимается в него.
 * После ошибки введённое остаётся в форме. У созданной задачи рядом с формой —
 * обсуждение, комментарии отправляются отдельно от «Сохранить».
 */
export function TaskDialog({ task, me, opener, members, projects, onClose }) {
  const dialogRef = useRef(null);
  const titleRef = useRef(null);
  const commentRef = useRef(null);
  const closing = useRef(false);
  // Ответ мог потеряться уже после записи: тогда файлы нужны сохранённой строке
  const keepFiles = useRef(false);
  const isNew = !task;
  const [initial] = useState(() => (task ? Object.fromEntries(FIELDS.map((k) => [k, task[k]])) : EMPTY_DRAFT));
  const [draft, setDraft] = useState(initial);
  const [editingText, setEditingText] = useState(!initial.description);
  const [comment, setComment] = useState('');
  const [commentImages, setCommentImages] = useState([]);
  const [busy, setBusy] = useState(false);
  // Пока комментарий уходит, окно не закрыть: «Отмена» удалила бы его скриншоты
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [titleMissing, setTitleMissing] = useState(false);
  const changed = Object.fromEntries(FIELDS.filter((k) => draft[k] !== initial[k]).map((k) => [k, draft[k]]));
  const dirty = Object.keys(changed).length > 0;
  const set = (key) => (e) => setDraft((prev) => ({ ...prev, [key]: e.target.value }));
  const setNullable = (key, value) => setDraft((prev) => ({ ...prev, [key]: value || null }));
  const shots = useShots(draft.images, (update) => setDraft((prev) => ({ ...prev, images: update(prev.images) })), { closing, saved: initial.images, frozen: busy });
  const commentShots = useShots(commentImages, setCommentImages, { closing, frozen: sending });
  const unsent = !!comment.trim() || commentImages.length > 0 || commentShots.uploading;
  const locked = dirty || unsent || shots.uploading;
  const names = new Map(members.map((m) => [m.user_id, m.name]));

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    // Готовую задачу чаще открывают прочитать: на телефоне клавиатура закрыла бы её
    if (isNew) titleRef.current.focus();
    growIn(dialog, opener);
    return () => dialog.close();
  }, [opener, isNew]);

  const leave = async () => {
    if (closing.current) return;
    closing.current = true;
    await shrinkOut(dialogRef.current, opener);
    // Закрываем до размонтирования: тогда браузер сам вернёт фокус на карточку или кнопку
    dialogRef.current?.close();
    onClose();
  };

  const cancel = () => {
    if (!keepFiles.current) void removeShots([...draft.images.filter((path) => !initial.images.includes(path)), ...commentImages]);
    void leave();
  };

  const run = async (action) => {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch {
      keepFiles.current = true;
      setError('Не\u00A0удалось сохранить. Введённое осталось в\u00A0форме, попробуйте ещё раз.');
      setBusy(false);
      return;
    }
    await leave();
  };

  const submit = (e) => {
    e.preventDefault();
    if (busy || sending || shots.uploading) return;
    if (!draft.title.trim()) {
      setTitleMissing(true);
      titleRef.current.focus();
      return;
    }
    if (unsent) {
      setError('Комментарий не\u00A0отправлен. Отправьте его или очистите поле.');
      commentRef.current.focus();
      return;
    }
    const trimmed = (fields) => Object.fromEntries(
      Object.entries(fields).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v]),
    );
    if (!task) {
      void run(async () => {
        await createTask(trimmed(draft));
        toast.success('Задача добавлена');
      });
    } else if (dirty) {
      void run(async () => {
        await updateTask(task.id, trimmed(changed));
        toast.success('Задача сохранена');
        void removeShots(initial.images.filter((path) => !draft.images.includes(path)));
      });
    } else void leave();
  };

  const titleError = titleMissing && !draft.title.trim() ? 'Укажите название задачи.' : '';
  // Escape не закрывает окно с несохранённым, клик мимо не закрывает его вовсе
  const onEscape = (e) => {
    e.preventDefault();
    if (!locked && !busy) void leave();
  };
  // Второй Escape подряд браузер исполняет сам, не спрашивая: возвращаем окно
  const onNativeClose = () => {
    if (!closing.current && !dialogRef.current?.open) dialogRef.current?.showModal();
  };
  const ignoreFile = (e) => { if (e.dataTransfer.types.includes('Files')) e.preventDefault(); };

  return (
    <dialog
      ref={dialogRef} className={`${styles.dialog} ${task ? styles.wide : ''}`} aria-labelledby="dev-task-title"
      onKeyDown={(e) => { if (e.key === 'Escape') onEscape(e); }} onCancel={onEscape} onClose={onNativeClose}
      // Файл, брошенный мимо поля, браузер открыл бы вместо доски
      onDragOver={ignoreFile} onDrop={ignoreFile}
    >
      <div className={styles.columns}>
        <form className={styles.form} onSubmit={submit} noValidate>
          <div className={styles.dialogHead}>
            <h2 id="dev-task-title">{task ? 'Задача' : 'Новая задача'}</h2>
            {task && <CopyLink />}
            {task && (
              <p className={styles.hint}>
                {names.has(task.created_by) ? `Автор: ${names.get(task.created_by)}, ` : 'Создана '}{formatMoment(task.created_at)}
              </p>
            )}
          </div>
          <div className={styles.field}>
            <label htmlFor="dev-task-name">Название <span aria-hidden="true">*</span></label>
            <input
              ref={titleRef} id="dev-task-name" className={styles.input} type="text" required maxLength={200}
              value={draft.title} onChange={set('title')} aria-invalid={!!titleError} aria-describedby="dev-task-name-error"
            />
            <span id="dev-task-name-error" className={styles.error}>{titleError}</span>
          </div>
          <div className={styles.field}>
            <span className={styles.labelRow}>
              <label htmlFor="dev-task-text">Описание</label>
              {!editingText && <button type="button" className={styles.textBtn} onClick={() => setEditingText(true)}>Изменить</button>}
            </span>
            <ShotZone shots={shots}>
              {editingText
                ? <textarea id="dev-task-text" className={styles.input} rows={4} maxLength={5000} autoFocus={!!initial.description} value={draft.description} onChange={set('description')} />
                : <LinkedText text={draft.description} />}
            </ShotZone>
          </div>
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
          {task && <p className={styles.hint} role="status">{dirty ? 'Изменения ещё не\u00A0сохранены.' : 'Все изменения сохранены.'}</p>}
          <div className={styles.dialogFoot}>
            {task && (
              <button
                type="button" className={ui.btn} disabled={busy} aria-disabled={locked}
                title={locked ? 'Сначала сохраните правки и\u00A0отправьте комментарий' : undefined}
                onClick={locked ? undefined : () => run(() => updateTask(task.id, { archived_at: task.archived_at ? null : new Date().toISOString() }))}
              >
                {task.archived_at ? <><Icon name="undo" />Вернуть на&nbsp;доску</> : <><Icon name="archive" />В&nbsp;архив</>}
              </button>
            )}
            <button type="button" className={ui.btn} disabled={busy || sending} onClick={cancel}>{task && !locked ? 'Закрыть' : 'Отмена'}</button>
            <button type="submit" className={`${ui.btn} ${dirty || !task ? ui.primary : ''}`} disabled={busy || sending || shots.uploading}>{busy ? 'Сохраняем…' : 'Сохранить'}</button>
          </div>
        </form>
        {task && (
          <Discussion
            taskId={task.id} me={me} names={names} fieldRef={commentRef}
            body={comment} setBody={setComment} shots={commentShots} busy={sending} setBusy={setSending}
            onSent={() => { setComment(''); setCommentImages([]); setError(''); }}
            onFailed={() => { keepFiles.current = true; }}
          />
        )}
      </div>
    </dialog>
  );
}
