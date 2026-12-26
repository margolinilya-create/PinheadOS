import GarmentPic from './GarmentPic';
import styles from './Orders.module.css';

/** Силуэты изделий: до трёх, остальные — числом. Украшение: состав заказа сказан текстом рядом */
export function OrderPics({ row, catalogs, max = 3 }) {
  const pics = row.order_items.filter((it) => catalogs.skuCatalog.some((s) => s.code === it.sku_code));
  const shown = pics.slice(0, pics.length > max && max > 1 ? max - 1 : max);
  if (!shown.length) return null;
  return (
    <span className={styles.pics} aria-hidden="true">
      {shown.map((it) => <span key={it.id}><GarmentPic item={it} catalogs={catalogs} /></span>)}
      {max > 1 && pics.length > shown.length && <span className={styles.more}>+{pics.length - shown.length}</span>}
    </span>
  );
}
