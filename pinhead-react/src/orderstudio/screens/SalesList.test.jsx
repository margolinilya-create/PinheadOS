import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import SalesList from './SalesList';
import { NewOrderHost } from './NewOrderHost';
import { closeNewOrder } from './newOrder';
import { useSalesStore, __resetSalesStoreForTests } from '../store/useSalesStore';
import { useAuthStore } from '../../store/useAuthStore';
import { fetchDraftOrders, fetchSalesOrders, saveSalesOrder } from '../api/salesOrders';
import { transitionOrder } from '../api/salesTransitions';
import { newSalesOrder } from '../model/factory';
import { useConfirmStore } from '../../store/useConfirmStore';

vi.mock('../api/salesOrders', async (orig) => ({
  ...(await orig()),
  fetchSalesOrders: vi.fn(),
  fetchDraftOrders: vi.fn(),
  saveSalesOrder: vi.fn(),
}));

vi.mock('../api/salesTransitions', async (orig) => ({ ...(await orig()), transitionOrder: vi.fn() }));
vi.mock('../design/catalog/useFlatsCatalog', async (orig) => ({ ...(await orig()), useFlatsCatalog: () => ({ status: 'ready', catalog: null }) }));

const ME = 'u-me';
const item = (id, qty) => ({ id, sort_order: 0, sku_code: '', fabric_code: '', size_grid: { sizes: ['M'], rows: [{ color: 'Чёрный', sizes: { M: qty } }] } });
const ROWS = [
  { id: 'o-1', order_number: 'PH-0101', title: 'Футболки', customer: 'Ромашка', status: 'draft', price_total: 10000, due_date: '2026-11-01', updated_at: '2026-10-16T10:00:00Z', created_by: ME, manager_name: 'Анна', order_items: [item('i', 5)] },
  { id: 'o-2', order_number: 'PH-0102', title: 'Худи', customer: 'Василёк', status: 'quoted', price_total: 25000, due_date: null, updated_at: '2026-10-15T10:00:00Z', created_by: 'u-other', manager_name: 'Борис', order_items: [item('i', 5)] },
  { id: 'o-3', order_number: 'PH-0103', title: '', customer: 'Ромашка-2', status: 'production', price_total: 5000, due_date: null, updated_at: '2026-10-14T10:00:00Z', created_by: 'u-other', manager_name: 'Борис', order_items: [item('i', 5)] },
];

function Where() {
  const loc = useLocation();
  return <div data-testid="where">{loc.pathname}{loc.search}</div>;
}

function renderList(user, path = '/sales') {
  useAuthStore.setState({ user });
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/sales" element={<SalesList />} />
        <Route path="/sales/:id" element={<Where />} />
        <Route path="/sales/:id/launch" element={<Where />} />
      </Routes>
      <NewOrderHost />
    </MemoryRouter>,
  );
}

const ADMIN = { id: ME, role: 'admin', name: 'Илья', active: true, approved: true, is_sales: false };
const ROP = { id: ME, role: 'rop', name: 'Ольга', active: true, approved: true, is_sales: false };
const SELLER = { id: ME, role: 'manager', name: 'Анна', active: true, approved: true, is_sales: true };

/** Заказы колонки доски: по номерам, сверху вниз */
const column = (name) => within(screen.getByRole('region', { name }))
  .queryAllByRole('article').map((c) => c.querySelector('[data-order]').dataset.order);
const cards = () => screen.queryAllByRole('article');
const tableOrders = () => [...screen.getByRole('table').querySelectorAll('[data-order]')].map((a) => a.dataset.order);

beforeEach(() => {
  localStorage.clear();
  closeNewOrder();
  __resetSalesStoreForTests();
  vi.mocked(fetchSalesOrders).mockReset().mockResolvedValue(ROWS.map((r) => ({ ...r })));
  vi.mocked(saveSalesOrder).mockReset();
  vi.mocked(fetchDraftOrders).mockReset().mockResolvedValue([]);
  vi.mocked(transitionOrder).mockReset();
});

