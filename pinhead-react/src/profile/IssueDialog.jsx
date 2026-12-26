import { useEffect, useId, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { askDrop } from '../admin/production/leaveForm';
import { removeShots } from '../devboard/boardApi';
import { KIND_LABELS, formatNumber } from '../devboard/boardModel';
import { MAX_REPORT_SHOTS, ReportLimitError, ReportShotError, sendReport } from '../devboard/reports';
import { ShotZone } from '../devboard/Shots';
import { useShots } from '../devboard/useShots';
import { toast } from '../store/useToastStore';
import { Dialog } from '../ui/Drawer';
import { Seg } from '../ui/kit';
import kit from '../ui/kit.module.css';
import ui from '../ui/theme.module.css';
import { MyReports } from './MyReports';
import styles from './dialogs.module.css';

const KINDS = {
  bug: { label: 'Что случилось', missing: 'Напишите, что\u00a0случилось.', hint: 'Что нажали и\u00a0что ожидали увидеть' },
  idea: { label: 'Что улучшить', missing: 'Напишите, что\u00a0улучшить.', hint: 'Как сейчас и\u00a0как было\u00a0бы удобнее' },
};
const FAILED = 'Не\u00a0удалось отправить. Всё введённое на\u00a0месте, попробуйте ещё раз.';
const LIMIT = 'Слишком много сообщений подряд. Всё введённое на\u00a0месте, отправьте позже.';
const SHOTS = 'Скриншоты больше недоступны. Уберите скриншоты и\u00a0приложите заново, текст на\u00a0месте.';

const failureText = (cause) => {
  if (cause instanceof ReportLimitError) return LIMIT;
  return cause instanceof ReportShotError ? SHOTS : FAILED;
};

/** Сообщение сотрудника становится задачей на доске разработки вместе с адресом экрана и версией сайта */
export function IssueDialog({ onClose }) {
  const id = useId();
  const { pathname, search } = useLocation();
  const title = useRef(null);
  const closing = useRef(false);
  const [tab, setTab] = useState('new');
  const [draft, setDraft] = useState({ title: '', details: '', kind: 'bug' });
  const [images, setImages] = useState([]);
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const shots = useShots(images, setImages, { closing, frozen: busy, max: MAX_REPORT_SHOTS });
  const kind = KINDS[draft.kind];
  const error = missing && !draft.title.trim() ? kind.missing : '';

  // Пока открыт вопрос о закрытии, скриншот может догрузиться: убираем и его
  const uploaded = useRef(images);
  useEffect(() => { uploaded.current = images; }, [images]);

  // Файл, брошенный мимо поля, браузер открыл бы вместо страницы
  useEffect(() => {
    const ignoreFile = (e) => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault(); };
    window.addEventListener('dragover', ignoreFile);
    window.addEventListener('drop', ignoreFile);
    return () => {
      window.removeEventListener('dragover', ignoreFile);
      window.removeEventListener('drop', ignoreFile);
    };
  }, []);

  /** Набранное не стираем без вопроса. Закрыли, не отправив — загруженные файлы никому не нужны */
  const discard = async () => {
    const dirty = draft.title.trim() || draft.details.trim() || images.length > 0 || shots.uploading;
    if (dirty && !await askDrop()) return false;
    closing.current = true;
    void removeShots(uploaded.current);
    return true;
  };

  const submit = async (e, close) => {
    e.preventDefault();
    if (busy || shots.uploading) return;
    if (!draft.title.trim()) {
      setMissing(true);
      title.current.focus();
      return;
    }
    setBusy(true);
    setFailure('');
    try {
      const number = await sendReport({ ...draft, images }, `${pathname}${search}`);
      toast.success(`Сообщение ${formatNumber(number)} отправлено`);
    } catch (cause) {
      console.error('issue', cause);
      setFailure(failureText(cause));
      setBusy(false);
      return;
    }
    close(true);
  };

  return (
    <Dialog title="Сообщить о&nbsp;проблеме" form locked={busy} guard={discard} onClose={onClose}>
      {(close) => (
        <div className={styles.form}>
          <Seg
            label="Раздел окна" value={tab} disabled={busy} onChange={setTab}
            options={[{ value: 'new', label: 'Новое' }, { value: 'mine', label: 'Мои сообщения' }]}
          />
          {tab === 'mine' ? <MyReports /> : (
            <form className={styles.form} noValidate onSubmit={(e) => submit(e, close)}>
              <div className={kit.groups} role="group" aria-label="Тип сообщения">
                {Object.keys(KINDS).map((key) => (
                  <button key={key} type="button" className={kit.group} aria-pressed={draft.kind === key} disabled={busy} onClick={() => setDraft({ ...draft, kind: key })}>{KIND_LABELS[key]}</button>
                ))}
              </div>
              <label className={kit.field}>
                {kind.label}
                <input
                  ref={title} className={kit.input} maxLength={200} autoFocus readOnly={busy} value={draft.title}
                  aria-invalid={Boolean(error)} aria-describedby={error ? id : undefined}
                  onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                />
                {error && <span id={id} className={kit.fieldError}>{error}</span>}
              </label>
              <ShotZone shots={shots}>
                <label className={kit.field}>
                  Подробности, необязательно
                  <textarea className={kit.input} maxLength={4000} readOnly={busy} placeholder={kind.hint} value={draft.details} onChange={(e) => setDraft({ ...draft, details: e.target.value })} />
                </label>
              </ShotZone>
              <p className={kit.note}>Адрес экрана и&nbsp;версию сайта добавим сами.</p>
              {failure && <p role="alert" className={`${kit.note} ${kit.noteErr}`}>{failure}</p>}
              <div className={styles.answers}>
                <button type="button" className={ui.btn} disabled={busy} onClick={close}>Отмена</button>
                <button type="submit" className={`${ui.btn} ${ui.primary}`} disabled={busy || shots.uploading}>{busy ? 'Отправляем…' : 'Отправить'}</button>
              </div>
            </form>
          )}
        </div>
      )}
    </Dialog>
  );
}
