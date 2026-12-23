import { useMemo } from 'react';
import { SKU_CATEGORIES } from '../../../data/skuCatalog';
import { GARMENT_LAYERS, SHELF_NAMES, shelfOf } from '../../../utils/garmentLayers';
import ExpressField from './ExpressField';

const CAT_NAMES = Object.fromEntries(SKU_CATEGORIES.map((c) => [c.id, SHELF_NAMES[c.id] ?? c.name]));
const SHELVES = GARMENT_LAYERS.flatMap((l) => l.categories);
const shelfOrder = (id) => (SHELVES.includes(id) ? SHELVES.indexOf(id) : SHELVES.length);

/** Выбор модели каталога по группам, в порядке слоёв одежды */
export default function ModelSelect({ label, catalog, value, onChange }) {
  const categories = useMemo(() => {
    const cats = {};
    for (const item of catalog) (cats[shelfOf(item)] ||= []).push(item);
    return Object.entries(cats).sort(([a], [b]) => shelfOrder(a) - shelfOrder(b));
  }, [catalog]);
  return (
    <ExpressField as="select" label={label} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">— Выберите —</option>
      {categories.length === 0 && <option disabled>{'Каталог загружается…'}</option>}
      {categories.map(([cat, items]) => (
        <optgroup key={cat} label={CAT_NAMES[cat] || cat}>
          {items.map((x) => <option key={x.code} value={x.code}>{x.name}</option>)}
        </optgroup>
      ))}
    </ExpressField>
  );
}
