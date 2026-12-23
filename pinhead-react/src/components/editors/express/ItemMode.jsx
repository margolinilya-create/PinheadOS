import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useStore } from '../../../store/useStore';
import { materialPrice } from '../../../utils/costRules';
import kit from '../../../ui/kit.module.css';
import ExpressField from './ExpressField';
import ExpressZones from './ExpressZones';
import ExpressExtras from './ExpressExtras';
import ExpressTotals from './ExpressTotals';
import ModelSelect from './ModelSelect';
import { extrasFor, fabricsFor, initZoneData, quote, toggleZone, withTech, zonesOf } from './expressModel';

function fabricLabel(f, usdRate) {
  const density = f.density ? ` ${f.density} г` : '';
  const composition = f.composition ? ` (${f.composition})` : '';
  return `${f.name}${density}${composition}, ${Math.round(materialPrice(f, usdRate) || 0)} ₽/м, ${f.supplier}`;
}

/** «Изделие»: цена изделия с нанесением. Ввод держит экран — он переживает смену режима */
export default function ItemMode({ form, onChange }) {
  const { skuCatalog, fabricsCatalog, trimCatalog, extrasCatalog, usdRate } = useStore(
    useShallow((st) => ({
      skuCatalog: st.skuCatalog, fabricsCatalog: st.fabricsCatalog, trimCatalog: st.trimCatalog,
      extrasCatalog: st.extrasCatalog, usdRate: st.usdRate,
    })),
  );
  const { skuCode, fabricCode, qty, zoneData, selectedExtras } = form;

  const sku = useMemo(() => skuCatalog.find((x) => x.code === skuCode) || null, [skuCode, skuCatalog]);
  const fabric = useMemo(() => fabricsCatalog.find((f) => f.code === fabricCode) || null, [fabricCode, fabricsCatalog]);
  const fabrics = useMemo(() => fabricsFor(sku, fabricsCatalog), [sku, fabricsCatalog]);
  const zones = useMemo(() => zonesOf(sku), [sku]);
  const extras = useMemo(() => extrasFor(sku, extrasCatalog), [sku, extrasCatalog]);

  const calc = useMemo(() => (sku ? quote({
    sku, fabric, qty, zones: zoneData, extras: selectedExtras, fabricsCatalog, trimCatalog, extrasCatalog, usdRate,
  }) : null), [sku, fabric, qty, zoneData, selectedExtras, fabricsCatalog, trimCatalog, extrasCatalog, usdRate]);

  const patch = (next) => onChange({ ...form, ...next });
  const changeSku = (code) => patch({
    skuCode: code,
    fabricCode: '',
    selectedExtras: [],
    zoneData: initZoneData(zonesOf(skuCatalog.find((x) => x.code === code) || null)),
  });
  const toggleExtra = (code) => patch({
    selectedExtras: selectedExtras.includes(code) ? selectedExtras.filter((c) => c !== code) : [...selectedExtras, code],
  });
  const setZone = (id, entry) => patch({ zoneData: { ...zoneData, [id]: entry } });

  return (
    <div className={kit.split}>
      <div className={`${kit.card} ${kit.block}`}>
        <div className={kit.fields}>
          <ModelSelect label="Изделие" catalog={skuCatalog} value={skuCode} onChange={changeSku} />

          <ExpressField
            type="number"
            inputMode="numeric"
            min="1"
            label="Тираж, шт"
            value={qty}
            onChange={(e) => patch({ qty: Math.max(1, parseInt(e.target.value, 10) || 1) })}
          />

          <ExpressField
            as="select"
            wide
            label="Ткань"
            value={fabricCode}
            hint={sku && !fabric ? 'Без ткани показана базовая цена пошива' : undefined}
            onChange={(e) => patch({ fabricCode: e.target.value })}
          >
            <option value="">— Выберите —</option>
            {fabrics.map((f) => <option key={f.code} value={f.code}>{fabricLabel(f, usdRate)}</option>)}
          </ExpressField>
        </div>

        {sku && (
          <ExpressZones
            zones={zones}
            data={zoneData}
            qty={qty}
            fabricCode={fabric?.code}
            onToggle={(id) => patch({ zoneData: toggleZone(zoneData, id) })}
            onTech={(id, tech) => setZone(id, withTech(zoneData[id], tech))}
            onParam={(id, key, val) => setZone(id, { ...zoneData[id], [key]: val })}
          />
        )}

        {sku && extras.length > 0 && (
          <ExpressExtras extras={extras} selected={selectedExtras} total={calc?.extrasCost || 0} onToggle={toggleExtra} />
        )}
      </div>

      <ExpressTotals calc={calc} qty={qty} />
    </div>
  );
}
