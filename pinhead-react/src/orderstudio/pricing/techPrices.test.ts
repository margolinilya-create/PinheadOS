import { describe, it, expect } from 'vitest';
import { techUnitPrices } from './techPrices';
import { priceOrder, DEFAULT_PRICE_RULES } from './priceOrder';
import type { PriceCatalogs } from './priceOrder';
import type { PricesExt } from '../../utils/pricingCore';
import { newSalesItem, newSalesOrder, newSalesPrint } from '../model/factory';
import { PRICES } from '../../data/prices';
import { SKU_CATALOG_DEFAULT } from '../../data/skuCatalog';
import { FABRICS_CATALOG_DEFAULT, TRIM_CATALOG_DEFAULT } from '../../data/fabricsCatalog';
import { EXTRAS_CATALOG_DEFAULT } from '../../data/extras';
import type { SkuItem } from '../../types/catalog';

const CAT: PriceCatalogs = {
  skuCatalog: SKU_CATALOG_DEFAULT as unknown as SkuItem[],
  fabricsCatalog: FABRICS_CATALOG_DEFAULT,
  trimCatalog: TRIM_CATALOG_DEFAULT,
  extrasCatalog: EXTRAS_CATALOG_DEFAULT,
  usdRate: 92,
};

const print = newSalesPrint({ key: 'p', method: 'dtf', width_mm: 200, height_mm: 100, colors: 1 });
const item = newSalesItem({
  kind: 'sku', sku_code: CAT.skuCatalog[2].code, fabric_code: 'medas-kulirnaya-100-160', prints: [print],
  size_grid: { sizes: ['M'], rows: [{ color: 'Чёрный', sizes: { M: 60 } }] },
});
const order = newSalesOrder({ items: [item] });
const price = (o: typeof order) => priceOrder(o, PRICES as PricesExt, CAT, DEFAULT_PRICE_RULES);

describe('techUnitPrices — цена нанесения за штуку у каждой техники', () => {
  it('та же формула с подменой техники; без конструктора цен — ничего', () => {
    expect(techUnitPrices(price, order, item, 'p', ['silkscreen', 'dtf', 'sublimation'])).toEqual({ silkscreen: 128, dtf: 125 });
  });

  it('позицию заказа не меняет', () => {
    techUnitPrices(price, order, item, 'p', ['silkscreen']);
    expect(item.prints[0].method).toBe('dtf');
  });
});
