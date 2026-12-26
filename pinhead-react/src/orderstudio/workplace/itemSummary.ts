/**
 * Краткие пометки разделов вкладки «Изделие» и готовность позиции
 * (конструктор изделия, 10.12): свёрнутый раздел показывает, что внутри,
 * а итог справа — сколько обязательного заполнено.
 *
 * Обязательны модель, ткань с цветом и тираж: без них нет цены и ТЗ.
 * Нанесения, обработки и бирки необязательны — бланк без принта тоже заказ.
 */
import type { SalesItem, SalesLabel } from '../model/types';
import type { SalesItemSpec } from '../model/itemSpec';
import { METHOD_LABELS } from '../model/printMethods';

export type SectionKey = 'fabric' | 'sizes' | 'prints' | 'extras' | 'labels';

export interface ReadyStep {
  key: 'model' | 'fabric' | 'sizes';
  label: string;
  done: boolean;
}

type ItemLike = Pick<
  SalesItem,
  'kind' | 'sku_code' | 'product_type' | 'fabric_code' | 'client_fabric' | 'main_fabric' | 'size_grid' | 'prints' | 'extras' | 'labels'
> & { spec?: SalesItemSpec };

export function itemQty(item: Pick<SalesItem, 'size_grid'>): number {
  return item.size_grid.rows.reduce(
    (sum, row) => sum + Object.values(row.sizes).reduce((a, n) => a + (Number(n) || 0), 0),
    0,
  );
}

export function itemColor(item: Pick<SalesItem, 'size_grid'>): string {
  return item.size_grid.rows.find((r) => r.color.trim())?.color.trim() ?? '';
}

/** Поля, по которым судят о готовности: их хватает и строке списка заказов */
type ReadyLike = Pick<ItemLike, 'kind' | 'sku_code' | 'product_type' | 'fabric_code' | 'client_fabric' | 'main_fabric' | 'size_grid' | 'spec'>;

export function readySteps(item: ReadyLike): ReadyStep[] {
  const hasModel = item.kind === 'sku' ? !!item.sku_code : !!item.product_type.trim();
  const hasFabric = item.client_fabric || !!item.fabric_code || !!item.main_fabric.trim();
  return [
    { key: 'model', label: 'Модель', done: hasModel && (item.spec?.mode !== 'custom' || !!item.spec.custom_pic) },
    { key: 'fabric', label: 'Ткань и цвет', done: hasFabric && !!itemColor(item) },
    { key: 'sizes', label: 'Размеры и тираж', done: itemQty(item) > 0 },
  ];
}

/** Пометки свёрнутого раздела; пустой список — раздел ещё не заполнен */
export function sectionChips(
  key: SectionKey,
  item: ItemLike,
  names: { fabric: (code: string) => string; extras: (code: string) => string; label: (label: SalesLabel) => string },
): string[] {
  if (key === 'fabric') {
    const fabric = item.client_fabric ? 'Ткань клиента' : names.fabric(item.fabric_code) || item.main_fabric.trim();
    return [fabric, itemColor(item)].filter(Boolean);
  }
  if (key === 'sizes') {
    const row = item.size_grid.rows[0];
    const qty = itemQty(item);
    if (!row || qty === 0) return [];
    const bySize = Object.entries(row.sizes)
      .filter(([, n]) => Number(n) > 0)
      .map(([size, n]) => `${size}\u00a0${n}`);
    return [`${qty.toLocaleString('ru-RU')}\u00a0шт`, ...bySize];
  }
  if (key === 'prints') {
    return item.prints.map((p) => [p.zone, METHOD_LABELS[p.method]].filter(Boolean).join(', ') || 'Нанесение');
  }
  if (key === 'extras') return item.extras.map(names.extras);
  return item.labels.map(names.label);
}
