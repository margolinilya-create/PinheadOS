import { useStore } from '../../../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { FABRICS_CATALOG_DEFAULT, LAYER1_TYPES } from '../../../data';
import { useState } from 'react';
import { isAccessory } from '../../../utils/pricing';
import { shelfOf } from '../../../utils/garmentLayers';
import { searchFabrics } from '../../../utils/materialSearch';
import { SKU_CATEGORIES } from '../../../data/skuCatalog';
import { colorSupplierOf } from '../../../utils/colorSupplier';
import { offeredColors, supplierForFabric } from '../../../orderstudio/catalog/suppliers';
import { TIER_LABELS, densityTier, groupByDensity } from '../../../orderstudio/catalog/fabricDensity';
import { Icon } from '../../../ui/Icon';
import kit from '../../../ui/kit.module.css';
import panel from './panel.module.css';
import styles from './FabricGrid.module.css';

const SEARCH_FROM = 6;

/**
 * Ткань позиции. У модели с категорией ткани делятся на ступени плотности
 * «Легче / Стандарт / Плотнее» (`fabricDensity`, 08.12): ступень — фильтр списка,
 * открыта ступень выбранной ткани, иначе стандарт. Поиск ищет по всему каталогу
 * и ступени не учитывает. Цены ткани за метр здесь нет — это себестоимость.
 *
 * `readOnly` — ткани видны, выбор закрыт (`aria-disabled`).
 */
export default function FabricGrid({ readOnly = false }) {
  const { type, fabric, selectFabric, setColorSupplier, sku, fabricsCatalog, colorSupplier, skuCatalog, suppliers } = useStore(
    useShallow(s => ({ type: s.type, fabric: s.fabric, selectFabric: s.selectFabric, setColorSupplier: s.setColorSupplier,
      sku: s.sku, fabricsCatalog: s.fabricsCatalog, colorSupplier: s.colorSupplier, skuCatalog: s.skuCatalog,
      suppliers: s.suppliers }))
  );
  const [query, setQuery] = useState('');
  const [pickedTier, setPickedTier] = useState(null);
  // Аксессуар без модели — ткани нет; шопперу по модели ткань выбирается (правка 13.10)
  if (isAccessory(type) && !sku?.category) return null;

  const shelf = sku?.category ? shelfOf(sku) : null;
  let fabrics;
  let catalogFabrics = [];
  if (sku?.category) {
    catalogFabrics = fabricsCatalog.filter(f => (f.forCategories || []).includes(shelf));
    // Per-SKU fabric restriction
    if (sku.allowedFabrics?.length) {
      catalogFabrics = catalogFabrics.filter(f => sku.allowedFabrics.includes(f.code));
    }
    const total = catalogFabrics.length;
    // Поиск — по всему каталогу: модель, поставщик, ткань (правка 13.10, п. 10)
    if (query.trim()) catalogFabrics = searchFabrics(fabricsCatalog, query, SKU_CATEGORIES, skuCatalog)
      .filter(f => !sku.allowedFabrics?.length || sku.allowedFabrics.includes(f.code));
    if (catalogFabrics.length > 0 || total >= SEARCH_FROM) {
      fabrics = catalogFabrics.map(f => ({
        key: f.code, name: f.name, density: f.density,
        composition: f.composition,
        supplier: f.supplier,
      }));
    }
  }
  if (!fabrics) {
    const layerCats = LAYER1_TYPES.includes(type)
      ? LAYER1_TYPES
      : ['hoodies','sweatshirts','halfzips','ziphoodies','pants','shorts','bombers'];
    const fallbackFabrics = FABRICS_CATALOG_DEFAULT.filter(f =>
      (f.forCategories || []).some(c => layerCats.includes(c)));
    fabrics = fallbackFabrics.map(f => ({ key: f.code, name: f.name, density: f.density, composition: f.composition, supplier: f.supplier }));
  }

  if (!fabrics.length && !query.trim()) return null;

  const groups = query.trim() ? null : groupByDensity(shelf, fabrics);
  const selectedTier = densityTier(shelf, fabricsCatalog.find(f => f.code === fabric)?.density);
  const tier = groups?.find(g => g.tier === (pickedTier ?? selectedTier ?? 'standard'))?.tier ?? groups?.[0]?.tier;
  const shown = groups ? groups.find(g => g.tier === tier).fabrics : fabrics;

  const handleSelectFabric = (f) => {
    if (readOnly) return;
    selectFabric(f.key);
    const catEntry = catalogFabrics.find(cf => cf.code === f.key);
    // Палитра — по справочнику «Поставщики и палитры»: привязка или палитра по умолчанию
    if (catEntry) {
      const sup = colorSupplierOf(catEntry.supplier || '', suppliers);
      if (sup !== colorSupplier) setColorSupplier(sup);
    }
  };

  // Сколько цветов предложит ColorPicker: активные цвета палитры ткани
  const fabricEntry = fabricsCatalog.find(f => f.code === fabric);
  const colorCount = offeredColors(fabricEntry ? supplierForFabric(fabricEntry, suppliers) : null).length;

  return (
    <section className={panel.section} aria-labelledby="garment-fabric-title">
      <span className={panel.srOnly} id="garment-fabric-title">Ткань</span>
      {(fabrics.length >= SEARCH_FROM || query) && (
        <div className={panel.search}>
          <Icon name="search" />
          <input className={kit.input} value={query} onChange={e => setQuery(e.target.value)}
            placeholder="Поставщик, ткань, плотность: «тонитекс футер 380»" aria-label="Поиск ткани" />
        </div>
      )}
      {query.trim() && fabrics.length === 0 && (
        <p className={`${kit.note} ${kit.noteWarn}`} role="alert">Ткань не&nbsp;найдена&nbsp;— уточните запрос. Без&nbsp;ткани цена не&nbsp;считается.</p>
      )}
      {groups && (
        <div className={`${kit.groups} ${styles.tiers}`} role="group" aria-label="Плотность ткани">
          {groups.map(g => (
            <button
              key={g.tier}
              type="button"
              className={kit.group}
              aria-pressed={g.tier === tier}
              onClick={() => setPickedTier(g.tier)}
            >
              {TIER_LABELS[g.tier]}
              <small>{g.range}</small>
            </button>
          ))}
        </div>
      )}
      <div className={styles.grid}>
        {shown.map(f => (
          <button
            key={f.key}
            type="button"
            className={`${kit.tile} ${styles.option}`}
            aria-pressed={fabric === f.key}
            aria-disabled={readOnly || undefined}
            // Имя одной строкой: по нему ткань ищут читалка и e2e
            aria-label={`${f.name} ${[f.composition, f.density && `${f.density} г/м²`, f.supplier].filter(Boolean).join(' · ')}`}
            onClick={() => handleSelectFabric(f)}
          >
            <b>{f.name}</b>
            <span className={styles.mix}>{f.composition}</span>
            <span className={styles.meta}>
              {f.density ? <span className={styles.gsm}>{f.density} г/м²</span> : null}
              <span className={styles.supplier}>{f.supplier}</span>
            </span>
            {fabric === f.key && <span className={kit.picked} aria-hidden="true"><Icon name="check" /></span>}
          </button>
        ))}
      </div>
      {fabric && fabricEntry && <p className={styles.colorCount}>Доступные цвета: {colorCount}</p>}
    </section>
  );
}
