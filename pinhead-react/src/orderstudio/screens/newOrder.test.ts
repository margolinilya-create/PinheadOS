import { beforeEach, describe, expect, it, vi } from 'vitest';

const createNew = vi.fn();

vi.mock('../store/useSalesStore', () => ({
  useSalesStore: { getState: () => ({ createNew }) },
}));

const { closeNewOrder, openNewOrder, startNewOrder, useNewOrderDialog } = await import('./newOrder');

const INPUT = { customer: ' ООО Ромашка ', contact: ' Анна ', uid: 'u-seller', managerName: 'Ольга' };

describe('startNewOrder', () => {
  beforeEach(() => { createNew.mockReset().mockResolvedValue('new-id'); });

  it('заказ с клиентом и одним пустым изделием открывается на выборе модели', async () => {
    const path = await startNewOrder(INPUT);
    const order = createNew.mock.calls[0][0];
    expect(order).toMatchObject({ customer: 'ООО Ромашка', contact: 'Анна', manager: 'Ольга' });
    expect(order.items).toHaveLength(1);
    const url = new URL(path as string, 'https://x.test');
    expect(url.pathname).toBe('/sales/new-id');
    expect(Object.fromEntries(url.searchParams)).toEqual({ tab: 'item', item: order.items[0].key, sec: 'model' });
  });

  it('новый заказ сразу знает автора — как сервер (`created_by = auth.uid()`), без F5 (обход, W1)', async () => {
    await startNewOrder(INPUT);
    expect(createNew.mock.calls[0][0].created_by).toBe('u-seller');
  });

  it('без имени менеджера автор все равно записан', async () => {
    await startNewOrder({ ...INPUT, managerName: '' });
    expect(createNew.mock.calls[0][0].created_by).toBe('u-seller');
    expect(createNew.mock.calls[0][0]).not.toHaveProperty('manager');
  });

  it('второй вызов до ответа не создает второй заказ, после ответа — создает', async () => {
    const [a, b] = await Promise.all([startNewOrder(INPUT), startNewOrder(INPUT)]);
    expect(a).toBe(b);
    expect(createNew).toHaveBeenCalledTimes(1);
    await startNewOrder(INPUT);
    expect(createNew).toHaveBeenCalledTimes(2);
  });

  it('не сохранилось — адреса нет', async () => {
    createNew.mockResolvedValue(null);
    await expect(startNewOrder(INPUT)).resolves.toBeNull();
  });
});

it('окно нового заказа открывается и закрывается из любого места', () => {
  openNewOrder();
  expect(useNewOrderDialog.getState().open).toBe(true);
  closeNewOrder();
  expect(useNewOrderDialog.getState().open).toBe(false);
});
