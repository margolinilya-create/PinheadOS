import { Icon } from '../../erp/components/Icon';
import a11y from '../ui/a11y.module.css';
import styles from './ItemSection.module.css';

/**
 * Раздел вкладки «Изделие»: свёрнутым показывает, что внутри (пометки),
 * раскрытым — поля. Открытость держит родитель: так «Готовность» справа
 * может раскрыть нужный раздел.
 */
export default function ItemSection({ id, title, chips, empty, done, badge, open, onToggle, children }) {
  return (
    <details
      id={id}
      className={styles.section}
      data-done={done || undefined}
      open={open}
      onToggle={(e) => { if (e.currentTarget.open !== open) onToggle(e.currentTarget.open); }}
    >
      <summary className={styles.head}>
        <span className={styles.status} aria-hidden="true">{done && <Icon name="check" size={14} />}</span>
        <span className={styles.titles}>
          <span className={styles.title}>
            {title}
            {badge && <span className={styles.badge}>{badge}</span>}
            {done && <span className={a11y.srOnly}> — заполнено</span>}
          </span>
          <span className={styles.chips}>
            {chips.length > 0
              ? chips.map((c, i) => <span key={`${c}-${i}`} className={styles.chip}>{c}</span>)
              : <span className={`${styles.chip} ${styles.ghost}`}>{empty}</span>}
          </span>
        </span>
        <Icon name="chevronDown" size={16} className={styles.chevron} />
      </summary>
      <div className={styles.body}>{children}</div>
    </details>
  );
}
