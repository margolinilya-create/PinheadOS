import BufferedInput from '../screens/BufferedInput';
import { formatMoney, parseMoney } from '../screens/fieldParse';
import { Select } from '../../ui/kit';
import kit from '../../ui/kit.module.css';
import styles from './Order.module.css';

/**
 * Скидка на заказ: размер и вид (% или ₽). Вид хранится и при нулевой сумме:
 * `null` на пустом поле сбрасывал «₽» обратно на «%», и набранные 1000 ₽
 * превращались в 1000 %.
 */
export default function DiscountField({ discount, onChange }) {
  const d = discount ?? { mode: 'pct', value: 0 };
  const set = (patch) => {
    const next = { ...d, ...patch };
    const cap = next.mode === 'pct' ? 100 : Infinity;
    onChange({ mode: next.mode, value: Math.min(cap, Math.max(0, next.value || 0)) });
  };
  return (
    <div className={kit.field}>Скидка на&nbsp;заказ
      <div className={styles.discount}>
        <BufferedInput
          className={kit.input}
          aria-label="Размер скидки"
          inputMode="decimal"
          value={d.value || null}
          format={formatMoney}
          parse={parseMoney}
          onCommit={(v) => set({ value: v ?? 0 })}
        />
        <Select aria-label="Вид скидки" value={d.mode} onChange={(e) => set({ mode: e.target.value })}>
          <option value="pct">%</option>
          <option value="sum">₽</option>
        </Select>
      </div>
    </div>
  );
}
