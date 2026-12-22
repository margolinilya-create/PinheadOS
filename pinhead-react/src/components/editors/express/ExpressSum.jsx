import s from '../ExpressCalc.module.css';

/** Главная сумма расчёта: читалка сообщает новое значение, не уводя фокус */
export default function ExpressSum({ label, value }) {
  return (
    <output className={s.total} aria-live="polite">
      <span>{label}</span>
      <b className={s.totalValue}>{value}</b>
    </output>
  );
}
