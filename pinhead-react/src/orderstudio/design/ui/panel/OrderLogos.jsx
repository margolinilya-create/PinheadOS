import { useId, useMemo } from 'react';
import { Icon } from '../../../../ui/Icon';
import { orderArtworks } from '../../model/orderArtworks';
import kit from '../../../../ui/kit.module.css';
import ui from '../../../../ui/theme.module.css';
import styles from '../DesignTab.module.css';

/** «Логотипы заказа»: файл уже в бакете — ставится без загрузки, в выбранное место */
export default function OrderLogos({ order, art, onAdded }) {
  const reasonId = useId();
  const known = useMemo(() => orderArtworks(order), [order]);
  const blocked = art.blockedReason || '';
  if (known.length === 0) return null;
  return (
    <details className={styles.fold}>
      <summary>Логотипы заказа<span className={kit.count}>{known.length}</span><Icon name="chevronDown" /></summary>
      <div className={styles.foldBody}>
        {blocked && <p id={reasonId} className={`${styles.notice} ${styles.warn}`}>{blocked}</p>}
        {known.map((a) => (
          <button
            key={a.path}
            type="button"
            className={`${ui.btn} ${ui.sm} ${styles.logoBtn}`}
            disabled={art.busy}
            aria-disabled={blocked ? 'true' : undefined}
            aria-describedby={blocked ? reasonId : undefined}
            onClick={async () => {
              if (blocked) return;
              const key = await art.addExisting(a);
              if (key) onAdded(key);
            }}
          >
            <span>Поставить «{a.asset.source_file || 'логотип'}»</span>
          </button>
        ))}
      </div>
    </details>
  );
}
