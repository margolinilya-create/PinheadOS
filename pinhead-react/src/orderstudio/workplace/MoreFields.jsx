import { useState } from 'react';
import { Icon } from '../../ui/Icon';
import kit from '../../ui/kit.module.css';
import { typograph } from '../../utils/typograph';
import styles from './ItemTab.module.css';

const lowerFirst = (s) => s.charAt(0).toLowerCase() + s.slice(1);

/**
 * Редкие поля под раскрытием. Свёрнутое не прячет данные молча: рядом с названием
 * перечислено, что внутри уже заполнено. `asked` — раздел открыли по ссылке на место правки.
 */
export default function MoreFields({ title, filled = [], asked = false, children }) {
  const [open, setOpen] = useState(asked);
  if (asked && !open) setOpen(true);
  return (
    <details className={styles.more} open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>
        <span>
          <b>{typograph(title)}</b>
          {filled.length > 0 && <small>Заполнено: {typograph(filled.map(lowerFirst).join(', '))}</small>}
        </span>
        <Icon name="chevronDown" className={kit.chevron} />
      </summary>
      <div className={kit.fields}>{children}</div>
    </details>
  );
}
