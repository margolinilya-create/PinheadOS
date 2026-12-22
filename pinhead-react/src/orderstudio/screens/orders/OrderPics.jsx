import { itemPicture } from './orderFacts';
import styles from './Orders.module.css';

/** Силуэты изделий: до трёх, остальные — числом. Украшение: состав заказа сказан текстом рядом */
export function OrderPics({ row, catalogs, max = 3 }) {
  const pics = row.order_items.map((it) => ({ id: it.id, src: itemPicture(it, catalogs) })).filter((p) => p.src);
  const shown = pics.slice(0, pics.length > max && max > 1 ? max - 1 : max);
  if (!shown.length) return null;
  return (
    <span className={styles.pics} aria-hidden="true">
      {shown.map((p) => <span key={p.id}><img src={p.src} alt="" /></span>)}
      {max > 1 && pics.length > shown.length && <span className={styles.more}>+{pics.length - shown.length}</span>}
    </span>
  );
}
