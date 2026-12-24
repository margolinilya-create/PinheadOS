import { columns, dayLabel, num } from './analyticsModel';
import styles from './Analytics.module.css';

/** Столбики выпуска. Для читалки это одна картинка с главным числом: точные числа — в таблице под ней */
export function OutputChart({ series, range, bucket }) {
  const cols = columns(series, range, bucket);
  const max = Math.max(1, ...cols.map((c) => c.released));
  const peak = cols.findIndex((c) => c.released === max);
  const label = (date) => (bucket === 'week' ? `Неделя с\u00a0${dayLabel(date)}` : dayLabel(date));
  const summary = peak < 0 ? 'Выпуска за\u00a0период не\u00a0было' : `Больше всего выпустили: ${label(cols[peak].date)}, ${num(max)}\u00a0шт`;
  return (
    <figure className={styles.chart}>
      <figcaption>Выпущено, шт</figcaption>
      <div className={`${styles.bars} ${cols.length > 45 ? styles.tight : ''} ${cols.length > 120 ? styles.dense : ''}`} role="img" aria-label={`${summary}. Точные числа в\u00a0таблице ниже.`}>
        {cols.map((c, i) => (
          <span
            key={c.date} className={`${styles.col} ${i < cols.length * 0.2 ? styles.left : ''} ${i > cols.length * 0.8 ? styles.right : ''}`}
            data-tip={`${label(c.date)}: ${num(c.released)}\u00a0шт`}
          >
            {i === peak && <em style={{ bottom: `${(c.released / max) * 100}%` }}>{num(c.released)}</em>}
            <i style={{ height: `${(c.released / max) * 100}%` }} />
          </span>
        ))}
      </div>
      <div className={styles.axis}>
        <span>{dayLabel(cols[0].date)}</span>
        {cols.length > 1 && <span>{dayLabel(cols.at(-1).date)}</span>}
      </div>
    </figure>
  );
}
