/** «Ткани и поставщики»: отбор тканей по поиску и виду изделия, поставщики и палитра. Цен здесь нет */
import { SKU_CATEGORIES } from '../../data/skuCatalog';
import type { Fabric, SkuItem } from '../../types/catalog';
import { searchFabrics } from '../../utils/materialSearch';
import { fabricSupplierNamesOf, offeredColors } from '../catalog/suppliers';
import type { PaletteColor, Supplier } from '../catalog/types';

const NO_SUPPLIER = 'Не указан';

const supplierName = (f: Fabric): string => f.supplier?.trim() || NO_SUPPLIER;

/** Названия видов изделий по id; незнакомые id из справочника не показываются */
export function categoryNames(ids: readonly string[] | undefined): string[] {
  return SKU_CATEGORIES.filter((c) => ids?.includes(c.id)).map((c) => c.name);
}

/** Виды изделий, для которых в справочнике есть хоть одна ткань */
export function fabricCategories(fabrics: readonly Fabric[]) {
  return SKU_CATEGORIES.filter((c) => fabrics.some((f) => f.forCategories?.includes(c.id)));
}

interface ViewInput {
  fabrics: readonly Fabric[];
  skus: readonly SkuItem[];
  supplier: string;
  query: string;
  cat: string;
}

/** Поставщики с найденными тканями, выбранный из них и его ткани */
export function fabricsView({ fabrics, skus, supplier, query, cat }: ViewInput) {
  const inCat = fabrics
    .filter((f) => !cat || f.forCategories?.includes(cat))
    .map((f) => ({ ...f, supplier: supplierName(f) }));
  const found = searchFabrics(inCat, query, SKU_CATEGORIES, [...skus]);
  const names = fabricSupplierNamesOf(found);
  const current = names.includes(supplier) ? supplier : names[0] ?? '';
  return {
    suppliers: names.map((name) => ({ name, count: found.filter((f) => f.supplier === name).length })),
    current,
    list: found.filter((f) => f.supplier === current),
  };
}

/** Цвета палитры по группам; без группы или с незнакомой — в конце без заголовка */
export function paletteGroups(palette: Supplier): { id: string; label: string; colors: PaletteColor[] }[] {
  const colors = offeredColors(palette);
  const { groups } = palette.palette;
  const rest = colors.filter((c) => !groups.some((g) => g.id === c.group));
  return [
    ...groups.map((g) => ({ ...g, colors: colors.filter((c) => c.group === g.id) })),
    { id: '', label: '', colors: rest },
  ].filter((g) => g.colors.length > 0);
}
