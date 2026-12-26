import { useStore } from '../../store/useStore';
import { useSalesStore } from '../store/useSalesStore';
import { getPrices } from '../../utils/pricing';
import { typograph } from '../../utils/typograph';
import { qtyTiers, scaleMarks, scalePos, unitAtQty } from '../pricing/qtyScale';
import { useOrderPricer } from '../screens/useOrderPrice';
import { rub } from '../screens/labels';
import { itemQty } from './itemSummary';
import styles from './QtyScale.module.css';

function scaleHint({ item, qty, tiers, unit, unitAt }) {
  if (item.manual_unit_price != null) return 'Цена задана вручную и от тиража не зависит';
  if (qty === 0) return `Цена падает с тиражом ступенями: ${scaleMarks(tiers).join(', ')} шт`;
  const next = tiers.find((t) => t > qty);
  if (!next) return unit > 0 ? `${rub(unit)} за штуку — самая низкая ступень` : '';
  if (unit === 0) return `Следующая ступень цены — от ${next} шт`;
  const cheaper = unitAt(next);
  return cheaper > 0 && cheaper < unit
    ? `Сейчас ${rub(unit)} за штуку. От ${next} шт — ${rub(cheaper)}, не хватает ${next - qty} шт`
    : `Сейчас ${rub(unit)} за штуку`;
}

/** Тираж позиции на шкале ступеней цены и что даст следующая ступень */
export default function QtyScale({ item, unit }) {
  const order = useSalesStore((s) => s.current);
  const prices = useStore((s) => s.prices);
  const tiers = qtyTiers(prices ?? getPrices());
  const price = useOrderPricer();
  const qty = itemQty(item);
  const hint = scaleHint({ item, qty, tiers, unit, unitAt: (n) => (order ? unitAtQty(price, order, item, n) : 0) });
  return (
    <div className={styles.scale}>
      <p className={styles.head}>
        <span>Тираж: <b>{qty.toLocaleString('ru-RU')}&nbsp;шт</b></span>
        {hint && <span className={styles.hint}>{typograph(hint)}</span>}
      </p>
      <div className={styles.track} aria-hidden="true">
        <div className={styles.fill} style={{ width: `${scalePos(qty, tiers)}%` }} />
        {scaleMarks(tiers).map((t) => (
          <span key={t} className={styles.mark} data-on={qty >= t || undefined} style={{ left: `${scalePos(t, tiers)}%` }}><em>{t}</em></span>
        ))}
      </div>
    </div>
  );
}
