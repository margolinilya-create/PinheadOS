import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import OrderWorkplace from './OrderWorkplace';
import { useSalesStore, __resetSalesStoreForTests } from '../store/useSalesStore';
import { useAuthStore } from '../../store/useAuthStore';
import { newSalesItem, newSalesOrder } from '../model/factory';
import { isEditable } from '../model/editable';

/**
 * Рабочее место, веха 6+7 (задача 5): статус оплаты, «Отправить в работу» в
 * шапке (только навигация к `#send`), «Отметить: заказ сдан» у `canFinish`;
 * «отправлен» и «вернули»; на время отправки — `fieldset disabled`.
 */
vi.mock('../api/salesOrders', async (orig) => ({ ...(await orig()), fetchSalesOrder: vi.fn(), saveSalesOrder: vi.fn() }));
vi.mock('../../lib/supabase', () => {
  const chain = () => new Proxy(() => {}, {
    get: (_t, prop) => (prop === 'then' ? (res) => Promise.resolve({ data: null, error: null }).then(res) : () => chain()),
    apply: () => chain(),
  });
  return { supabase: { from: vi.fn(() => chain()), rpc: vi.fn(() => chain()) } };
});
vi.mock('../design/ui/DesignTab', () => ({ default: () => <div data-testid="design-tab" /> }));
vi.mock('../tz/tzCatalogs', async () => {
  const { fixtureCatalogs } = await import('../fixtures/loadFixture.testutil');
  const catalogs = fixtureCatalogs();
  return { useTzCatalogs: () => ({ catalogs, failed: false }) };
});
const tr = vi.hoisted(() => ({ transitionOrder: vi.fn() }));
vi.mock('../api/salesTransitions', async (orig) => ({ ...(await orig()), ...tr }));
const ev = vi.hoisted(() => ({ lastReturn: vi.fn(), lastOverride: vi.fn() }));
vi.mock('../api/salesEvents', () => ev);
const dlg = vi.hoisted(() => ({ confirm: vi.fn() }));
vi.mock('../../store/useConfirmStore', async (orig) => ({ ...(await orig()), ...dlg }));

/* Ленивые части экрана: первая сборка модуля дольше, чем ждёт `findBy*` */
beforeAll(() => Promise.all([
  import('./ClientPanel'), import('../tz/ui/TzSummary'), import('../tz/ui/TzGroupsPanel'),
]), 60000);

vi.setConfig({ testTimeout: 30000 });

const live = { active: true, approved: true };
const SELLER = { id: 'u-seller', role: 'manager', is_sales: true, ...live };
const MS = { id: 'u-ms', role: 'manager', is_ms: true, ...live };
const ID = '0f0e0d0c-0b0a-4908-8706-050403020100';

const item = () => newSalesItem({
  key: 'a', sku_code: 'TEE', product_type: 'Футболка', fabric_code: 'medas-kulirnaya-100-180',
  size_grid: { sizes: ['M'], rows: [{ color: 'Чёрный', sizes: { M: 10 } }] },
});
const order = (patch = {}) => newSalesOrder({
  id: ID, number: 'PH-0042', customer: '', due_date: '', created_by: 'u-seller', updated_at: 'v1', items: [item()], ...patch,
});

function Probe() {
  const loc = useLocation();
  return <div data-testid="location">{loc.pathname}{loc.search}{loc.hash}</div>;
}

function renderWp(o, user = SELLER, search = '') {
  useAuthStore.setState({ user });
  useSalesStore.setState({ current: o, currentLoading: false, saveState: isEditable(o) ? 'clean' : 'locked' });
  return render(
    <MemoryRouter initialEntries={[`/sales/${o.id}${search}`]}>
      <Routes><Route path="/sales/:id" element={<><OrderWorkplace /><Probe /></>} /></Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  __resetSalesStoreForTests();
  /* jsdom без matchMedia: панели читают его; «меньше движения» — без анимаций */
  vi.stubGlobal('matchMedia', (q) => ({
    matches: q.includes('reduced-motion'), media: q, addEventListener() {}, removeEventListener() {},
  }));
  tr.transitionOrder.mockReset();
  ev.lastReturn.mockReset().mockResolvedValue(null);
  ev.lastOverride.mockReset().mockResolvedValue(null);
  dlg.confirm.mockReset();
});
afterEach(() => { useAuthStore.setState({ user: null }); vi.unstubAllGlobals(); });

