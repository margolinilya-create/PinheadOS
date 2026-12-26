import { useId } from 'react';
import { useStore } from '../../store/useStore';
import { getPrices } from '../../utils/pricing';
import { EMB_DOP_LABELS, embDopOf } from '../../utils/printRules';
import { FLEX_MAX_COLORS, SCREEN_MAX_COLORS } from '../../utils/pricingCore';
import { Select, Seg } from '../../ui/kit';
import BufferedInput from './BufferedInput';
import { SCREEN_EFFECTS, EMBROIDERY_EFFECTS } from './labels';
import { formatPantone, parseIntIn, parsePantone } from './fieldParse';
import kit from '../../ui/kit.module.css';

const DOPS = [{ value: '', label: 'Нет' }, ...Object.entries(EMB_DOP_LABELS).map(([value, label]) => ({ value, label }))];

/**
 * Поля самой техники: «Доп» вышивки, число цветов, заполнение, эффект и Pantone.
 * Одни и те же в строке нанесения (`PrintRow`) и в окне нанесений (`TechFields`).
 * `pantoneLabel` — у вышивки в окне это цвета ниток: своего поля ниток в заказе нет.
 */
export default function PrintTechFields({ print, onChange, pantone = true, pantoneLabel }) {
  const id = useId();
  const m = print.method;
  const prices = useStore((s) => s.prices) ?? getPrices();
  // Потолок — тот же, что у формулы: больше цветов в ТЗ, чем в цене, не уходит
  const maxColors = m === 'heat_transfer' ? FLEX_MAX_COLORS : SCREEN_MAX_COLORS;
  const effects = m === 'silkscreen' ? SCREEN_EFFECTS : m === 'embroidery' ? EMBROIDERY_EFFECTS : null;

  return (
    <>
      {m === 'embroidery' && (
        <div className={`${kit.field} ${kit.wide}`}>
          <span aria-hidden="true">Доп</span>
          <Seg
            label="Доп"
            value={embDopOf(print.effects)}
            options={DOPS}
            onChange={(dop) => onChange({ effects: [...print.effects.filter((f) => !(f in EMB_DOP_LABELS)), dop].filter(Boolean) })}
          />
        </div>
      )}
      {(m === 'silkscreen' || m === 'heat_transfer') && (
        <label className={kit.field}>Цветов
          <BufferedInput className={kit.input} inputMode="numeric" value={print.colors} format={String} parse={parseIntIn(1, maxColors)} onCommit={(colors) => onChange({ colors })} />
        </label>
      )}
      {/* Заполнение в прайсе одно на всех — в нанесении его не спрашиваем */}
      {m === 'embroidery' && !prices.embFill && (
        <label className={kit.field}>Заполнение, %
          <BufferedInput className={kit.input} inputMode="numeric" value={Math.round(print.fill * 100)} format={String} parse={parseIntIn(10, 100)} onCommit={(pct) => onChange({ fill: pct / 100 })} />
        </label>
      )}
      {effects && (
        <label className={kit.field} htmlFor={`${id}-special`}>Эффект
          <Select id={`${id}-special`} value={print.special} onChange={(e) => onChange({ special: e.target.value })}>
            {effects.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}
          </Select>
        </label>
      )}
      {pantone && (
        <label className={`${kit.field}${pantoneLabel ? ` ${kit.wide}` : ''}`}>{pantoneLabel ?? 'Pantone (через запятую)'}
          <BufferedInput
            className={kit.input}
            value={print.pantone}
            format={formatPantone}
            parse={parsePantone}
            onCommit={(list) => onChange({ pantone: list })}
            placeholder="186 C, Black C"
          />
        </label>
      )}
    </>
  );
}
