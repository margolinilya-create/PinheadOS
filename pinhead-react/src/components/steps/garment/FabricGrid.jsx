import { useStore } from '../../../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { FABRICS_CATALOG_DEFAULT, LAYER1_TYPES } from '../../../data';
import { useState } from 'react';
import { isAccessory } from '../../../utils/pricing';
import { searchFabrics } from '../../../utils/materialSearch';
import { SKU_CATEGORIES } from '../../../data/skuCatalog';
import { colorSupplierOf } from '../../../utils/colorSupplier';
import { offeredColors, supplierForFabric } from '../../../orderstudio/catalog/suppliers';
import { TIER_LABELS, densityTier, groupByDensity } from '../../../orderstudio/catalog/fabricDensity';
import { Icon } from '../../../erp/components/Icon';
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

  let fabrics;
  let catalogFabrics = [];
  if (sku?.category) {
    catalogFabrics = fabricsCatalog.filter(f => (f.forCategories || []).includes(sku.category));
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
        meta: [f.composition, f.density ? f.density + ' г/м²' : null].filter(Boolean).join(' · '),
        sub: f.supplier,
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
    fabrics = fallbackFabrics.map(f => ({ key: f.code, name: f.name, meta: f.composition + (f.density ? ' ' + f.density + ' г/м²' : ''), sub: f.supplier, priceKey: f.code }));
  }

  if (!fabrics.length && !query.trim()) return null;

  const groups = query.trim() ? null : groupByDensity(sku?.category, fabrics);
  const selectedTier = densityTier(sku?.category, fabricsCatalog.find(f => f.code === fabric)?.density);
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
      <div className={panel.sectionLabel} id="garment-fabric-title">Ткань</div>
      {(fabrics.length >= SEARCH_FROM || query) && (
        <input className={`${panel.search} ${styles.search}`} value={query} onChange={e => setQuery(e.target.value)}
          placeholder="Поставщик, ткань, плотность: «тонитекс футер 380»" aria-label="Поиск ткани" />
      )}
      {query.trim() && fabrics.length === 0 && (
        <div className={styles.notFound} role="alert">Ткань не найдена — уточните запрос. Без ткани цена не считается.</div>
      )}
      {groups && (
        <div className={styles.tiers} role="group" aria-label="Плотность ткани">
          {groups.map(g => (
            <button
              key={g.tier}
              type="button"
              className={styles.tier}
              aria-pressed={g.tier === tier}
              onClick={() => setPickedTier(g.tier)}
            >
              <span className={styles.tierName}>{TIER_LABELS[g.tier]}</span>
              <span className={styles.tierRange}>{g.range}</span>
            </button>
          ))}
        </div>
      )}
      <div className={styles.grid}>
        {shown.map(f => (
          <div
            key={f.key}
            className={`${styles.option}${fabric === f.key ? ` ${styles.selected}` : ''}`}
            role="button"
            tabIndex={0}
            aria-pressed={fabric === f.key}
            aria-disabled={readOnly || undefined}
            onClick={() => handleSelectFabric(f)}
            onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleSelectFabric(f); } }}
          >
            <div className={styles.check}>{fabric === f.key && <Icon name="check" size={14} />}</div>
            <div className={styles.info}>
              <div className={styles.name}>{f.name}</div>
              <div className={styles.desc}>{f.meta} · {f.sub}</div>
            </div>
          </div>
        ))}
      </div>
      {fabric && fabricEntry && <div className={styles.colorCount}>Доступные цвета: {colorCount}</div>}
    </section>
  );
}
