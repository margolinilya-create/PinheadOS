import { useShallow } from 'zustand/react/shallow';
import { useStore } from '../../../store/useStore';
import kit from '../../../ui/kit.module.css';
import { ScrollBox } from '../../../ui/ScrollBox';
import { typograph } from '../../../utils/typograph';
import ExpressField from './ExpressField';
import ModelSelect from './ModelSelect';
import QtyField from './QtyField';
import ExpressEmpty from './ExpressEmpty';
import { fabricsFor, rub } from './expressModel';
import { BIG_SIZE_M, bigTotal, fabricPlan } from './fabricModel';
import s from '../ExpressCalc.module.css';

const num = (v) => v.toLocaleString('ru-RU', { maximumFractionDigits: 1 });
const fabricName = (f) => [f.name, f.composition, f.density && `${f.density}\u00a0г/м²`].filter(Boolean).join(', ');

/** «Ткань на тираж»: метры, килограммы и сумма закупки */
export default function FabricMode({ form, onChange }) {
  const { skuCatalog, fabricsCatalog, trimCatalog, usdRate } = useStore(
    useShallow((st) => ({
      skuCatalog: st.skuCatalog, fabricsCatalog: st.fabricsCatalog, trimCatalog: st.trimCatalog, usdRate: st.usdRate,
    })),
  );
  const { skuCode, supplier, fabricCode, qty, big } = form;
  const sku = skuCatalog.find((x) => x.code === skuCode) || null;
  const fits = sku ? fabricsFor(sku, fabricsCatalog) : [];
  const suppliers = [...new Set(fits.map((f) => f.supplier))];
  const fabrics = fits.filter((f) => f.supplier === supplier);
  const fabric = fabrics.find((f) => f.code === fabricCode) || null;
  const patch = (next) => onChange({ ...form, ...next });

  return (
    <div className={`${kit.split} ${s.even}`}>
      <div className={`${kit.card} ${kit.block}`}>
        <div className={kit.fields}>
          <ModelSelect label="Модель" catalog={skuCatalog} value={skuCode} onChange={(code) => patch({ skuCode: code, supplier: '', fabricCode: '' })} />
          <QtyField label="Тираж, шт" value={qty} onChange={(v) => patch({ qty: v })} />
          <ExpressField as="select" wide label="Поставщик" value={supplier} disabled={!sku} onChange={(e) => patch({ supplier: e.target.value, fabricCode: '' })}>
            <option value="">— Выберите —</option>
            {suppliers.map((name) => <option key={name} value={name}>{name}</option>)}
          </ExpressField>
          <ExpressField as="select" wide label="Ткань" value={fabricCode} disabled={!supplier} onChange={(e) => patch({ fabricCode: e.target.value })}>
            <option value="">— Выберите —</option>
            {fabrics.map((f) => <option key={f.code} value={f.code}>{fabricName(f)}</option>)}
          </ExpressField>
        </div>
        <p className={kit.label}>Из них больших размеров&nbsp;— на&nbsp;них уходит больше ткани</p>
        <div className={kit.fields}>
          {Object.entries(BIG_SIZE_M).map(([size, m]) => (
            <QtyField
              key={size}
              label={`${size}, шт`}
              value={big[size]}
              hint={`+${m.toLocaleString('ru-RU')}\u00a0м на\u00a0штуку`}
              onChange={(v) => patch({ big: { ...big, [size]: v } })}
            />
          ))}
        </div>
        {qty > 0 && bigTotal(big) > qty && (
          <p className={`${kit.note} ${kit.noteWarn}`} role="status">Больших размеров {bigTotal(big)}, а&nbsp;тираж&nbsp;— {qty}. Проверьте числа</p>
        )}
      </div>

      <FabricResult sku={sku} qty={qty} rows={sku && qty > 0 ? fabricPlan({ sku, fabric, qty, big, trimCatalog, usdRate }) : []} chosen={!!fabric} />
    </div>
  );
}

function FabricResult({ sku, qty, rows, chosen }) {
  if (!sku) return <ExpressEmpty title="Выберите модель">Покажем расход на&nbsp;тираж.</ExpressEmpty>;
  if (qty < 1) return <ExpressEmpty title="Укажите тираж">Расход появится здесь.</ExpressEmpty>;
  if (rows.length === 0) return <ExpressEmpty title="Нет норм расхода">У&nbsp;этой модели они не&nbsp;заполнены.</ExpressEmpty>;
  return (
    <div className={`${kit.card} ${kit.block}`} aria-live="polite">
      <h2>{typograph(`${sku.name}, ${qty.toLocaleString('ru-RU')} шт`)}</h2>
      <ScrollBox label="Расход на тираж">
        <table className={`${kit.table} ${s.rows}`}>
          <thead>
            <tr>
              <th scope="col">Полотно</th>
              <th scope="col">Количество</th>
              <th scope="col">Килограммы</th>
              <th scope="col">Закупка</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.kind}>
                <th scope="row">
                  {typograph(r.name ?? (r.kind === 'main' ? 'Основное полотно' : 'Отделочное полотно'))}
                  {r.supplier && <div className={kit.muted}>{r.supplier}</div>}
                </th>
                <td>{num(r.amount)}&nbsp;{r.unit === 'pcs' ? 'шт' : 'м'}</td>
                <td>{r.kg == null ? '—' : <>{num(r.kg)}&nbsp;кг</>}</td>
                <td>{r.cost == null ? '—' : rub(r.cost)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </ScrollBox>
      {!chosen && <p className={kit.muted}>Выберите ткань&nbsp;— посчитаем килограммы и&nbsp;закупку.</p>}
      <p className={kit.muted}>Основное полотно&nbsp;— с&nbsp;запасом 5&nbsp;%, отделка&nbsp;— без запаса.</p>
    </div>
  );
}
