import { describe, it, expect } from 'vitest';
import { gridToQty, qtyTiers, scaleMarks, scalePos, unitAtQty } from './qtyScale';
import { priceOrder, DEFAULT_PRICE_RULES } from './priceOrder';
import type { PriceCatalogs } from './priceOrder';
import type { PricesExt } from '../../utils/pricingCore';
import { newSalesItem, newSalesOrder, newSalesPrint } from '../model/factory';
import { PRICES } from '../../data/prices';
import { SKU_CATALOG_DEFAULT } from '../../data/skuCatalog';
import { FABRICS_CATALOG_DEFAULT, TRIM_CATALOG_DEFAULT } from '../../data/fabricsCatalog';
import { EXTRAS_CATALOG_DEFAULT } from '../../data/extras';
import type { SkuItem } from '../../types/catalog';

const TIERS = [25, 50, 100, 200, 300, 500, 1000, 3000, 5000, 10000];

describe('scalePos — место тиража на шкале', () => {
  it('ступени стоят через равные промежутки', () => {
    expect(scaleMarks(TIERS)).toEqual([25, 50, 100, 200, 300, 500]);
    expect(scalePos(0, TIERS)).toBe(0);
    expect(scalePos(25, TIERS)).toBeCloseTo(14.29, 2);
    expect(scalePos(75, TIERS)).toBeCloseTo(35.71, 2);
    expect(scalePos(500, TIERS)).toBeCloseTo(85.71, 2);
  });

  it('последняя отметка и всё, что больше, — полная шкала', () => {
    expect(scalePos(1000, TIERS)).toBe(100);
    expect(scalePos(25000, TIERS)).toBe(100);
  });

  it('ступени прайса — только вместе с его группами наценки', () => {
    expect(qtyTiers({ markupTiers: [10, 40], markupGroups: { A: [0.9, 0.5] } })).toEqual([10, 40]);
    expect(qtyTiers({ markupTiers: [10, 40] })).toEqual(TIERS);
  });
});

describe('gridToQty — тот же ряд размеров на другой тираж', () => {
  it('доли прежние, сумма точная', () => {
    const grid = { sizes: ['S', 'M', 'L'], rows: [{ color: 'Чёрный', sizes: { S: 10, M: 20, L: 15 } }] };
    expect(gridToQty(grid, 50).rows).toEqual([{ color: 'Чёрный', sizes: { S: 11, M: 22, L: 17 } }]);
  });

  it('пустая сетка остаётся пустой', () => {
    const grid = { sizes: ['S'], rows: [{ color: 'Чёрный', sizes: { S: 0 } }] };
    expect(gridToQty(grid, 50)).toBe(grid);
  });
});

describe('unitAtQty — цена штуки на другом тираже', () => {
  const CAT: PriceCatalogs = {
    skuCatalog: SKU_CATALOG_DEFAULT as unknown as SkuItem[],
    fabricsCatalog: FABRICS_CATALOG_DEFAULT,
    trimCatalog: TRIM_CATALOG_DEFAULT,
    extrasCatalog: EXTRAS_CATALOG_DEFAULT,
    usdRate: 92,
  };
  const item = newSalesItem({
    kind: 'sku', sku_code: CAT.skuCatalog[2].code, fabric_code: 'medas-kulirnaya-100-160',
    prints: [newSalesPrint({ method: 'silkscreen', width_mm: 200, height_mm: 100, colors: 1, sizes: ['L'] })],
    size_grid: { sizes: ['M', 'L'], rows: [{ color: 'Чёрный', sizes: { M: 30, L: 30 } }] },
  });
  const order = newSalesOrder({ items: [item] });
  const price = (o: typeof order) => priceOrder(o, PRICES as PricesExt, CAT, DEFAULT_PRICE_RULES);

  it('та же формула заказа; группа нанесения растёт вместе с тиражом', () => {
    const at100 = price({ ...order, items: [{ ...item, size_grid: { sizes: ['M', 'L'], rows: [{ color: 'Чёрный', sizes: { M: 50, L: 50 } }] } }] });
    expect(unitAtQty(price, order, item, 100)).toBe(at100.items[0].unit);
    expect(unitAtQty(price, order, item, 100)).toBeLessThan(price(order).items[0].unit);
  });

  it('позицию заказа не меняет', () => {
    unitAtQty(price, order, item, 200);
    expect(item.size_grid.rows[0].sizes).toEqual({ M: 30, L: 30 });
  });
});
