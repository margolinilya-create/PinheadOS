import type { SalesItem, SalesOrder, SalesPrintMethod } from '../model/types';
import type { OrderPrice } from './priceOrder';

/** Цена нанесения за штуку у каждой техники: тот же расчёт заказа с подменой `method`; нет цены — техники в ответе нет */
export function techUnitPrices(
  price: (order: SalesOrder) => OrderPrice,
  order: SalesOrder,
  item: SalesItem,
  printKey: string,
  methods: readonly SalesPrintMethod[],
): Partial<Record<SalesPrintMethod, number>> {
  return Object.fromEntries(methods.flatMap((method) => {
    const prints = item.prints.map((p) => (p.key === printKey ? { ...p, method } : p));
    const unit = price({ ...order, items: [{ ...item, prints }] }).items[0]?.prints.find((p) => p.key === printKey)?.unit;
    return unit ? [[method, unit]] : [];
  }));
}
