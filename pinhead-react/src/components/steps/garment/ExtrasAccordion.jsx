import { EXTRAS_DESCS, EXTRAS_GROUPS } from '../../../data';
import { calcExtrasCost } from '../../../utils/pricing';
import { extrasForSku } from '../../../utils/skuRules';
import { Icon } from '../../../ui/Icon';
import kit from '../../../ui/kit.module.css';
import styles from './ExtrasAccordion.module.css';

/** Целые рубли с разрядами: сумма дробных цен иначе показывает хвост вида 915.8899999999999 */
const rub = (v) => `${Math.round(v).toLocaleString('ru-RU')}\u00a0₽`;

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
        <small>{extra.price === 0 ? 'бесплатно' : `+${rub(extra.price)}`}</small>
      </span>
    </button>
  );
}

/** `readOnly` — обработки видны, отметка закрыта (`aria-disabled`) */
export default function ExtrasAccordion({ sku, extras, extrasCatalog, toggleExtra, readOnly = false }) {
  const toggle = (code) => { if (!readOnly) toggleExtra(code); };
  const available = extrasForSku(sku, extrasCatalog, extras);

  if (available.length === 0) return <p className={kit.muted}>У&nbsp;этой модели обработок в&nbsp;калькуляторе нет.</p>;

  const list = (items) => (
    <div className={kit.opts}>
      {items.map((e) => (
        <ExtraItem key={e.code} extra={e} selected={extras.includes(e.code)} readOnly={readOnly} onToggle={toggle} />
      ))}
    </div>
  );
  const groups = EXTRAS_GROUPS
    .map((g) => ({ ...g, items: available.filter((e) => e.group === g.id) }))
    .filter((g) => g.items.length > 0);
  const rest = available.filter((e) => !e.group);

  return (
    <div className={styles.root}>
      {groups.map((g) => (
        <div key={g.id} className={styles.group}>
          <p className={kit.label}>{g.name}</p>
          {list(g.items)}
        </div>
      ))}
      {rest.length > 0 && list(rest)}
      {extras.length > 0 && (
        <p className={styles.total}>
          Обработки: <b>+{rub(calcExtrasCost(extras, extrasCatalog))}</b> за&nbsp;штуку, выбрано {extras.length}
        </p>
      )}
    </div>
  );
}
