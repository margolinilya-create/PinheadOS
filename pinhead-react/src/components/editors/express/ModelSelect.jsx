import { useMemo } from 'react';
import { SKU_CATEGORIES } from '../../../data/skuCatalog';
import ExpressField from './ExpressField';

const CAT_NAMES = Object.fromEntries(SKU_CATEGORIES.map((c) => [c.id, c.name]));

/** Выбор модели каталога по группам */
export default function ModelSelect({ label, catalog, value, onChange }) {
  const categories = useMemo(() => {
    const cats = {};
    for (const item of catalog) (cats[item.category] ||= []).push(item);
    return Object.entries(cats);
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
