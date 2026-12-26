/**
 * «Новый заказ» — из меню и из списка заказов. Кнопка открывает окно с клиентом
 * (`NewOrderDialog`); запись в базе появляется, только когда окно подтвердили,
 * поэтому пустых черновиков от случайного нажатия нет.
 *
 * В новом заказе сразу лежит одно изделие: следующий шаг — выбор модели.
 */
import { create } from 'zustand';
import { registerAppReset } from '../../store/appReset';
import { newSalesItem } from '../model/factory';
import { itemHref } from '../model/itemHref';
import { useSalesStore } from '../store/useSalesStore';

/** Открыто ли окно: кнопок две (список и меню), окно одно — в оболочке раздела */
export const useNewOrderDialog = create<{ open: boolean }>(() => ({ open: false }));
export const openNewOrder = (): void => useNewOrderDialog.setState({ open: true });
export const closeNewOrder = (): void => useNewOrderDialog.setState({ open: false });
registerAppReset(closeNewOrder);

export interface NewOrderInput {
  customer: string;
  contact: string;
  /** Автор: имя — менеджеру заказа, `uid` — в `created_by` */
  uid: string | null;
  managerName: string;
}

let pending: Promise<string | null> | null = null;

async function run({ customer, contact, uid, managerName }: NewOrderInput): Promise<string | null> {
  const item = newSalesItem();
  const manager = managerName.trim();
  // Автор (`created_by`) — сразу, как его поставит сервер (`auth.uid()`): иначе гейты
  // «свой заказ» до перечитывания прячут от автора оплату и «Отправить в работу» (обход, W1)
  const id = await useSalesStore.getState().createNew({
    customer: customer.trim(),
    contact: contact.trim(),
    items: [item],
    ...(manager ? { manager } : {}),
    ...(uid ? { created_by: uid } : {}),
  });
  return id ? `/sales/${id}${itemHref(item.key, 'model')}` : null;
}

/** Адрес созданного заказа на выборе модели; `null` — не вышло (тост уже показан). Повторный вызов до ответа — тот же заказ */
export function startNewOrder(input: NewOrderInput): Promise<string | null> {
  if (!pending) pending = run(input).finally(() => { pending = null; });
  return pending;
}

/** Копия заказа открывается с начала изделия */
export const newOrderPath = (id: string): string => `/sales/${id}?tab=item`;
