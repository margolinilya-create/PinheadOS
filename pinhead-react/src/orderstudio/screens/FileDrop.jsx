import { useState } from 'react';
import { handlePossibleUpdate } from '../../lib/appUpdate';
import { toast } from '../../store/useToastStore';
import { useSalesStore } from '../store/useSalesStore';
import { Icon } from '../../ui/Icon';
import kit from '../../ui/kit.module.css';
import { useArtworkThumb } from './useArtworkThumb';
import styles from './ItemRows.module.css';

// WEBP и AI здесь нет: запуск копирует файл в производство, а оно их не принимает
const ACCEPT = '.png,.jpg,.jpeg,.svg,.pdf';
const ACCEPTED = /\.(png|jpe?g|svg|pdf)$/i;

/** Файл → бакет заказа; `null` — причина уже показана тостом. Загрузчик — в чанке холста, грузится по нажатию */
async function upload(file, orderId, title, kind) {
  if (!ACCEPTED.test(file.name)) {
    toast.error(`${title} — только PNG, JPG, SVG или PDF`);
    return null;
  }
  try {
    const { storeFile } = await import('../design/assets/useAddArtwork');
    return (await storeFile(file, orderId, kind))?.path ?? null;
  } catch (e) {
    console.error('FileDrop', e);
    if (!handlePossibleUpdate(e)) toast.error('Файл не загружен — обновите страницу и повторите');
    return null;
  }
}

/**
 * Один файл заказа: зона загрузки, а после неё — картинка с заменой и удалением.
 * `onStored(path, orderId)` пишет путь в свежую версию заказа: пока файл грузился,
 * заказ могли поправить. Пустой путь — файл убрали. `kind` — папка файла в бакете.
 */
export default function FileDrop({ title, path, readOnly, onStored, icon = 'image', kind = 'label' }) {
  const orderId = useSalesStore((s) => s.current?.id);
  const [busy, setBusy] = useState(false);
  const thumb = useArtworkThumb(path);
  const loading = 'Загружаю файл…';

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !orderId) return;
    setBusy(true);
    const stored = await upload(file, orderId, title, kind);
    setBusy(false);
    if (stored) onStored(stored, orderId);
  };

  if (!path) {
    return readOnly ? null : (
      <label className={kit.drop} aria-busy={busy}>
        <Icon name="upload" />
        <b>{busy ? loading : title}</b>
        <small>PNG, JPG, SVG или&nbsp;PDF до&nbsp;25&nbsp;МБ</small>
        <input type="file" className={kit.file} accept={ACCEPT} aria-label={title} disabled={busy} onChange={onFile} />
      </label>
    );
  }
  // Ключ файла — «<uuid>-имя»: человеку показываем имя
  const name = path.split('/').pop().replace(/^[0-9a-f-]{36}-/, '');
  const what = title[0].toLowerCase() + title.slice(1);
  return (
    <div className={styles.art} aria-busy={busy}>
      <span className={styles.artImg} aria-hidden="true">{thumb ? <img src={thumb} alt="" /> : <Icon name={icon} />}</span>
      <span className={styles.artName} title={name}>{busy ? loading : name}</span>
      {!readOnly && (
        <>
          <label className={kit.iconBtn} title={`Заменить ${what}`}>
            <Icon name="refresh" />
            <input type="file" className={kit.file} accept={ACCEPT} aria-label={`Заменить ${what}`} disabled={busy} onChange={onFile} />
          </label>
          <button type="button" className={`${kit.iconBtn} ${kit.danger}`} aria-label={`Убрать ${what}`} title={`Убрать ${what}`} disabled={busy} onClick={() => onStored('', orderId)}>
            <Icon name="trash" />
          </button>
        </>
      )}
    </div>
  );
}