describe('OrderWorkplace — шапка отправки и оплаты', () => {
  it('кнопка шапки с числом незакрытых пунктов ведёт на ?tab=summary#send и ставит фокус на первый из них; выглядит недоступной', async () => {
    renderWp(order(), SELLER, '?item=a');
    expect(await screen.findByText('Не отмечена')).toBeInTheDocument();
    // Модель чек-листа — ленивый чанк: число пунктов появляется, когда он приехал
    const button = await screen.findByRole('button', { name: /^Отправить в\s?работу.*осталось 2 пункта$/ });
    expect(button).toHaveAttribute('aria-disabled', 'true');
    const first = (await screen.findAllByRole('link', { name: /^Нужно заполнить/ }))[0];
    fireEvent.click(button);
    expect(screen.getByTestId('location').textContent).toBe(`/sales/${ID}?item=a&tab=summary#send`);
    await waitFor(() => expect(first).toHaveFocus());
  });

  it('«Отметить: заказ сдан» — только у canFinish; после подтверждения — переход done и applyServer', async () => {
    const { unmount } = renderWp(order({ status: 'production' }), SELLER);
    expect(screen.queryByRole('button', { name: 'Отметить: заказ сдан' })).toBeNull();
    unmount();
    renderWp(order({ status: 'production' }), MS);
    dlg.confirm.mockResolvedValue(true);
    tr.transitionOrder.mockResolvedValue({ id: ID, status: 'done', erp_order_id: 'e-1', updated_at: 'v7' });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Отметить: заказ сдан' })); });
    expect(dlg.confirm).toHaveBeenCalledWith(expect.objectContaining({ title: 'Заказ PH-0042 сдан клиенту?', message: 'Вернуть статус нельзя' }));
    expect(tr.transitionOrder).toHaveBeenCalledWith(ID, 'done');
    expect(useSalesStore.getState().current?.status).toBe('done');
    expect(useSalesStore.getState().current?.updated_at).toBe('v7');
  });

  it('отказ в подтверждении — перехода нет', async () => {
    renderWp(order({ status: 'production' }), MS);
    dlg.confirm.mockResolvedValue(false);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Отметить: заказ сдан' })); });
    expect(tr.transitionOrder).not.toHaveBeenCalled();
  });
});

describe('OrderWorkplace — плашки отправки и возврата', () => {
  it('ready_to_launch — когда отправлен, что правка закрыта и кого просить о возврате', async () => {
    renderWp(order({ status: 'ready_to_launch', sent_at: '2026-10-18T09:00:00Z' }), SELLER);
    expect(screen.getByText('Отправлен 18 октября, правки закрыты')).toHaveAttribute('role', 'status');
    expect(await screen.findByText('Отправлен в работу 18 октября. ТЗ у менеджера сопровождения. Нужна правка — попросите его вернуть заказ.')).toBeInTheDocument();
    expect(ev.lastReturn).not.toHaveBeenCalled();
  });

  it('возврат новее отправки — плашка role=status с именем и причиной; после повторной отправки её нет', async () => {
    ev.lastReturn.mockResolvedValue({ reason: 'Нет макета на спине', actorName: 'Ольга', at: '2026-10-19T08:00:00Z' });
    renderWp(order({ sent_at: '2026-10-18T09:00:00Z' }), SELLER);
    const banner = await screen.findByText('Заказ вернул(а) Ольга 19 октября: «Нет макета на спине». Исправьте и отправьте снова');
    expect(banner).toHaveAttribute('role', 'status');
    act(() => useSalesStore.getState().applyServer({ id: ID, status: 'ready_to_launch', sent_at: '2026-10-19T10:00:00Z', updated_at: 'v9' }));
    await waitFor(() => expect(screen.queryByText(/Заказ вернул\(а\)/)).toBeNull());
  });

  it('черновик без отправки — журнал не читается, плашки нет', () => {
    renderWp(order(), SELLER);
    expect(ev.lastReturn).not.toHaveBeenCalled();
    expect(screen.queryByText(/Заказ вернул\(а\)/)).toBeNull();
  });
});

describe('OrderWorkplace — отправка закрывает правку', () => {
  it('sending — поля изделия и панели в fieldset disabled, панель можно закрыть', async () => {
    renderWp(order(), SELLER, '?tab=client');
    const main = screen.getByRole('list', { name: 'Изделия заказа' }).closest('fieldset');
    const panel = await screen.findByRole('dialog', { name: 'Заказ и клиент' });
    act(() => useSalesStore.setState({ sending: true }));
    expect(main).toBeDisabled();
    expect(main).toHaveAttribute('aria-busy', 'true');
    expect(panel.querySelector('fieldset')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Закрыть' })).not.toBeDisabled();
    expect(screen.queryByRole('button', { name: /изменить клиента/ })).toBeNull();
    expect(await screen.findByRole('button', { name: 'Повторить заказ' })).toBeDisabled();
    const pay = screen.getByRole('heading', { name: 'Оплата' }).closest('section');
    expect(within(pay).getAllByRole('button').every((b) => b.matches(':disabled'))).toBe(true);
    act(() => useSalesStore.setState({ sending: false }));
    expect(screen.getByRole('button', { name: 'Повторить заказ' })).not.toBeDisabled();
    expect(main).not.toBeDisabled();
    expect(panel.querySelector('fieldset')).not.toBeDisabled();
  });
});
