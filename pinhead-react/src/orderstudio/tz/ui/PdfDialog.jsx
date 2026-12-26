import { useEffect, useRef, useState } from 'react';
import { useMediaQuery } from '../../../hooks/useMediaQuery';
import { Dialog } from '../../../ui/Drawer';
import { Icon } from '../../../ui/Icon';
import kit from '../../../ui/kit.module.css';
import ui from '../../../ui/theme.module.css';
import { saveBlob } from '../../../utils/saveBlob';
import PdfPages from './PdfPages';
import styles from './pdf.module.css';

const NOTHING = { key: null, blob: null, error: '' };

/** Ссылка на файл в памяти живет, пока он показан */
function OpenInTab({ blob }) {
  const link = useRef(null);
  useEffect(() => {
    const url = URL.createObjectURL(blob);
    link.current.href = url;
    return () => URL.revokeObjectURL(url);
  }, [blob]);
  return <a ref={link} className={ui.btn} href="#pdf" target="_blank" rel="noopener noreferrer"><Icon name="eye" />Открыть в&nbsp;новой вкладке</a>;
}

/**
 * Окно готового PDF: просмотр и «Скачать PDF». Файл собирается в память при открытии
 * и никуда не грузится; скачивают ровно то, что показано.
 *
 * `docKey` — какой документ показать, собранные помнятся до закрытия окна. `build` отдает
 * Blob или бросает ошибку, `errorText(e)` называет ее человеку. `build` пусто — еще
 * не из чего собирать, `empty` говорит почему.
 */
export default function PdfDialog({ title, sub, bar, note, docKey, build, empty, errorText, busyText, fileName, extra, onClose }) {
  const narrow = useMediaQuery('(max-width: 760px)');
  const [zoom, setZoom] = useState(false);
  const [state, setState] = useState(NOTHING);
  const [attempt, setAttempt] = useState(0);
  const built = useRef(new Map());
  // Автосохранение меняет объект заказа под открытым окном: пересобирать файл из-за этого не нужно
  const latest = useRef({ build, errorText });
  useEffect(() => { latest.current = { build, errorText }; });

  const ready = !!build;
  useEffect(() => {
    if (!ready) return undefined;
    let alive = true;
    const files = built.current;
    if (!files.has(docKey)) files.set(docKey, latest.current.build());
    files.get(docKey).then(
      (blob) => { if (alive) setState({ key: docKey, blob, error: '' }); },
      (e) => {
        files.delete(docKey);
        if (alive) setState({ key: docKey, blob: null, error: latest.current.errorText(e) });
      },
    );
    return () => { alive = false; };
  }, [docKey, ready, attempt]);

  const { blob, error } = ready && state.key === docKey ? state : NOTHING;
  const retry = () => { setState(NOTHING); setAttempt((n) => n + 1); };

  return (
    <Dialog
      wide
      viewOnly
      title={title}
      sub={sub}
      bar={bar}
      bodyClass={styles.body}
      onClose={onClose}
      actions={narrow && blob ? (
        <button type="button" className={kit.iconBtn} aria-label="Крупнее" title="Крупнее" aria-pressed={zoom} onClick={() => setZoom(!zoom)}>
          <Icon name={zoom ? 'zoomOut' : 'zoomIn'} />
        </button>
      ) : undefined}
      foot={(
        <div className={styles.foot}>
          {extra}
          {blob && <OpenInTab blob={blob} />}
          <button
            type="button"
            className={`${ui.btn} ${ui.primary}`}
            aria-disabled={blob ? undefined : 'true'}
            onClick={() => { if (blob) saveBlob(blob, fileName); }}
          >
            <Icon name="download" />Скачать PDF
          </button>
        </div>
      )}
    >
      {note && <p className={kit.hint}>{note}</p>}
      {!ready && empty}
      {ready && !blob && !error && <p role="status" className={styles.wait}>{busyText}</p>}
      {error && (
        <div role="alert" className={`${kit.note} ${kit.noteErr} ${styles.error}`}>
          <span>{error}</span>
          <button type="button" className={`${ui.btn} ${ui.sm}`} onClick={retry}><Icon name="refresh" />Повторить</button>
        </div>
      )}
      {blob && <PdfPages blob={blob} zoom={narrow && zoom} />}
    </Dialog>
  );
}
