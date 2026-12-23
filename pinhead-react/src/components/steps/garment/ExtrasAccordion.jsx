import { EXTRAS_DESCS, EXTRAS_GROUPS } from '../../../data';
import { calcExtrasCost } from '../../../utils/pricing';
import { Icon } from '../../../ui/Icon';
import kit from '../../../ui/kit.module.css';
import styles from './ExtrasAccordion.module.css';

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
        <small>{extra.price === 0 ? 'бесплатно' : `+${extra.price}\u00a0₽`}</small>
      </span>
    </button>
  );
}

/** `readOnly` — обработки видны, отметка закрыта (`aria-disabled`) */
export default function ExtrasAccordion({ sku, extras, extrasCatalog, toggleExtra, readOnly = false }) {
  const toggle = (code) => { if (!readOnly) toggleExtra(code); };
  let available = extrasCatalog.filter((e) => !e.forCategories?.length || e.forCategories.includes(sku.category));
  // Ограничение обработок у модели
  if (sku.allowedExtras?.length) available = available.filter((e) => sku.allowedExtras.includes(e.code));

  if (available.length === 0) return <p className={kit.muted}>Для&nbsp;«{sku.name}» нет доступных обработок</p>;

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
          Обработки: <b>+{calcExtrasCost(extras, extrasCatalog)}&nbsp;₽</b> за&nbsp;штуку, выбрано {extras.length}
        </p>
      )}
    </div>
  );
}
