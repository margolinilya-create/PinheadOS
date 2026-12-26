import { useEffect, useRef, useState } from 'react';
import { toast } from '../store/useToastStore';
import { removeShots, updateTask } from './boardApi';
import { EMPTY_DRAFT, MAX_SHOTS, formatMoment, taskNumber } from './boardModel';
import { CommentForm, CommentList } from './Discussion';
import { Icon } from '../ui/Icon';
import { LinkedText } from './LinkedText';
import { Panel } from './Panel';
import { ReviewBlock } from './ReviewBlock';
import { ShotZone } from './Shots';
import { GrowText, TaskFields } from './TaskFields';
import { TaskHistory } from './TaskHistory';
import { useAutosave } from './useAutosave';
import { useComments } from './useComments';
import { usePanel } from './usePanel';
import { useShots } from './useShots';
import styles from './TaskPanel.module.css';
import ui from '../ui/theme.module.css';

/** Этап меняет перенос: место внутри него считает база */
const FIELDS = [...Object.keys(EMPTY_DRAFT).filter((key) => key !== 'status'), 'reviewer_id'];

const LEAVE_QUESTIONS = {
  comment: { text: 'Комментарий не\u00A0отправлен.', button: 'Закрыть без него' },
  reason: { text: 'Причина возврата не\u00A0отправлена.', button: 'Закрыть без неё' },
  upload: { text: 'Скриншот ещё загружается.', button: 'Закрыть без него' },
  save: { text: 'Правки не\u00A0сохранены.', button: 'Закрыть без них' },
};

function SaveState({ state, onRetry }) {
  return (
    <span className={styles.saveState}>
      <span role="status" className={state === 'failed' ? styles.error : ''}>
        {state === 'saved' && <><Icon name="check" className={styles.savedMark} />Сохранено</>}
        {state === 'saving' && 'Сохраняем…'}
        {state === 'failed' && <>Не&nbsp;удалось сохранить</>}
      </span>
      {state === 'failed' && <button type="button" className={styles.textBtn} onClick={onRetry}>Повторить</button>}
    </span>
  );
}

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
    <>
      <span className={styles.hint} role="status">{note}</span>
      <button type="button" className={styles.iconBtn} aria-label="Скопировать ссылку" title="Скопировать ссылку" onClick={copy} onBlur={() => setNote('')}>
        <Icon name="link" />
      </button>
    </>
  );
}

function Description({ value, onChange }) {
  const [editing, setEditing] = useState(false);
  if (editing) {
    return (
      <GrowText
        className={styles.textField} autoFocus aria-label="Описание" maxLength={5000} value={value} onChange={(e) => onChange(e.target.value)}
        onFocus={(e) => e.target.setSelectionRange(value.length, value.length)} onBlur={() => setEditing(false)}
      />
    );
  }
  if (!value.trim()) {
    return <button type="button" className={styles.addText} onClick={() => setEditing(true)}>Добавить описание</button>;
  }
  // Нажатие по ссылке открывает её, выделение текста остаётся выделением
  const onClick = (e) => { if (!e.target.closest('a, button') && !window.getSelection().toString()) setEditing(true); };
  return (
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- для клавиатуры есть кнопка «Изменить описание»
    <div className={styles.description} onClick={onClick}>
      <LinkedText text={value} />
      <button type="button" className={styles.textBtn} onClick={() => setEditing(true)}>Изменить<span className={styles.srOnly}> описание</span></button>
    </div>
  );
}

