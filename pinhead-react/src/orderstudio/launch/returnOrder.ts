/** «Вернуть менеджеру» — одно действие у экрана запуска и меню карточки на доске */
import { toast } from '../../store/useToastStore';
import { transitionOrder } from '../api/salesTransitions';
import { useSalesStore } from '../store/useSalesStore';

/** `false` — сервер отказал, причина в тосте */
export async function returnOrder(order: { id: string; number: string }, reason: string): Promise<boolean> {
  const res = await transitionOrder(order.id, 'draft', reason);
  if (!res) return false;
  useSalesStore.getState().applyServer({ ...res, id: order.id });
  toast.success(`Заказ ${order.number} возвращён менеджеру`);
  return true;
}
