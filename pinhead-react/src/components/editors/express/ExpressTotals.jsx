import { Fragment } from 'react';
import kit from '../../../ui/kit.module.css';
import { pluralize } from '../../../utils/i18n';
import { rub } from './expressModel';
import ExpressEmpty from './ExpressEmpty';
import ExpressSum from './ExpressSum';

/**
 * Итог расчёта изделия.
 * Склонение «зона/зоны/зон» — `pluralize` (было «5 зоны»).
 */
export default function ExpressTotals({ calc, qty }) {
  if (!calc) {
    return (
      <ExpressEmpty title="Выберите изделие">Расчёт стоимости появится здесь.</ExpressEmpty>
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
      <ExpressSum label={<>Итого за&nbsp;{qty.toLocaleString('ru-RU')}&nbsp;шт</>} value={rub(calc.total)} />
    </div>
  );
}
