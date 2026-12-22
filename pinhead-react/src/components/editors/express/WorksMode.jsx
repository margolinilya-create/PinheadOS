import { useShallow } from 'zustand/react/shallow';
import { useStore } from '../../../store/useStore';
import kit from '../../../ui/kit.module.css';
import { typograph } from '../../../utils/typograph';
import ModelSelect from './ModelSelect';
import QtyField from './QtyField';
import ExpressExtras from './ExpressExtras';
import ExpressEmpty from './ExpressEmpty';
import ExpressSum from './ExpressSum';
import { extrasFor, rub } from './expressModel';
import { worksQuote } from './worksModel';

/** «Обработки»: прибавка к цене изделия за выбранные работы */
export default function WorksMode({ form, onChange }) {
  const { skuCatalog, extrasCatalog } = useStore(
    useShallow((st) => ({ skuCatalog: st.skuCatalog, extrasCatalog: st.extrasCatalog })),
  );
  const { skuCode, qty, selected } = form;
  const sku = skuCatalog.find((x) => x.code === skuCode) || null;
  const extras = extrasFor(sku, extrasCatalog);
  const calc = sku && qty > 0 && selected.length > 0 ? worksQuote({ sku, qty, selected, extrasCatalog }) : null;
  const patch = (next) => onChange({ ...form, ...next });

  return (
    <div className={kit.split}>
      <div className={`${kit.card} ${kit.block}`}>
        <div className={kit.fields}>
          <ModelSelect label="Модель" catalog={skuCatalog} value={skuCode} onChange={(code) => patch({ skuCode: code, selected: [] })} />
          <QtyField label="Тираж, шт" value={qty} hint="От тиража зависит наценка" onChange={(v) => patch({ qty: v })} />
        </div>
        {extras.length > 0 && (
          <ExpressExtras
            extras={extras}
            selected={selected}
            total={calc?.works || 0}
            onToggle={(code) => patch({
              selected: selected.includes(code) ? selected.filter((c) => c !== code) : [...selected, code],
            })}
          />
        )}
        {sku && extras.length === 0 && <p className={kit.note}>У&nbsp;этой модели обработок нет.</p>}
      </div>

      <WorksResult sku={sku} qty={qty} calc={calc} extras={extras} />
    </div>
  );
}

function WorksResult({ sku, qty, calc, extras }) {
  if (!sku) return <ExpressEmpty title="Выберите модель">Обработки у&nbsp;каждого изделия свои.</ExpressEmpty>;
  if (qty < 1) return <ExpressEmpty title="Укажите тираж">От него зависит наценка.</ExpressEmpty>;
  if (!calc) return <ExpressEmpty title="Отметьте обработки">Покажем прибавку к&nbsp;цене изделия.</ExpressEmpty>;
  const included = calc.included.map((c) => extras.find((e) => e.code === c)?.name).filter(Boolean);
  return (
    <div className={`${kit.card} ${kit.block}`}>
      <h2>{typograph(sku.name)}</h2>
      <dl className={kit.price}>
        <dt>Работы в&nbsp;себестоимости</dt>
        <dd>{rub(calc.works)}</dd>
        <dt className={kit.total}>К&nbsp;цене изделия за&nbsp;штуку</dt>
        <dd className={kit.total}>+{rub(calc.unit)}</dd>
      </dl>
      <ExpressSum label={<>За&nbsp;{qty.toLocaleString('ru-RU')}&nbsp;шт</>} value={rub(calc.total)} />
      <p className={kit.muted}>
        На&nbsp;работы ложатся накладные {Math.round(calc.overheadPct * 100)}&nbsp;% и&nbsp;наценка {Math.round(calc.markupPct * 100)}&nbsp;%.
      </p>
      {included.length > 0 && <p className={kit.muted}>{typograph(`Уже в цене пошива: ${included.join(', ').toLowerCase()}`)}</p>}
    </div>
  );
}