describe('SalesList — доска по роли', () => {
  it('руководство: заказы лежат по этапам, статус согласования — в «Черновиках» с пометкой', async () => {
    renderList(ADMIN);
    expect(await screen.findByRole('heading', { name: 'Все заказы' })).toBeInTheDocument();
    expect(column('Черновики')).toEqual(['PH-0101', 'PH-0102']);
    expect(column('В производстве')).toEqual(['PH-0103']);
    expect(column('К запуску')).toEqual([]);
    expect(screen.getByRole('link', { name: 'Ромашка, PH-0101' })).toHaveAttribute('href', '/sales/o-1');
    expect(screen.getAllByText('Борис').length).toBeGreaterThan(0);
  });

  it('rop: «Заказы отдела»', async () => {
    renderList(ROP);
    expect(await screen.findByRole('heading', { name: 'Заказы отдела' })).toBeInTheDocument();
  });

  it('продавец: «Мои заказы», без менеджеров', async () => {
    renderList(SELLER);
    expect(await screen.findByRole('heading', { name: 'Мои заказы' })).toBeInTheDocument();
    await screen.findByText('PH-0101');
    expect(screen.queryByText('Менеджеры')).toBeNull();
    expect(screen.queryByText('Борис')).toBeNull();
  });

  it('сданных на доске пять последних, остальные — по ссылке', async () => {
    const done = [1, 2, 3, 4, 5, 6, 7].map((n) => ({ ...ROWS[0], id: `d-${n}`, order_number: `PH-030${n}`, status: 'done' }));
    vi.mocked(fetchSalesOrders).mockResolvedValue(done);
    renderList(ADMIN);
    await screen.findByText('PH-0301');
    expect(column('Сданы')).toHaveLength(5);
    fireEvent.click(screen.getByRole('link', { name: /Все сданные, 7/ }));
    expect(column('Сданы')).toHaveLength(7);
  });

  it('список: выбор вида запоминается', async () => {
    const { unmount } = renderList(ADMIN);
    await screen.findByText('PH-0101');
    fireEvent.click(screen.getByRole('button', { name: 'Список' }));
    expect(tableOrders()).toEqual(['PH-0101', 'PH-0102', 'PH-0103']);
    unmount();
    renderList(ADMIN);
    expect(await screen.findByRole('table')).toBeInTheDocument();
  });
});

describe('SalesList — фильтры', () => {
  const search = (value) => fireEvent.change(screen.getByRole('searchbox', { name: 'Поиск по клиенту и номеру' }), { target: { value } });

  it('поиск по клиенту и по номеру без префикса PH', async () => {
    renderList(ADMIN);
    await screen.findByText('PH-0101');
    search('ромашка');
    expect(cards()).toHaveLength(2);
    search('0102');
    expect(cards()).toHaveLength(1);
    expect(screen.getByText('Василёк')).toBeInTheDocument();
  });

  it('«Мои заказы» и имя менеджера у руководства', async () => {
    renderList(ADMIN);
    await screen.findByText('PH-0101');
    fireEvent.click(screen.getByRole('button', { name: /^Мои заказы/ }));
    expect(cards()).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: /^Борис/ }));
    expect(column('Черновики')).toEqual(['PH-0102']);
    expect(column('В производстве')).toEqual(['PH-0103']);
  });

  it('фильтр снимается повторным выбором и плашкой', async () => {
    vi.mocked(fetchSalesOrders).mockResolvedValue([{ ...ROWS[0], paid_kind: 'full' }, { ...ROWS[1] }]);
    renderList(ADMIN);
    await screen.findByText('PH-0101');
    const paid = screen.getByRole('button', { name: /^Оплачен/ });
    fireEvent.click(paid);
    expect(cards()).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Убрать фильтр: Оплачен' }));
    expect(cards()).toHaveLength(2);
  });

  it('под фильтр ничего не попало — пустой результат со сбросом', async () => {
    renderList(ADMIN);
    await screen.findByText('PH-0101');
    search('нет такого');
    expect(cards()).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: 'Сбросить фильтры' }));
    expect(cards()).toHaveLength(3);
  });

  it('список не загрузился — «Повторить» загружает его снова', async () => {
    vi.mocked(fetchSalesOrders).mockResolvedValueOnce(null);
    renderList(ADMIN);
    fireEvent.click(await screen.findByRole('button', { name: 'Повторить' }));
    expect(await screen.findByText('PH-0101')).toBeInTheDocument();
  });

  it('заказов нет — пустое состояние с кнопкой «Новый заказ»', async () => {
    vi.mocked(fetchSalesOrders).mockResolvedValue([]);
    renderList(SELLER);
    expect(await screen.findByText('Заказов пока нет')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Новый заказ' }).length).toBeGreaterThan(0);
  });
});

