import { useEffect, useRef } from 'react';
import { Icon } from '../../../ui/Icon';
import styles from './Orders.module.css';

/** Кнопка с выпадающим меню на `details`: закрывают Escape, щелчок мимо и уход фокуса */
export function ListMenu({ label, name, icon, active, count, wide = false, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const box = ref.current;
    const outside = (e) => { if (!box.contains(e.target)) box.open = false; };
    const escape = (e) => {
      if (e.key !== 'Escape' || !box.open) return;
      box.open = false;
      box.querySelector('summary').focus();
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    box.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
      box.removeEventListener('keydown', escape);
    };
  }, []);

  return (
    <details ref={ref} className={styles.menu}>
      <summary data-active={active || undefined} aria-label={count ? `${name}, выбрано ${count}` : name}>
        {icon && <Icon name={icon} />}<span>{label}</span>
        {count > 0 && <b className={styles.menuCount}>{count}</b>}
        <Icon name="chevronDown" className={styles.chevron} />
      </summary>
      <div className={`${styles.menuBody} ${wide ? styles.menuWide : ''}`}>{children}</div>
    </details>
  );
}

/** Группа вариантов: повторный выбор снимает фильтр. Меню остаётся открытым — фильтры складываются */
export function OptionGroup({ title, options, value, onPick, chips = false }) {
  return (
    <div className={styles.optGroup} role="group" aria-label={title}>
      {chips && <span className={styles.optTitle}>{title}</span>}
      <div className={chips ? styles.optChips : styles.optRows}>
        {options.map((o) => (
          <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onPick(o.value)}>
            <span>{o.label}</span>{o.count !== undefined && <small>{o.count}</small>}
          </button>
        ))}
      </div>
    </div>
  );
}