/** Готовая задача: правки сохраняются сами, комментарий уходит по кнопке */
export function TaskPanel({ task, me, opener, members, names, projects, onMove, onSaved, onClose }) {
  const panel = usePanel(opener, onClose);
  const bodyRef = useRef(null);
  const commentRef = useRef(null);
  // Ответ мог потеряться уже после записи: тогда файлы нужны сохранённой строке
  const keepFiles = useRef(false);
  const [initial] = useState(() => Object.fromEntries(FIELDS.map((key) => [key, task[key]])));
  const { draft, state, change, settle, flush, discard } = useAutosave(task.id, initial, onSaved);
  // Файлы убранных скриншотов живут до закрытия панели: до него их можно вернуть
  const [removed, setRemoved] = useState([]);
  const [comment, setComment] = useState('');
  const [commentImages, setCommentImages] = useState([]);
  const [reason, setReason] = useState('');
  const [sending, setSending] = useState(false);
  const [moving, setMoving] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [question, setQuestion] = useState(null);
  const [error, setError] = useState('');
  const shots = useShots(draft.images, (update) => change((prev) => ({ images: update(prev.images) })), {
    closing: panel.closing, discard: (path) => setRemoved((prev) => [...prev, path]),
  });
  const commentShots = useShots(commentImages, setCommentImages, { closing: panel.closing, frozen: sending });
  const comments = useComments(task.id);
  const unsent = !!comment.trim() || commentImages.length > 0 || commentShots.uploading;
  const unsentReason = !!reason.trim();
  // Задача ушла с проверки мимо кнопок: поля причины больше нет, начатое — в комментарий
  if (unsentReason && (task.status !== 'review' || task.archived_at)) {
    setComment([comment.trim(), reason.trim()].filter(Boolean).join('\n\n'));
    setReason('');
  }
  const atRisk = unsent || unsentReason || shots.uploading || state !== 'saved';
  // Вопрос снимается сам, когда терять уже нечего
  const asking = question && { comment: unsent, reason: unsentReason, upload: shots.uploading, save: state === 'failed' }[question.reason] ? question : null;

  useEffect(() => {
    if (!atRisk) return undefined;
    const warn = (e) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [atRisk]);

  /** Сохранить и закрыть; `action` — что сделать напоследок, `accepted` — с какой потерей согласились */
  const close = async (action, accepted = []) => {
    if (leaving || sending) return;
    const lost = [unsent && 'comment', unsentReason && 'reason', shots.uploading && 'upload'].find((reason) => reason && !accepted.includes(reason));
    if (lost) {
      setQuestion({ reason: lost, action, accepted });
      return;
    }
    setLeaving(true);
    setError('');
    const saved = await flush();
    if (!saved && !accepted.includes('save')) {
      setQuestion({ reason: 'save', action, accepted });
      setLeaving(false);
      return;
    }
    try {
      await action?.();
    } catch {
      setError('Не\u00A0удалось. Попробуйте ещё раз.');
      setLeaving(false);
      return;
    }
    if (saved) void removeShots(removed);
    else discard();
    if (!keepFiles.current) void removeShots(commentImages);
    await panel.leave();
  };

  const toggleArchive = async () => {
    await updateTask(task.id, { archived_at: task.archived_at ? null : new Date().toISOString() });
    toast.success(task.archived_at ? 'Задача снова на\u00A0доске' : 'Задача в\u00A0архиве');
  };
  const moveTo = async (status) => {
    setError('');
    setMoving(true);
    if (!await onMove(status)) setError('Не\u00A0удалось сменить этап. Попробуйте ещё раз.');
    setMoving(false);
  };
  const onReviewed = async (kind) => {
    if (kind === 'return') {
      setReason('');
      void comments.load();
    }
    await onSaved();
  };
  /** Этап сменил кто-то другой: блока проверки больше нет, написанное не теряем */
  const onStaleReview = async () => {
    const lost = reason.trim();
    if (lost) setComment((prev) => [prev.trim(), lost].filter(Boolean).join('\n\n'));
    setReason('');
    await onSaved();
    return lost ? 'Этап уже изменили. Причину перенесли в\u00A0комментарий.' : 'Этап уже изменили. Обновили задачу.';
  };
  const restoreShot = () => {
    const path = removed.at(-1);
    setRemoved((prev) => prev.slice(0, -1));
    change((prev) => ({ images: [...prev.images, path] }));
  };
  const archiveLabel = task.archived_at ? 'Вернуть на\u00A0доску' : 'В\u00A0архив';

  return (
    <Panel panel={panel} label="Задача" onDismiss={() => close()} dismissOutside>
      <div className={styles.sheet}>
        <div className={styles.head}>
          <SaveState state={moving && state === 'saved' ? 'saving' : state} onRetry={flush} />
          <CopyLink />
          <button type="button" className={styles.iconBtn} aria-label={archiveLabel} title={archiveLabel} disabled={leaving || sending} onClick={() => close(toggleArchive)}>
            <Icon name={task.archived_at ? 'undo' : 'archive'} />
          </button>
          <button type="button" className={styles.iconBtn} aria-label="Закрыть" title="Закрыть" disabled={leaving || sending} onClick={() => close()}><Icon name="x" /></button>
        </div>
        <div ref={bodyRef} className={styles.body}>
          <p className={styles.number}>{taskNumber(task)}</p>
          <GrowText
            className={styles.title} aria-label="Название" maxLength={200} value={draft.title}
            onChange={(e) => change(() => ({ title: e.target.value.replace(/\n/g, ' ') }))} onBlur={() => settle('title')}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }}
          />
          <TaskFields
            values={{ ...draft, status: task.status }} members={members} names={names} projects={projects}
            onChange={(patch) => change(() => patch)} onStatus={task.archived_at ? undefined : moveTo} onBlur={settle}
          />
          <ReviewBlock task={task} reason={reason} setReason={setReason} onDone={onReviewed} onStale={onStaleReview} />
          <ShotZone shots={shots}>
            <Description value={draft.description} onChange={(description) => change(() => ({ description }))} />
          </ShotZone>
          {removed.length > 0 && draft.images.length < MAX_SHOTS && (
            <p className={styles.hint} role="status">Скриншот убран. <button type="button" className={styles.textBtn} onClick={restoreShot}>Вернуть</button></p>
          )}
          <p className={styles.hint}>
            {names.has(task.created_by) ? `Автор: ${names.get(task.created_by)}, ` : 'Создана '}{formatMoment(task.created_at)}
          </p>
          {task.reported_screen && (
            <p className={`${styles.hint} ${styles.origin}`}>Экран: {task.reported_screen}{task.reported_build && `, версия ${task.reported_build}`}</p>
          )}
          <CommentList comments={comments} me={me} names={names} />
          <TaskHistory task={task} names={names} />
        </div>
        <div className={styles.foot}>
          <p className={styles.error} role="alert">{error}</p>
          {asking && (
            <div className={styles.question} role="alert">
              <span>{LEAVE_QUESTIONS[asking.reason].text}</span>
              <button type="button" className={`${ui.btn} ${ui.sm}`} onClick={() => close(asking.action, [...asking.accepted, asking.reason])}>
                {LEAVE_QUESTIONS[asking.reason].button}
              </button>
            </div>
          )}
          <CommentForm
            taskId={task.id} fieldRef={commentRef} first={comments.list?.length === 0}
            body={comment} setBody={setComment} shots={commentShots} busy={sending} setBusy={setSending}
            onSent={(sent) => {
              comments.add(sent);
              setComment('');
              setCommentImages([]);
              // Свежее — внизу, рядом с полем ответа
              requestAnimationFrame(() => bodyRef.current?.scrollTo({ top: bodyRef.current.scrollHeight }));
            }}
            onFailed={() => { keepFiles.current = true; }}
          />
        </div>
      </div>
    </Panel>
  );
}
