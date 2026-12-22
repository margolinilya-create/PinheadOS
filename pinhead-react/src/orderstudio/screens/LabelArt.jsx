import { useState } from 'react';
import { handlePossibleUpdate } from '../../lib/appUpdate';
import { toast } from '../../store/useToastStore';
import { useSalesStore } from '../store/useSalesStore';
import { Icon } from '../../ui/Icon';
import kit from '../../ui/kit.module.css';
import { useArtworkThumb } from './useArtworkThumb';
import styles from './ItemRows.module.css';

// WEBP и AI здесь нет: запуск копирует файл бирки в производство, а оно их не принимает
const ACCEPT = '.png,.jpg,.jpeg,.svg,.pdf';
const ACCEPTED = /\.(png|jpe?g|svg|pdf)$/i;

/** Файл → бакет заказа; `null` — причина уже показана тостом. Загрузчик — в чанке холста, грузится по нажатию */
async function upload(file, orderId) {
  if (!ACCEPTED.test(file.name)) {
    toast.error('Макет бирки — только PNG, JPG, SVG или PDF');
    return null;
  }
  try {
    const { storeFile } = await import('../design/assets/useAddArtwork');
    return (await storeFile(file, orderId, 'label'))?.path ?? null;
  } catch (e) {
    console.error('LabelArt', e);
    if (!handlePossibleUpdate(e)) toast.error('Макет не загружен — обновите страницу и повторите');
    return null;
  }
}

/** Пока файл грузился, бирку могли поправить или убрать — пишем в её свежую версию, по ключу */
function setFirstPreview(orderId, labelKey, path) {
  const { current, edit } = useSalesStore.getState();
  const itemKey = current?.id === orderId ? current.items.find((it) => it.labels.some((l) => l.key === labelKey))?.key : undefined;
  if (!itemKey) {
    toast.error('Бирку убрали, пока файл загружался, — макет не добавлен');
    return;
  }
  const next = (l) => ({ ...l, preview_paths: [path, ...l.preview_paths.slice(1)].filter(Boolean) });
  edit((o) => ({
    ...o,
    items: o.items.map((it) => (it.key === itemKey ? { ...it, labels: it.labels.map((l) => (l.key === labelKey ? next(l) : l)) } : it)),
  }));
  // Заказ отправляется или закрыт — стор правку не принял
  if (useSalesStore.getState().current === current) toast.error('Макет бирки не сохранён: заказ отправляется или закрыт для правок');
}

/** Макет бирки: без него или отметки «Бланк» заказ не отправить в работу */
export default function LabelArt({ label, readOnly }) {
  const orderId = useSalesStore((s) => s.current?.id);
  const [busy, setBusy] = useState(false);
  const path = label.preview_paths[0] ?? '';
  const thumb = useArtworkThumb(path);

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !orderId) return;
    setBusy(true);
    const stored = await upload(file, orderId);
    setBusy(false);
    if (stored) setFirstPreview(orderId, label.key, stored);
  };

  if (!path) {
    return readOnly ? null : (
      <label className={kit.drop} aria-busy={busy}>
        <Icon name="upload" />
        <b>{busy ? 'Загружаю макет…' : 'Макет бирки'}</b>
        <small>PNG, JPG, SVG или&nbsp;PDF до&nbsp;25&nbsp;МБ</small>
        <input type="file" className={kit.file} accept={ACCEPT} aria-label="Макет бирки" disabled={busy} onChange={onFile} />
      </label>
    );
  }
  // Ключ файла — «<uuid>-имя»: человеку показываем имя
  const name = path.split('/').pop().replace(/^[0-9a-f-]{36}-/, '');
  return (
    <div className={styles.art} aria-busy={busy}>
      <span className={styles.artImg} aria-hidden="true">{thumb ? <img src={thumb} alt="" /> : <Icon name="tag" />}</span>
      <span className={styles.artName} title={name}>{busy ? 'Загружаю макет…' : name}</span>
      {!readOnly && (
        <>
          <label className={kit.iconBtn} title="Заменить макет бирки">
            <Icon name="refresh" />
            <input type="file" className={kit.file} accept={ACCEPT} aria-label="Заменить макет бирки" disabled={busy} onChange={onFile} />
          </label>
          <button type="button" className={`${kit.iconBtn} ${kit.danger}`} aria-label="Убрать макет бирки" title="Убрать макет бирки" disabled={busy} onClick={() => setFirstPreview(orderId, label.key, '')}>
            <Icon name="trash" />
          </button>
        </>
      )}
    </div>
  );
}