describe('SalesList — «Новый заказ»', () => {
  /** Окно из списка: до «Создать и выбрать изделие» в базе ничего нет */
  async function openWindow() {
    renderList(SELLER);
    await screen.findByText('PH-0101');
    fireEvent.click(screen.getAllByRole('button', { name: 'Новый заказ' })[0]);
    return screen.findByRole('dialog', { name: 'Новый заказ' });
  }
  const create = () => fireEvent.click(screen.getByRole('button', { name: 'Создать и выбрать изделие' }));

  it('«Отмена» закрывает окно, черновик не появляется', async () => {
    await openWindow();
    fireEvent.change(screen.getByLabelText(/^Клиент/), { target: { value: 'Ромашка' } });
    fireEvent.click(screen.getByRole('button', { name: 'Отмена' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(saveSalesOrder).not.toHaveBeenCalled();
    expect(screen.queryByTestId('where')).toBeNull();
  });

  it('без клиента — ошибка у поля и фокус в нем, заказа нет', async () => {
    await openWindow();
    create();
    const field = screen.getByLabelText(/^Клиент/);
    expect(field).toHaveAccessibleDescription('Укажите клиента');
    expect(field).toHaveFocus();
    expect(saveSalesOrder).not.toHaveBeenCalled();
  });

  it('двойное нажатие — один заказ, открыт выбор модели', async () => {
    vi.mocked(saveSalesOrder).mockResolvedValue({ ok: true, saved: { id: 'o-new', order_number: 'PH-0200', updated_at: 'now' } });
    await openWindow();
    fireEvent.change(screen.getByLabelText(/^Клиент/), { target: { value: 'Ромашка' } });
    fireEvent.change(screen.getByLabelText('Контактное лицо'), { target: { value: 'Анна' } });
    create();
    fireEvent.submit(screen.getByLabelText(/^Клиент/).closest('form'));
    await waitFor(() => expect(screen.getByTestId('where').textContent).toMatch(/^\/sales\/o-new\?tab=item&item=.+&sec=model$/));
    expect(saveSalesOrder).toHaveBeenCalledTimes(1);
    expect(useSalesStore.getState().current).toMatchObject({ id: 'o-new', customer: 'Ромашка', contact: 'Анна' });
    expect(useSalesStore.getState().current.items).toHaveLength(1);
  });

  it('сбой сохранения — окно и введенное остаются', async () => {
    vi.mocked(saveSalesOrder).mockResolvedValue({ ok: false, reason: 'network' });
    await openWindow();
    fireEvent.change(screen.getByLabelText(/^Клиент/), { target: { value: 'Ромашка' } });
    create();
    expect(await screen.findByRole('alert')).toHaveTextContent('Заказ не создан');
    expect(screen.getByLabelText(/^Клиент/)).toHaveValue('Ромашка');
    expect(screen.queryByTestId('where')).toBeNull();
  });
});

const MS = { id: 'u-ms', role: 'manager', name: 'Мария', active: true, approved: true, is_sales: false, is_ms: true };
const QUEUE = [
  { ...ROWS[0], id: 'q-1', order_number: 'PH-0201', status: 'ready_to_launch', due_date: '2026-11-05', paid_kind: 'full', sent_at: '2026-10-17T09:00:00Z' },
  { ...ROWS[0], id: 'q-2', order_number: 'PH-0202', status: 'ready_to_launch', due_date: '2026-10-25', paid_kind: null, paid_override_reason: 'постоянный клиент', sent_at: '2026-10-18T09:00:00Z' },
  { ...ROWS[0], id: 'q-3', order_number: 'PH-0203', status: 'draft', due_date: '2026-10-20' },
];

describe('SalesList — пресет «К запуску» (веха 6+7, К22)', () => {
  it('МС: заголовок «К запуску», только ждущие запуска, по сроку; оплата и дата отправки', async () => {
    vi.mocked(fetchSalesOrders).mockResolvedValue(QUEUE.map((r) => ({ ...r })));
    renderList(MS, '/sales?status=ready_to_launch&sort=due');
    expect(await screen.findByRole('heading', { name: 'К запуску' })).toBeInTheDocument();
    expect(column('К запуску')).toEqual(['PH-0202', 'PH-0201']);
    fireEvent.click(screen.getByRole('button', { name: 'Список' }));
    expect(tableOrders()).toEqual(['PH-0202', 'PH-0201']);
    const table = within(screen.getByRole('table'));
    expect(table.getByText('Без оплаты (разрешено)')).toBeInTheDocument();
    expect(table.getByText('Оплачен')).toBeInTheDocument();
    expect(table.getByText(/^17\sокт/)).toBeInTheDocument();
  });

  it('строка, ждущая запуска, у МС ведёт на экран запуска', async () => {
    vi.mocked(fetchSalesOrders).mockResolvedValue(QUEUE.map((r) => ({ ...r })));
    renderList(MS, '/sales?status=ready_to_launch&sort=due');
    fireEvent.click(await screen.findByRole('link', { name: /PH-0202/ }));
    expect(screen.getByTestId('where')).toHaveTextContent('/sales/q-2/launch');
  });

  it('у продавца та же строка ведёт в карточку, заголовок — свой', async () => {
    vi.mocked(fetchSalesOrders).mockResolvedValue(QUEUE.map((r) => ({ ...r })));
    renderList(SELLER, '/sales?status=ready_to_launch');
    expect(await screen.findByRole('heading', { name: 'Мои заказы' })).toBeInTheDocument();
    fireEvent.click(await screen.findByRole('link', { name: /PH-0202/ }));
    expect(screen.getByTestId('where')).toHaveTextContent(/^\/sales\/q-2$/);
  });

  it('очередь пуста — «Заказов к запуску нет — менеджеры ещё не отправили»', async () => {
    vi.mocked(fetchSalesOrders).mockResolvedValue([{ ...QUEUE[2] }]);
    renderList(MS, '/sales?status=ready_to_launch&sort=due');
    expect(await screen.findByText('Заказов к запуску нет — менеджеры ещё не отправили')).toBeInTheDocument();
  });

  it('пустая очередь у МС с продажами — без «Начните с нового заказа» и без кнопки', async () => {
    vi.mocked(fetchSalesOrders).mockResolvedValue([]);
    renderList({ ...MS, is_sales: true }, '/sales?status=ready_to_launch&sort=due');
    expect(await screen.findByText('Заказов к запуску нет — менеджеры ещё не отправили')).toBeInTheDocument();
    expect(screen.getByText('Отправленные заказы появятся здесь по сроку сдачи.')).toBeInTheDocument();
    expect(screen.queryByText(/Начните с нового заказа/)).not.toBeInTheDocument();
  });

  it('порядок списка «По сроку сдачи»', async () => {
    renderList(ADMIN);
    await screen.findByText('PH-0101');
    fireEvent.click(screen.getByRole('button', { name: 'Список' }));
    fireEvent.click(screen.getByRole('button', { name: /^По\sсроку сдачи/ }));
    expect(tableOrders()).toEqual(['PH-0101', 'PH-0102', 'PH-0103']);
  });
});

describe('SalesList — готовность и перенос по этапам', () => {
  const menu = async (number) => {
    fireEvent.click(await screen.findByRole('button', { name: `Перенести ${number}` }));
    return screen.getByRole('menu', { name: 'Перенести в' });
  };

  it('готовность черновика — счёт «Итога»: на карточке, в меню и в списке', async () => {
    // Клиент есть; нет срока и изделия
    vi.mocked(fetchDraftOrders).mockResolvedValue([newSalesOrder({ id: 'o-1', customer: 'Ромашка' })]);
    renderList(ADMIN);
    expect(await screen.findByText(/^Готово 1 из\s3$/)).toBeInTheDocument();
    const send = within(await menu('PH-0101')).getByRole('menuitem', { name: /К запуску/ });
    expect(send).toHaveTextContent('Осталось 2 пункта, откроется «Итог»');
    expect(send).toHaveAttribute('href', '/sales/o-1?tab=summary#send');
    fireEvent.click(screen.getByRole('button', { name: 'Список' }));
    expect(screen.getByRole('row', { name: /PH-0101/ })).toHaveTextContent(/33\s%, готово 1 из 3/);
    expect(transitionOrder).not.toHaveBeenCalled();
  });

  it('у чужого черновика и у продавца в производстве меню нет', async () => {
    renderList(SELLER);
    expect(await screen.findByRole('button', { name: 'Перенести PH-0101' })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /^Перенести/ })).toHaveLength(1);
  });

  it('возврат в черновики — только с причиной', async () => {
    vi.mocked(fetchSalesOrders).mockResolvedValue(QUEUE.map((r) => ({ ...r })));
    vi.mocked(transitionOrder).mockResolvedValue({ id: 'q-1', status: 'draft', erp_order_id: null, updated_at: 'v2' });
    renderList(MS);
    const box = await menu('PH-0201');
    expect(within(box).getAllByRole('menuitem').map((i) => i.textContent)).toEqual([expect.stringMatching(/^Черновики/), expect.stringMatching(/^В производстве/)]);
    expect(within(box).getByRole('menuitem', { name: /В производстве/ })).toHaveAttribute('href', '/sales/q-1/launch');
    fireEvent.click(within(box).getByRole('menuitem', { name: /Черновики/ }));
    const dialog = screen.getByRole('dialog', { name: 'Вернуть менеджеру' });
    expect(within(dialog).getByRole('button', { name: 'Вернуть с причиной' })).toBeDisabled();
    fireEvent.change(within(dialog).getByRole('textbox'), { target: { value: 'Нет размера' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Вернуть с причиной' }));
    await waitFor(() => expect(transitionOrder).toHaveBeenCalledWith('q-1', 'draft', 'Нет размера'));
    await waitFor(() => expect(fetchSalesOrders).toHaveBeenCalledTimes(2));
  });

  it('«Сданы» — после подтверждения', async () => {
    vi.mocked(transitionOrder).mockResolvedValue({ id: 'o-3', status: 'done', erp_order_id: null, updated_at: 'v2' });
    renderList(ADMIN);
    fireEvent.click(within(await menu('PH-0103')).getByRole('menuitem', { name: /Сданы/ }));
    await waitFor(() => expect(useConfirmStore.getState().open).toBe(true));
    expect(transitionOrder).not.toHaveBeenCalled();
    useConfirmStore.getState()._close(true);
    await waitFor(() => expect(transitionOrder).toHaveBeenCalledWith('o-3', 'done'));
  });
});
