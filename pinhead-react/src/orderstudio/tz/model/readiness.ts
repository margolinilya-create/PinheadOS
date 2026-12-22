/** Полоса готовности «Итога»: сколько обязательных проверок заказа закрыто */
import type { SalesOrder } from '../../model/types';
import type { CheckItem } from './sendChecklist';

/** Проверки, которые есть у любого заказа, — `id` пунктов чек-листа до двоеточия */
const COUNTED = new Set(['client', 'due', 'items', 'model', 'fabric', 'color', 'grid', 'artwork', 'mm', 'label']);

function plannedChecks(order: SalesOrder): number {
  const perItem = order.items.map((item) => 4
    + 2 * item.prints.filter((p) => p.method !== 'other').length
    + item.labels.filter((l) => !l.blank).length);
  return perItem.reduce((sum, n) => sum + n, 3);
}

export function readiness(order: SalesOrder, checklist: readonly CheckItem[]): { done: number; total: number } {
  const blocking = checklist.filter((i) => i.blocking && !i.ok);
  // Пункты вне плана (силуэт другой модели, размер файла) добавляются, только когда сработали
  const total = plannedChecks(order) + blocking.filter((i) => !COUNTED.has(i.id.split(':')[0])).length;
  return { done: total - blocking.length, total };
}
