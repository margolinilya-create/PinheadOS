import { Icon } from '../../ui/Icon';
import kit from '../../ui/kit.module.css';
import { rub } from '../screens/labels';
import styles from './ItemTab.module.css';

/** Из чего складывается цена изделия за штуку — под размерами, как в прототипе. Суммы — из готового расчёта */
export default function ItemPriceDetails({ price }) {
  const { qty, unit, total, manual } = price;
  const prints = price.prints.reduce((sum, p) => sum + p.unit * p.qty, 0) / qty;
  const hardware = price.hardware_unit ?? 0;
  const garment = unit - prints - hardware - price.labels_unit - price.pack_unit;
  const rows = manual ? [] : [
    ['Изделие с\u00a0обработками', rub(garment)],
    ...[['Фурнитура, без\u00a0наценки', hardware], ['Нанесения', prints], ['Бирки', price.labels_unit], ['Упаковка', price.pack_unit]]
      .filter(([, v]) => v > 0)
      .map(([name, v]) => [name, `+${rub(v)}`]),
  ];
  return (
    <details className={styles.more}>
      <summary>
        <span><b>Цена изделия: {rub(unit)} за&nbsp;шт</b>{manual && <small>Поставлена вручную</small>}</span>
        <Icon name="chevronDown" className={kit.chevron} />
      </summary>
      <div>
        <dl className={kit.price}>
          {rows.map(([name, value]) => [<dt key={name}>{name}</dt>, <dd key={`${name}-v`}>{value}</dd>])}
          <dt>Цена за&nbsp;штуку</dt><dd>{rub(unit)}</dd>
          <dt>Тираж</dt><dd>× {qty.toLocaleString('ru-RU')}&nbsp;шт</dd>
          <dt>Итого за&nbsp;тираж</dt><dd><b>{rub(total)}</b></dd>
        </dl>
      </div>
    </details>
  );
}
