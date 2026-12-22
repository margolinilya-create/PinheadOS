import { useEffect, useRef, useState } from 'react';
import { downloadShot } from './boardApi';
import { SHOT_TYPES } from './boardModel';
import { growIn, shrinkOut } from './growFrom';
import { Icon } from './Icon';
import styles from './TaskDialog.module.css';
import ui from './theme.module.css';

/** Скриншот крупно: своё окно поверх окна задачи */
function Lightbox({ url, label, opener, onClose }) {
  const ref = useRef(null);
  const closing = useRef(false);
  useEffect(() => {
    const dialog = ref.current;
    let alive = true;
    const open = () => {
      if (!alive) return;
      dialog.showModal();
      growIn(dialog, opener);
    };
    // Размер окна задаёт картинка: раньше неё окно выросло бы пустым и прыгнуло
    dialog.querySelector('img').decode().then(open, open);
    return () => { alive = false; dialog.close(); };
  }, [opener]);
  const leave = async () => {
    if (closing.current) return;
    closing.current = true;
    await shrinkOut(ref.current, opener);
    // Закрываем до размонтирования: тогда браузер сам вернёт фокус на миниатюру
    ref.current?.close();
    onClose();
  };
  return (
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- Escape и клик по фону; для клавиатуры есть кнопка «Закрыть»
    <dialog
      ref={ref}
      className={styles.lightbox}
      aria-label={label}
      onCancel={(e) => { e.preventDefault(); e.stopPropagation(); }}
      onKeyDown={(e) => {
        // React поднимает событие в окно задачи, и Escape закрыл бы и его
        e.stopPropagation();
        if (e.key !== 'Escape') return;
        e.preventDefault();
        void leave();
      }}
      onClick={(e) => { if (e.target === e.currentTarget) void leave(); }}
    >
      <img src={url} alt={label} />
      <div className={styles.lightboxFoot}>
        <a href={url} target="_blank" rel="noopener noreferrer" className={ui.btn}>В&nbsp;полном размере</a>
        <button type="button" className={ui.btn} onClick={leave}><Icon name="x" />Закрыть</button>
      </div>
    </dialog>
  );
}

function Shot({ path, number, onRemove }) {
  const [url, setUrl] = useState('');
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [opener, setOpener] = useState(null);
  const label = `Скриншот ${number}`;

  useEffect(() => {
    let current = '';
    let alive = true;
    downloadShot(path).then((blob) => {
      if (!alive) return;
      current = URL.createObjectURL(blob);
      setUrl(current);
    }).catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; URL.revokeObjectURL(current); };
  }, [path, attempt]);

  const retry = () => { setFailed(false); setAttempt((n) => n + 1); };
  return (
    <li className={styles.shot}>
      {failed ? (
        <button type="button" className={styles.shotOpen} aria-label={`${label} не загрузился. Повторить`} onClick={retry}><Icon name="refresh" /></button>
      ) : (
        <button
          type="button" className={styles.shotOpen} aria-label={`Открыть скриншот ${number}`} aria-disabled={!url}
          onClick={url ? (e) => setOpener(e.currentTarget) : undefined}
        >
          {url ? <img src={url} alt="" /> : <span className={styles.shotNote}>Загрузка…</span>}
        </button>
      )}
      {onRemove && (
        <button type="button" className={styles.shotRemove} aria-label={`Убрать скриншот ${number}`} onClick={onRemove}><Icon name="x" /></button>
      )}
      {opener && <Lightbox url={url} label={label} opener={opener} onClose={() => setOpener(null)} />}
    </li>
  );
}

/** Файл с устройства, пока он уходит в хранилище */
function PendingShot({ file }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    const local = URL.createObjectURL(file);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- адрес живёт ровно столько, сколько элемент
    setUrl(local);
    return () => URL.revokeObjectURL(local);
  }, [file]);
  return (
    <li className={`${styles.shot} ${styles.shotOpen} ${styles.shotPending}`}>
      {url && <img src={url} alt="Скриншот загружается" />}
      <span className={styles.shotNote}>Загрузка…</span>
    </li>
  );
}

export function ShotList({ images, pending = [], onRemove }) {
  if (images.length + pending.length === 0) return null;
  return (
    <ul className={styles.shots}>
      {images.map((path, i) => <Shot key={path} path={path} number={i + 1} onRemove={onRemove && (() => onRemove(path))} />)}
      {pending.map((file, i) => <PendingShot key={`${file.name}-${file.size}-${i}`} file={file} />)}
    </ul>
  );
}

/** Поле с текстом, в которое скриншот можно вставить, перетащить или выбрать кнопкой */
export function ShotZone({ shots, children }) {
  const inputRef = useRef(null);
  const [over, setOver] = useState(false);
  const buttonRef = useRef(null);
  const remove = (path) => {
    shots.remove(path);
    // Нажатая кнопка исчезает вместе со скриншотом, фокус не должен пропасть
    buttonRef.current.focus();
  };
  const hasFiles = (e) => e.dataTransfer.types.includes('Files');
  return (
    <div
      className={`${styles.zone} ${over ? styles.zoneOver : ''}`}
      onPaste={(e) => {
        // Из таблиц и документов вместе с текстом приходит его картинка — нужен текст
        const files = [...e.clipboardData.files];
        if (files.length === 0 || e.clipboardData.types.includes('text/plain')) return;
        e.preventDefault();
        void shots.add(files);
      }}
      onDragOver={(e) => { if (hasFiles(e)) { e.preventDefault(); setOver(true); } }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOver(false); }}
      onDrop={(e) => {
        if (!hasFiles(e)) return;
        e.preventDefault();
        setOver(false);
        void shots.add([...e.dataTransfer.files]);
      }}
    >
      {children}
      <ShotList images={shots.images} pending={shots.pending} onRemove={shots.frozen ? undefined : remove} />
      <div className={styles.attach}>
        <input
          ref={inputRef} type="file" hidden multiple accept={Object.keys(SHOT_TYPES).join(',')}
          onChange={(e) => { void shots.add([...e.target.files]); e.target.value = ''; }}
        />
        <button ref={buttonRef} type="button" className={`${ui.btn} ${ui.sm}`} disabled={shots.uploading || shots.frozen} onClick={() => inputRef.current.click()}>
          <Icon name="image" />{shots.uploading ? 'Загружаем…' : 'Скриншот'}
        </button>
        <span className={`${styles.hint} ${styles.pasteHint}`}>или вставьте в&nbsp;поле, либо&nbsp;перетащите</span>
      </div>
      <p className={styles.error} role="alert">{shots.error}</p>
    </div>
  );
}
