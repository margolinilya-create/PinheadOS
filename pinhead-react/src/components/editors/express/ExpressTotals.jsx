import { Fragment } from 'react';
import { Icon } from '../../../ui/Icon';
import kit from '../../../ui/kit.module.css';
import { pluralize } from '../../../utils/i18n';
import { rub } from './expressModel';
import s from '../ExpressCalc.module.css';

/**
 * Итог экспресса. Сумма — в `<output aria-live="polite">`: при смене тиража,
 * зоны или техники читалка сообщает новый итог, не уводя фокус с кнопки.
 * Склонение «зона/зоны/зон» — `pluralize` (было «5 зоны»).
 */
export default function ExpressTotals({ calc, qty }) {
  if (!calc) {
    return (
      <div className={`${kit.card} ${kit.empty}`}>
        <Icon name="tag" className={s.emptyIcon} />
        <b>Выберите изделие</b>
        <span>Расчёт стоимости появится здесь.</span>
      </div>
    );
  }
  const print = calc.zoneCount > 0
    ? `Нанесение × ${calc.zoneCount} ${pluralize(calc.zoneCount, 'зона', 'зоны', 'зон')}`
    : 'Нанесение';
  const rows = [
    [`Себестоимость${calc.extrasCost > 0 ? ` (с\u00a0обработками: ${rub(calc.extrasCost)})` : ''}`, rub(calc.baseRaw)],
    [`Накладные +${Math.round(calc.overheadPct * 100)}\u00a0%, наценка\u00a0+${Math.round(calc.markupPct * 100)}\u00a0% (${qty}\u00a0шт)`, rub(calc.base)],
    [print, rub(calc.techTotal)],
  ];

  return (
    <div className={`${kit.card} ${kit.block}`}>
      <h2>Расчёт стоимости</h2>
      <dl className={kit.price}>
        {rows.map(([name, value]) => (
          <Fragment key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </Fragment>
        ))}
        <dt className={kit.total}>Цена за&nbsp;штуку</dt>
        <dd className={kit.total}>{rub(calc.unitPrice)}</dd>
      </dl>
      <output className={s.total} aria-live="polite">
        <span>Итого за&nbsp;{qty}&nbsp;шт</span>
        <b className={s.totalValue}>{rub(calc.total)}</b>
      </output>
    </div>
  );
}
