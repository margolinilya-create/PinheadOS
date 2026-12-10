import { useShallow } from 'zustand/react/shallow';
import { useStore } from '../../store/useStore';
import { mockupSrc } from '../../components/steps/garment/garmentMockup';
import { Icon } from '../../erp/components/Icon';
import BufferedInput from '../screens/BufferedInput';
import { formatMoney, parseMoney } from '../screens/fieldParse';
import { ISSUE_LABELS, rub } from '../screens/labels';
import { findPaletteColor } from '../catalog/suppliers';
import { colorCodeOf } from '../wizard/wizardAdapter';
import { sanitizeHex } from '../../utils/sanitizeHex';
import { itemColor, itemQty, readySteps } from './itemSummary';

/** Цвет силуэта; не распознан — нейтральный серый, как на холсте */
const NEUTRAL_HEX = '#d9d9d9';
import sales from '../screens/Sales.module.css';
import styles from './ItemAside.module.css';

/**
 * Итог позиции справа (конструктор изделия, 10.12): силуэт в цвете ткани,
 * готовность обязательного и цена позиции. Цена — только продажная
 * (`unit`, `total`): себестоимость и маржу продавец здесь не видит.
 * Шаг готовности — кнопка: раскрывает свой раздел (`onOpenSection`).
 */
export default function ItemAside({ item, price, readOnly, onChange, onOpenSection, onOpenDesign, onOpenSummary }) {
  const { type, suppliers } = useStore(useShallow((s) => ({ type: s.type, suppliers: s.suppliers })));
  const color = itemColor(item);
  const code = color ? colorCodeOf(color, suppliers ?? []) : '';
  const paletteHex = code ? findPaletteColor(code, suppliers ?? [])?.hex : undefined;
  const hex = paletteHex && sanitizeHex(paletteHex) === paletteHex ? paletteHex : NEUTRAL_HEX;
  const src = mockupSrc(type, hex);
  const steps = readySteps(item);
  const done = steps.filter((s) => s.done).length;
  const qty = itemQty(item);
  const name = item.product_type.trim() || 'Модель не выбрана';

  return (
    <aside className={styles.aside} aria-label="Итог позиции">
      <figure className={styles.preview}>
        {src
          ? <img src={src} alt={color ? `${name}, ${color}` : name} className={styles.mockup} />
          : <span className={styles.noMockup}><Icon name="shirt" size={40} /></span>}
        <figcaption className={styles.caption}>
          <span className={styles.name}>{name}</span>
          {color && <span className={styles.color}>{color}</span>}
        </figcaption>
      </figure>

      <section className={styles.block} aria-labelledby="aside-ready">
        <h3 id="aside-ready" className={styles.blockTitle}>
          Готовность <span className={styles.count}>{done} из&nbsp;{steps.length}</span>
        </h3>
        <progress className={styles.bar} max={steps.length} value={done} aria-labelledby="aside-ready" />
        <ul className={styles.steps}>
          {steps.map((s) => (
            <li key={s.key}>
              {s.done ? (
                <span className={styles.stepDone}><Icon name="check" size={14} /> {s.label}</span>
              ) : (
                <button type="button" className={styles.stepTodo} onClick={() => onOpenSection(s.key === 'model' ? 'model' : s.key)}>
                  {s.label}
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className={styles.block} aria-labelledby="aside-price">
        <h3 id="aside-price" className={styles.blockTitle}>Цена позиции</h3>
        <dl className={styles.prices}>
          <dt>Расчётная за&nbsp;штуку</dt>
          <dd data-testid="calc-unit">{rub(price?.calc_unit)}</dd>
          <dt>Тираж</dt>
          <dd>{qty > 0 ? `${qty.toLocaleString('ru-RU')}\u00a0шт` : '—'}</dd>
          <dt className={styles.total}>Итого позиции</dt>
          <dd className={styles.total}>{qty > 0 ? rub(price?.total) : '—'}</dd>
        </dl>
        <fieldset className={styles.manual} disabled={readOnly}>
          <label className={sales.field}>Ручная цена за&nbsp;штуку
            <BufferedInput
              className={sales.input}
              inputMode="decimal"
              value={item.manual_unit_price}
              format={formatMoney}
              parse={parseMoney}
              onCommit={(v) => onChange({ manual_unit_price: v })}
              placeholder="пусто — расчётная"
            />
          </label>
        </fieldset>
        {/* Пока модель не выбрана, замечания цены — шум: готовность и так ведёт к модели */}
        {steps[0].done && (price?.issues ?? []).map((iss) => <div key={iss} className={sales.issue}>{ISSUE_LABELS[iss]}</div>)}
      </section>

      <div className={styles.actions}>
        <button type="button" className="btn btn-primary" onClick={onOpenSummary}>ТЗ, цена и&nbsp;КП</button>
        <button type="button" className="btn btn-secondary" onClick={onOpenDesign}>Дизайн и&nbsp;превью</button>
      </div>
    </aside>
  );
}
