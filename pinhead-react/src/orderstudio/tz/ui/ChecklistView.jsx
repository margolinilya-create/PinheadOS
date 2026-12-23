import { Link } from 'react-router-dom';
import { Icon } from '../../../ui/Icon';
import { typograph } from '../../../utils/typograph';
import kit from '../../../ui/kit.module.css';
import styles from './tz.module.css';

/**
 * Незакрытые пункты чек-листа отправки: обязательные сверху, подсказки — ниже.
 * Пункт со ссылкой ведёт на место правки. Первый обязательный принимает фокус
 * (`firstRef`): нажатие на недоступную кнопку ведёт сюда.
 */
export default function ChecklistView({ items, firstRef }) {
  const open = items.filter((i) => !i.ok);
  const sorted = [...open.filter((i) => i.blocking), ...open.filter((i) => !i.blocking)];
  if (sorted.length === 0) return <p className={`${kit.note} ${kit.noteOk}`}>Чек-лист пройден. ТЗ&nbsp;соберётся в&nbsp;PDF при&nbsp;отправке.</p>;
  return (
    <ul className={styles.list} aria-label="Чек-лист отправки">
      {sorted.map((i, n) => {
        const first = n === 0 && i.blocking;
        const inner = (
          <>
            <span className={styles.dot} data-warn={!i.blocking || undefined} aria-hidden="true">{!i.blocking && <Icon name="alert" />}</span>
            <span><span className={kit.srOnly}>{i.blocking ? 'Нужно заполнить: ' : 'Обратите внимание: '}</span>{typograph(i.text)}</span>
          </>
        );
        return (
          <li key={i.id}>
            {i.href
              ? <Link ref={first ? firstRef : undefined} className={styles.row} to={i.href}>{inner}<Icon name="chevronRight" className={styles.go} /></Link>
              : <span ref={first ? firstRef : undefined} tabIndex={first ? -1 : undefined} className={styles.row}>{inner}</span>}
          </li>
        );
      })}
    </ul>
  );
}
