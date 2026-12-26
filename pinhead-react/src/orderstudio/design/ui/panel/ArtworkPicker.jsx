import { useId, useRef } from 'react';
import { Icon } from '../../../../ui/Icon';
import kit from '../../../../ui/kit.module.css';
import ui from '../../../../ui/theme.module.css';
import styles from '../DesignTab.module.css';

export const ACCEPT = '.svg,.png,.jpg,.jpeg,.webp,.pdf,.ai,image/svg+xml,image/png,image/jpeg,image/webp,application/pdf';

/**
 * «Загрузить логотип» (план, задача 5: файл — сразу в бакет, нанесение — одним
 * `commit`). `onAdded(key)` — ключ поставленного нанесения: вкладка выбирает его
 * и ставит фокус в «Ширину». `more` — у выбранного места макет уже есть: вместо
 * большого поля кнопка «Еще макет на это место».
 */
export default function ArtworkPicker({ art, onAdded, more = false }) {
  const inputId = useId();
  const reasonId = useId();
  const formatsId = useId();
  // Закрыто по условию (силуэт не от модели) — aria-disabled с причиной: кнопка в фокусе, причина видна
  const blocked = art.blockedReason || '';
  const inputRef = useRef(null);
  const buttonRef = useRef(null);

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const key = await art.addFile(file);
    if (key) onAdded(key);
    // Отмена в окне «Выберите макет»: пока шла загрузка, кнопка была выключена и фокус потерялся.
    // Следующим тиком — кнопка уже включена
    else setTimeout(() => { if (document.activeElement === document.body) buttonRef.current?.focus(); });
  };

  const name = art.busy ? 'Загружаю логотип…' : more ? 'Еще макет на\u00a0это место' : 'Загрузить логотип';

  return (
    <section className={styles.stack} aria-label="Логотипы">
      <input id={inputId} ref={inputRef} type="file" accept={ACCEPT} className={styles.fileInput} tabIndex={-1} aria-hidden="true" onChange={onFile} />
      <button
        ref={buttonRef}
        type="button"
        className={more ? `${ui.btn} ${ui.sm} ${styles.more}` : kit.drop}
        onClick={() => { if (!blocked) inputRef.current?.click(); }}
        disabled={art.busy}
        aria-busy={art.busy}
        aria-disabled={blocked ? 'true' : undefined}
        aria-label={name.replace('\u00a0', ' ')}
        aria-describedby={[blocked && reasonId, !more && formatsId].filter(Boolean).join(' ') || undefined}
      >
        <Icon name={more ? 'plus' : 'upload'} />
        {more ? name : <b>{name}</b>}
        {!more && <small id={formatsId}>{'PNG, JPEG, WEBP, SVG, PDF или\u00a0AI\u00a0(PDF\u2011совместимый) до\u00a025\u00a0МБ. Можно перетащить на\u00a0холст или\u00a0вставить Ctrl+V.'}</small>}
      </button>
      {blocked && <p id={reasonId} className={`${styles.notice} ${styles.warn}`}>{blocked}</p>}
    </section>
  );
}
