import { EXTRAS_DESCS, EXTRAS_GROUPS } from '../../../data';
import { extrasForSku } from '../../../utils/skuRules';
import { Icon } from '../../../ui/Icon';
import kit from '../../../ui/kit.module.css';
import styles from './ExtrasAccordion.module.css';

/** Целые рубли с разрядами: сумма дробных цен иначе показывает хвост вида 915.8899999999999 */
const rub = (v) => `${Math.round(v).toLocaleString('ru-RU')}\u00a0₽`;

/** Обработка входит в себестоимость изделия, фурнитура идёт по закупке без наценки */
function extraNote({ price, hardware }) {
  if (!price) return 'бесплатно';
  return hardware ? `${rub(price)} по\u00a0закупке, без\u00a0наценки` : `${rub(price)} в\u00a0себестоимость`;
}

/** Обработка: флажок (`role="checkbox"`) с ценой за штуку */
function ExtraItem({ extra, selected, readOnly, onToggle }) {
  return (
    <button
      type="button"
      role="checkbox"
      className={`${kit.opt} ${styles.option}`}
      aria-checked={selected}
      aria-label={extra.name}
      aria-disabled={readOnly || undefined}
      onClick={() => onToggle(extra.code)}
      title={EXTRAS_DESCS[extra.code] || extra.name}
    >
      <span className={kit.box} aria-hidden="true">{selected && <Icon name="check" />}</span>
      <span className={styles.name}>
        <b>{extra.name}</b>
        <small>{extraNote(extra)}</small>
      </span>
    </button>
  );
}

/** `readOnly` — обработки видны, отметка закрыта (`aria-disabled`) */
export default function ExtrasAccordion({ sku, extras, extrasCatalog, toggleExtra, readOnly = false }) {
  const toggle = (code) => { if (!readOnly) toggleExtra(code); };
  const available = extrasForSku(sku, extrasCatalog, extras);

  if (available.length === 0) return <p className={kit.muted}>У&nbsp;этой модели обработок в&nbsp;калькуляторе нет.</p>;

  // Сплошным списком, как в прототипе; порядок групп справочника сохраняем
  const order = (e) => {
    const i = EXTRAS_GROUPS.findIndex((g) => g.id === e.group);
    return i < 0 ? EXTRAS_GROUPS.length : i;
  };
  return (
    <div className={kit.opts}>
      {available.toSorted((a, b) => order(a) - order(b)).map((e) => (
        <ExtraItem key={e.code} extra={e} selected={extras.includes(e.code)} readOnly={readOnly} onToggle={toggle} />
      ))}
    </div>
  );
}
