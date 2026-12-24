import { useState } from 'react';
import { typograph } from '../../utils/typograph';
import { Icon } from '../../ui/Icon';
import { Empty } from '../../ui/kit';
import kit from '../../ui/kit.module.css';
import ui from '../../ui/theme.module.css';
import styles from './shared.module.css';

/** Данные не прочитались: вместо пустого списка или запасных значений — отказ с повтором */
export function LoadError({ title, onRetry }) {
  return (
    <div className={kit.card}>
      <Empty alert title={title} text="Проверьте связь и попробуйте ещё раз.">
        <button type="button" className={ui.btn} onClick={onRetry}><Icon name="refresh" />Повторить</button>
      </Empty>
    </div>
  );
}

/** Стрелки порядка. У края стрелка остаётся в фокусе, поэтому `aria-disabled`, а не `disabled` */
export function MoveButtons({ name, first, last, onMove }) {
  const button = (by, edge, label, icon) => (
    <button
      type="button" className={kit.iconBtn} data-move={by} aria-disabled={edge || undefined}
      aria-label={`${label}: ${name}`} title={label} onClick={() => { if (!edge) onMove(by); }}
    >
      <Icon name={icon} />
    </button>
  );
  return <span className={styles.moves}>{button(-1, first, 'Поднять', 'arrowUp')}{button(1, last, 'Опустить', 'arrowDown')}</span>;
}

/** Отключённое — свёрнутой строкой внизу списка: `items` — `[{ id, name }]` */
export function OffList({ items, onBack }) {
  const [open, setOpen] = useState(false);
  if (!items.length) return null;
  return (
    <div className={styles.offBox}>
      <button type="button" className={styles.offToggle} aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? 'Скрыть отключённые' : `Отключённые, ${items.length}`}<Icon name={open ? 'chevronUp' : 'chevronDown'} />
      </button>
      {open && items.map((item) => (
        <div key={item.id} className={styles.offRow}>
          <span>{typograph(item.name)}</span>
          <button type="button" className={`${ui.btn} ${ui.sm}`} aria-label={`Вернуть: ${item.name}`} onClick={() => onBack(item)}>Вернуть</button>
        </div>
      ))}
    </div>
  );
}
