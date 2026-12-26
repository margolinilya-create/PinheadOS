/** «Отметить: заказ сдан» — одно действие у шапки заказа, итога запуска и меню карточки на доске */
import { confirm } from '../../store/useConfirmStore';
import { toast } from '../../store/useToastStore';
import { transitionOrder } from '../api/salesTransitions';
import { useSalesStore } from '../store/useSalesStore';

/** Вопрос, переход, тост. `onBusy` — на время запроса; `true` — заказ сдан */
export async function finishOrder(order: { id: string; number: string }, onBusy?: (busy: boolean) => void): Promise<boolean> {
  const ok = await confirm({
    title: `Заказ ${order.number} сдан клиенту?`,
    message: 'Вернуть статус нельзя',
    confirmLabel: 'Отметить: заказ сдан',
  });
  if (!ok) return false;
  onBusy?.(true);
  const res = await transitionOrder(order.id, 'done');
  onBusy?.(false);
  if (!res) return false;
  useSalesStore.getState().applyServer({ ...res, id: order.id });
  toast.success(`Заказ ${order.number} отмечен сданным`);
  return true;
}
