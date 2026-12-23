/**
 * Шкала тиража: ступени наценки, место тиража на шкале и цена штуки на
 * следующей ступени. Своей формулы здесь нет — цену считает расчёт заказа.
 */
import { MARKUP_TIERS, type CostPrices } from '../../utils/costRules';
import { gridQty } from '../model/factory';
import type { SalesGrid, SalesItem, SalesOrder } from '../model/types';
import type { OrderPrice } from './priceOrder';

/** Дальше ступени редкие, а подписи на шкале слипаются */
const LAST_MARK = 500;

/** Ступени тиража из прайса — тем же правилом, что наценка (`markupFor`) */
export function qtyTiers(P: CostPrices): number[] {
  return P.markupTiers && P.markupGroups ? P.markupTiers : MARKUP_TIERS;
}

/** Ступени с отметкой на шкале */
export function scaleMarks(tiers: readonly number[]): number[] {
  return tiers.filter((t) => t <= LAST_MARK);
}

/** Место тиража на шкале, %: отрезки между ступенями одинаковой длины */
export function scalePos(qty: number, tiers: readonly number[]): number {
  const marks = scaleMarks(tiers);
  const stops = [0, ...marks, tiers[marks.length] ?? 2 * LAST_MARK];
  const i = stops.findIndex((t) => qty < t);
  if (i < 0) return 100;
  const [from, to] = [stops[i - 1], stops[i]];
  return ((i - 1 + (qty - from) / (to - from)) / (stops.length - 1)) * 100;
}

/** Сетка на другой тираж с теми же долями размеров; сумма точная — остаток уходит самым большим долям */
export function gridToQty(grid: SalesGrid, qty: number): SalesGrid {
  const total = gridQty(grid);
  if (total === 0) return grid;
  const cells = grid.rows.flatMap((row, r) => grid.sizes.map((size) => {
    const exact = ((Number(row.sizes[size]) || 0) * qty) / total;
    return { id: `${r}:${size}`, whole: Math.floor(exact), rest: exact % 1 };
  }));
  const missing = qty - cells.reduce((sum, c) => sum + c.whole, 0);
  const rounded = new Set([...cells].sort((a, b) => b.rest - a.rest).slice(0, missing).map((c) => c.id));
  const count = new Map(cells.map((c) => [c.id, c.whole + (rounded.has(c.id) ? 1 : 0)]));
  return {
    ...grid,
    rows: grid.rows.map((row, r) => ({
      ...row,
      sizes: Object.fromEntries(grid.sizes.map((size) => [size, count.get(`${r}:${size}`) ?? 0])),
    })),
  };
}

/** Цена штуки, если тираж позиции станет `qty`; 0 — цены нет */
export function unitAtQty(
  price: (order: SalesOrder) => OrderPrice, order: SalesOrder, item: SalesItem, qty: number,
): number {
  return price({ ...order, items: [{ ...item, size_grid: gridToQty(item.size_grid, qty) }] }).items[0]?.unit ?? 0;
}
