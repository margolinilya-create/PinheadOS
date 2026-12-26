import { useRef, useState } from 'react';
import { toast } from '../store/useToastStore';
import { createTask, removeShots } from './boardApi';
import { EMPTY_DRAFT } from './boardModel';
import { Icon } from '../ui/Icon';
import { Panel } from './Panel';
import { ShotZone } from './Shots';
import { GrowText, TaskFields } from './TaskFields';
import { usePanel } from './usePanel';
import { useShots } from './useShots';
import styles from './TaskPanel.module.css';
import ui from '../ui/theme.module.css';

/** Новая задача: появляется на доске только по кнопке. После ошибки введённое остаётся */
export function NewTaskPanel({ opener, me, members, projects, onClose }) {
  const panel = usePanel(opener, onClose);
  const titleRef = useRef(null);
  // Ответ мог потеряться уже после записи: тогда файлы нужны сохранённой строке
  const keepFiles = useRef(false);
  const [draft, setDraft] = useState({ ...EMPTY_DRAFT, reviewer_id: me ?? null });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [titleMissing, setTitleMissing] = useState(false);
  const change = (patch) => setDraft((prev) => ({ ...prev, ...patch }));
  const shots = useShots(draft.images, (update) => setDraft((prev) => ({ ...prev, images: update(prev.images) })), { closing: panel.closing, frozen: busy });
  const dirty = shots.uploading || Object.keys(EMPTY_DRAFT).some((key) => draft[key] !== EMPTY_DRAFT[key]);

  const cancel = () => {
    if (busy) return;
    if (!keepFiles.current) void removeShots(draft.images);
    void panel.leave();
  };
  const submit = async (e) => {
    e.preventDefault();
    if (busy || shots.uploading) return;
    if (!draft.title.trim()) {
      setTitleMissing(true);
      titleRef.current.focus();
      return;
    }
    setBusy(true);
    setError('');
    try {
      await createTask({ ...draft, title: draft.title.trim(), description: draft.description.trim(), project: draft.project.trim() });
    } catch {
      keepFiles.current = true;
      setError('Не\u00A0удалось добавить. Введённое осталось в\u00A0панели, попробуйте ещё раз.');
      setBusy(false);
      return;
    }
    toast.success('Задача добавлена');
    await panel.leave();
  };
  const titleError = titleMissing && !draft.title.trim() ? 'Укажите название задачи.' : '';

  return (
    // Escape не закрывает панель с введённым, нажатие мимо не закрывает её вовсе
    <Panel panel={panel} label="Новая задача" onDismiss={() => { if (!dirty) cancel(); }}>
      <form className={styles.sheet} onSubmit={submit} noValidate>
        <div className={styles.head}>
          <h2>Новая задача</h2>
          <button type="button" className={styles.iconBtn} aria-label="Закрыть" title="Закрыть" disabled={busy} onClick={cancel}><Icon name="x" /></button>
        </div>
        <div className={styles.body}>
          <div>
            <GrowText
              ref={titleRef} className={styles.title} data-first="" aria-label="Название" placeholder="Название задачи" maxLength={200} required
              value={draft.title} onChange={(e) => change({ title: e.target.value.replace(/\n/g, ' ') })}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.form.requestSubmit(); } }}
              aria-invalid={!!titleError} aria-describedby="dev-task-name-error"
            />
            <span id="dev-task-name-error" className={styles.error}>{titleError}</span>
          </div>
          <TaskFields values={draft} members={members} projects={projects} onChange={change} onStatus={(status) => change({ status })} />
          <ShotZone shots={shots}>
            <GrowText className={styles.textField} aria-label="Описание" placeholder="Описание" maxLength={5000} value={draft.description} onChange={(e) => change({ description: e.target.value })} />
          </ShotZone>
        </div>
        <div className={styles.foot}>
          <p className={styles.error} role="alert">{error}</p>
          <div className={styles.actions}>
            <button type="button" className={ui.btn} disabled={busy} onClick={cancel}>Отмена</button>
            <button type="submit" className={`${ui.btn} ${ui.primary}`} disabled={busy || shots.uploading}>{busy ? 'Добавляем…' : 'Добавить'}</button>
          </div>
        </div>
      </form>
    </Panel>
  );
}
