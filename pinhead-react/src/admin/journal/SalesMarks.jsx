import { STAFF_EVENTS_LIMIT } from '../../orderstudio/api/salesStaff';
import { Empty } from '../../ui/kit';
import kit from '../../ui/kit.module.css';
import ui from '../../ui/theme.module.css';
import admin from '../Admin.module.css';
import { dayName, groupBy, timeOf } from './journalModel';
import styles from './Journal.module.css';

const MARKS = { sales: 'Ведёт заказы', ms: 'Запускает в\u00a0производство' };

/** Кто кому включал и снимал отметки продаж. Другие изменения доступа база не записывает */
export function SalesMarks({ events, people, onOpen }) {
  if (!events.length) return <div className={kit.card}><Empty title="Отметки ещё не меняли" text="Здесь будет видно, кто и кому включил работу с заказами или запуск в производство." /></div>;
  const names = new Map(people.map((p) => [p.id, p.name]));
  const nameOf = (id) => names.get(id) ?? 'Профиль не\u00a0найден';

  return (
    <>
      <div className={`${kit.card} ${styles.days}`}>
        {groupBy(events, (e) => dayName(e.at)).map(([day, list]) => (
          <section key={day} aria-label={day}>
            <h2>{day}</h2>
            <ul>
              {list.map((e) => (
                <li key={e.id} className={styles.mark}>
                  <time dateTime={e.at}>{timeOf(e.at)}</time>
                  {names.has(e.profile_id)
                    ? <button type="button" className={styles.name} onClick={() => onOpen(e.profile_id)}>{nameOf(e.profile_id)}</button>
                    : <span className={`${kit.muted} ${styles.lost}`}>{nameOf(e.profile_id)}</span>}
                  <span className={styles.change}><span className={`${ui.badge} ${e.on_value ? ui.ok : ''}`}>{e.on_value ? 'Включили' : 'Сняли'}</span> {MARKS[e.kind] ?? e.kind}</span>
                  <span className={styles.by}>Кто: {e.actor ? nameOf(e.actor) : 'Служебно'}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <p className={`${kit.muted} ${admin.foot}`}>
        Последние {STAFF_EVENTS_LIMIT}&nbsp;изменений двух отметок: «Ведёт заказы» и&nbsp;«Запускает в&nbsp;производство». Смену роли
        и&nbsp;отключение журнал не&nbsp;записывает.
      </p>
    </>
  );
}
