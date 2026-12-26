/**
 * Меню «…» карточки доски: куда заказ можно перенести прямо сейчас.
 *
 * Прав и переходов здесь своих нет — те же гейты, что у кнопок заказа (`orderNav`, зеркало
 * `order_v4_transition`). Отправка и запуск идут со своими проверками, поэтому ведут на свои экраны.
 */
import type { SalesOrderListRow } from '../../api/salesOrders';
import { canFinish, canLaunch, canReturn, canSendToWork, type SalesProfile } from '../../layout/orderNav';
import { pluralize } from '../../../utils/i18n';
import type { StageKey } from '../salesListFilter';
import type { Readiness } from './useDraftReadiness';

export interface OrderMove {
  to: StageKey;
  /** Что будет после нажатия */
  note: string;
  /** Экран, где переход проверяют; нет — действие с доски */
  path?: string;
  run?: 'return' | 'finish';
}

function sendNote(ready: Readiness | undefined): string {
  if (!ready) return 'Откроется «Итог» заказа';
  if (ready.left === 0) return 'Все\u00a0заполнено, отправка в\u00a0«Итоге»';
  return `Осталось ${ready.left}\u00a0${pluralize(ready.left, 'пункт', 'пункта', 'пунктов')}, откроется «Итог»`;
}

export function orderMoves(user: SalesProfile | null | undefined, row: Pick<SalesOrderListRow, 'id' | 'status' | 'created_by'>, ready?: Readiness): OrderMove[] {
  const moves: OrderMove[] = [];
  if (canSendToWork(user, row)) moves.push({ to: 'ready_to_launch', note: sendNote(ready), path: `/sales/${row.id}?tab=summary#send` });
  if (canReturn(user, row)) moves.push({ to: 'draft', note: 'Вернуть менеджеру с\u00a0причиной', run: 'return' });
  if (canLaunch(user, row)) moves.push({ to: 'production', note: 'Откроется экран запуска', path: `/sales/${row.id}/launch` });
  if (canFinish(user, row)) moves.push({ to: 'done', note: 'Заказ сдан клиенту', run: 'finish' });
  return moves;
}
