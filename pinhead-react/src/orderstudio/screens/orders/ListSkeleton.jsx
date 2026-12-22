import ui from '../../../ui/theme.module.css';
import styles from './Orders.module.css';

const CARDS = [2, 1, 2, 1];

/** Место под заказы, пока они грузятся; читалке о загрузке говорит строка под заголовком */
export function ListSkeleton({ board }) {
  if (!board) return <div className={`${ui.surface} ${styles.skelRows}`} aria-hidden="true">{[0, 1, 2, 3, 4].map((i) => <span key={i} />)}</div>;
  return (
    <div className={styles.board} aria-hidden="true">
      {CARDS.map((n, i) => (
        <div key={i} className={styles.col}>{Array.from({ length: n }, (_, k) => <span key={k} className={styles.skelCard} />)}</div>
      ))}
    </div>
  );
}
