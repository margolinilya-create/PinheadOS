import { Link } from 'react-router-dom';
import { Icon } from '../../../ui/Icon';
import { typograph } from '../../../utils/typograph';
import kit from '../../../ui/kit.module.css';
import { checklistGroups } from '../model/checklistRows';
import styles from './tz.module.css';

/** Строка пункта: со ссылкой ведёт на место правки. `title` — изделие, оно видно в заголовке группы */
function Row({ row, title, first }) {
  const inner = (
    <>
      <span className={styles.dot} data-warn={!row.blocking || undefined} aria-hidden="true">{!row.blocking && <Icon name="alert" />}</span>
      <span>
        <span className={kit.srOnly}>{row.blocking ? 'Нужно заполнить: ' : 'Обратите внимание: '}</span>
        {typograph(row.text)}
        {title && <span className={kit.srOnly}>, {title}</span>}
      </span>
    </>
  );
  return row.href
    ? <Link ref={first} className={styles.row} to={row.href}>{inner}<Icon name="chevronRight" className={styles.go} /></Link>
    : <span ref={first} tabIndex={first ? -1 : undefined} className={styles.row}>{inner}</span>;
}

/**
 * Незакрытые пункты чек-листа отправки: пункты заказа, затем изделия — каждое под
 * своим именем, в группе обязательные сверху. Первый обязательный принимает фокус
 * (`firstRef`): нажатие на недоступную кнопку ведёт сюда.
 */
export default function ChecklistView({ order, items, firstRef }) {
  const groups = checklistGroups(order, items);
  if (groups.length === 0) return <p className={`${kit.note} ${kit.noteOk}`}>Чек-лист пройден. ТЗ&nbsp;соберётся в&nbsp;PDF при&nbsp;отправке.</p>;
  const firstKey = groups.flatMap((g) => g.rows).find((r) => r.blocking)?.key;
  return (
    <ul className={styles.list} aria-label="Чек-лист отправки">
      {groups.flatMap((g) => g.rows.map((row, n) => (
        <li key={row.key}>
          {n === 0 && g.title && <span className={styles.itemName} aria-hidden="true">{typograph(g.title)}</span>}
          <Row row={row} title={g.title} first={row.key === firstKey ? firstRef : undefined} />
        </li>
      )))}
    </ul>
  );
}
