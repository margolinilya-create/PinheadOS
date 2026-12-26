/** Полоса готовности «Итога»: сколько обязательных проверок заказа закрыто. Единица — строка чек-листа (`checklistRows`) */
import type { SalesOrder } from '../../model/types';
import { blockingRows } from './checklistRows';
import type { CheckItem } from './sendChecklist';

/** Проверки, которые есть у любого заказа */
const COUNTED = new Set(['client', 'due', 'items', 'model', 'fabric', 'grid', 'artwork', 'mm', 'label']);

/** Клиент, срок, изделия; у изделия — модель, ткань с цветом, тираж; макеты и размеры нанесений; бирки */
function plannedChecks(order: SalesOrder): number {
  const perItem = order.items.map((item) => 3
    + (item.prints.some((p) => p.method !== 'other') ? 2 : 0)
    + (item.labels.some((l) => !l.blank) ? 1 : 0));
  return perItem.reduce((sum, n) => sum + n, 3);
}

export function readiness(order: SalesOrder, checklist: readonly CheckItem[]): { done: number; total: number; left: number } {
  const blocking = blockingRows(order, checklist);
  // Пункты вне плана (силуэт другой модели, размер файла) добавляются, только когда сработали
  const total = plannedChecks(order) + blocking.filter((r) => !COUNTED.has(r.kind)).length;
  return { done: total - blocking.length, total, left: blocking.length };
}
