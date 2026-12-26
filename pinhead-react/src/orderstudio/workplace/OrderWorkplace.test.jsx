import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import OrderWorkplace from './OrderWorkplace';
import { useSalesStore, __resetSalesStoreForTests } from '../store/useSalesStore';
import { useStore } from '../../store/useStore';
import { newSalesItem, newSalesOrder, newSalesPrint } from '../model/factory';
import { isEditable } from '../model/editable';
import { SKU_CATALOG_DEFAULT } from '../../data/skuCatalog';
import * as api from '../api/salesOrders';
import { supabase } from '../../lib/supabase';
import * as confirmStore from '../../store/useConfirmStore';

vi.mock('../api/salesOrders', async (orig) => ({
  ...(await orig()),
  fetchSalesOrder: vi.fn(),
  saveSalesOrder: vi.fn(),
}));

/** Любая цепочка запроса Supabase: ответ пустой, вызовы `from` считаются */
vi.mock('../../lib/supabase', () => {
  const chain = () => new Proxy(() => {}, {
    get: (_t, prop) => (prop === 'then'
      ? (res) => Promise.resolve({ data: null, error: null }).then(res)
      : () => chain()),
    apply: () => chain(),
  });
  return { supabase: { from: vi.fn(() => chain()), rpc: vi.fn(() => chain()) } };
});

/**
 * Панель «Нанесения» — заглушка: холст (konva, справочник флэтов) проверяет
 * `design/ui/DesignTab.test.jsx`, здесь — встройка: ленивый вход, пропсы, адрес
 */
vi.mock('../design/ui/DesignTab', () => ({
  default: function DesignTabStub({ item, readOnly, compact, onOpenItem }) {
    return (
      <div data-testid="design-tab" data-design-canvas="">
        {`позиция ${item.key}; только чтение: ${readOnly}; узко: ${compact}`}
        <button type="button" onClick={onOpenItem}>Открыть нанесения</button>
      </div>
    );
  },
}));

/** Чертежи ленты изделий тоже читают `app_config` — здесь их нет (своя проверка — `GarmentPic.test.jsx`) */
vi.mock('../screens/orders/GarmentPic', () => ({ default: () => null }));

/**
 * Справочники ТЗ (веха 6+7): без сети — образцы фикстур. Иначе справочник
 * флэтов читал бы `app_config`, и сторож «не пишет в app_config» (он считает
 * обращения к таблице) путал бы чтение с записью
 */
vi.mock('../tz/tzCatalogs', async () => {
  const { fixtureCatalogs } = await import('../fixtures/loadFixture.testutil');
  const catalogs = fixtureCatalogs();
  return { useTzCatalogs: () => ({ catalogs, failed: false }) };
});

/* Ленивые части экрана: первая сборка модуля дольше, чем ждёт `findBy*` */
beforeAll(() => Promise.all([
  import('./ClientPanel'), import('../tz/ui/TzSummary'), import('../tz/ui/TzDialog'),
]), 60000);

const SKU = SKU_CATALOG_DEFAULT[2];
/**
 * Каталог моделей урезан: каждая строка `SkuList` считает цену «от …»,
 * и полный каталог с палитрой давал секунды на рендер — под нагрузкой полного
 * прогона тесты упирались в таймаут. Таймаут файла поднят по той же причине.
 */
const SMALL_SKU_CATALOG = SKU_CATALOG_DEFAULT.slice(0, 6);
vi.setConfig({ testTimeout: 30000 });
const FABRIC = 'cotton-kulirnaya-100-180';

const itemA = (over = {}) => newSalesItem({
  sku_code: SKU.code,
  product_type: SKU.name,
  fit: SKU.fit || 'regular',
  fabric_code: FABRIC,
  size_grid: { sizes: ['S', 'M'], rows: [{ color: 'Белый (01-01)', sizes: { S: 10, M: 5 } }] },
  ...over,
});

function LocationProbe() {
  const loc = useLocation();
  return <div data-testid="location">{loc.pathname}{loc.search}</div>;
}

/** Рабочее место с уже открытым заказом (`open` того же id ничего не читает) */
function renderWp(order, search = '') {
  vi.mocked(api.fetchSalesOrder).mockResolvedValue(order);
  useSalesStore.setState({
    current: order,
    currentLoading: false,
    saveState: isEditable(order) ? 'clean' : 'locked',
  });
  return render(
    <MemoryRouter initialEntries={[`/sales/${order.id}${search}`]}>
      <Routes>
        <Route path="/sales/:id" element={<><OrderWorkplace /><LocationProbe /></>} />
      </Routes>
    </MemoryRouter>,
  );
}

/** Рабочее место через настоящее открытие: заказ читается с «сервера» */
function renderFetched(order) {
  vi.mocked(api.fetchSalesOrder).mockResolvedValue(order);
  return render(
    <MemoryRouter initialEntries={[`/sales/${order.id}`]}>
      <Routes><Route path="/sales/:id" element={<OrderWorkplace />} /></Routes>
    </MemoryRouter>,
  );
}

const current = () => useSalesStore.getState().current;
const location = () => screen.getByTestId('location').textContent;
/** Панели грузятся лениво */
const dialog = (name) => screen.findByRole('dialog', { name });
const tiles = () => within(screen.getByRole('list', { name: 'Изделия заказа' })).getAllByRole('button', { name: /^(?!Удалить).*шт$/ });
/** jsdom без matchMedia: панели (`Drawer`) читают его; «меньше движения» — без анимаций */
const stubMedia = (compact = false) => vi.stubGlobal('matchMedia', (q) => ({
  matches: q.includes('reduced-motion') || (compact && q.includes('760')), media: q, addEventListener() {}, removeEventListener() {},
}));
const swatches = (root = document) => [...root.querySelectorAll('[data-swatch-circle]')].map((c) => c.closest('button'));
/** Образец цвета, которого нет у позиции: код из подписи «Имя (код)» */
function otherSwatch() {
  const el = swatches().find((s) => s.getAttribute('aria-pressed') === 'false');
  const code = /\(([^)]+)\)$/.exec(el.getAttribute('aria-label'))[1];
  return { el, code };
}

beforeEach(() => {
  __resetSalesStoreForTests();
  stubMedia();
  useStore.getState().resetItemFields();
  useStore.setState({ skuCatalog: SMALL_SKU_CATALOG });
  vi.mocked(api.saveSalesOrder).mockReset();
  vi.mocked(api.saveSalesOrder).mockResolvedValue({
    ok: true, saved: { id: 'o-1', order_number: 'PH-0042', updated_at: '2026-10-17T10:00:00Z' },
  });
  vi.mocked(api.fetchSalesOrder).mockReset();
  vi.mocked(supabase.from).mockClear();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('OrderWorkplace — разделы изделия', () => {
  it('выбор цвета пишет в сетку выбранной позиции, вторую не трогает', async () => {
    const a = itemA();
    const b = itemA({ size_grid: { sizes: ['S'], rows: [{ color: 'Белый (01-01)', sizes: { S: 7 } }] } });
    renderWp(newSalesOrder({ id: 'o-1', items: [a, b] }), `?tab=item&item=${b.key}`);
    const { el, code } = otherSwatch();
    fireEvent.click(el);
    const [na, nb] = current().items;
    expect(nb.size_grid.rows[0].color).toContain(code);
    expect(nb.size_grid.rows[0].sizes).toEqual({ S: 7 });
    expect(na).toBe(a);
  });

  it('переход на позицию B: правка уходит в B, позиция A остаётся прежней', async () => {
    const a = itemA();
    const b = itemA({ size_grid: { sizes: ['S'], rows: [{ color: 'Белый (01-01)', sizes: { S: 3 } }] } });
    renderWp(newSalesOrder({ id: 'o-1', items: [a, b] }), `?item=${a.key}`);
    fireEvent.click(tiles()[1]);
    await waitFor(() => expect(screen.getByTestId('location').textContent).toContain(`item=${b.key}`));
    const { el, code } = otherSwatch();
    fireEvent.click(el);
    expect(current().items[0]).toBe(a);
    expect(current().items[1].size_grid.rows[0].color).toContain(code);
  });

  it('«+ Нанесение» на цветном изделии — с подложкой «цветное», на белом — «белое» (обход, H-2)', () => {
    const dark = itemA({ size_grid: { sizes: ['S'], rows: [{ color: 'Сиреневый (14-02)', sizes: { S: 30 } }] } });
    renderWp(newSalesOrder({ id: 'o-1', items: [dark, itemA()] }), `?tab=item&item=${dark.key}`);
    fireEvent.click(screen.getByRole('button', { name: '+ Нанесение' }));
    expect(current().items[0].prints.map((p) => p.textile)).toEqual(['color']);
  });

  it('«+ Нанесение» на белом изделии — «белое»', () => {
    const a = itemA();
    renderWp(newSalesOrder({ id: 'o-1', items: [a] }), `?tab=item&item=${a.key}`);
    fireEvent.click(screen.getByRole('button', { name: '+ Нанесение' }));
    expect(current().items[0].prints.map((p) => p.textile)).toEqual(['white']);
  });

  it('правка на «Изделии» сохраняется с ценой заказа', async () => {
    renderWp(newSalesOrder({ id: 'o-1', items: [itemA()] }));
    fireEvent.click(otherSwatch().el);
    await act(() => useSalesStore.getState().flush());
    expect(api.saveSalesOrder).toHaveBeenCalledTimes(1);
    const payload = vi.mocked(api.saveSalesOrder).mock.calls[0][0];
    expect(payload.price_total).toEqual(expect.any(Number));
    expect(payload.price_total).not.toBeNull();
  });

  it('многоцветная позиция — плашка «разнесите по цветам» вместо панелей', () => {
    const multi = itemA({
      size_grid: { sizes: ['S'], rows: [{ color: 'Белый', sizes: { S: 1 } }, { color: 'Чёрный', sizes: { S: 2 } }] },
    });
    renderWp(newSalesOrder({ id: 'o-1', items: [multi] }));
    expect(screen.getByText(/В изделии 2 цвета — разнесите по цветам, чтобы править изделие/)).toBeInTheDocument();
    expect(swatches()).toHaveLength(0);
    expect(screen.getAllByRole('button', { name: /^Разнести по цветам/ }).length).toBeGreaterThan(0);
  });

  it('разнесение с плашки спрашивает и делает две позиции; подложка — по цвету строки (обход H-2)', async () => {
    const multi = itemA({
      size_grid: { sizes: ['S'], rows: [{ color: 'Белый', sizes: { S: 1 } }, { color: 'Чёрный', sizes: { S: 2 } }] },
      prints: [newSalesPrint({ method: 'silkscreen', textile: 'white' })],
    });
    renderWp(newSalesOrder({ id: 'o-1', items: [multi] }));
    const ask = vi.spyOn(confirmStore, 'confirm').mockResolvedValue(true);
    fireEvent.click(screen.getByRole('button', { name: 'Разнести по цветам' }));
    await waitFor(() => expect(current().items).toHaveLength(2));
    expect(ask).toHaveBeenCalled();
    expect(current().items.map((it) => it.prints[0].textile)).toEqual(['white', 'color']);
  });

  it('пустой заказ — «Добавить изделие», и только кнопка создаёт позицию', () => {
    renderWp(newSalesOrder({ id: 'o-1' }));
    expect(current().items).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: 'Добавить изделие' }));
    expect(current().items).toHaveLength(1);
    expect(screen.getByTestId('location').textContent).toContain(`item=${current().items[0].key}`);
  });

  it('ткань клиента: флажок пишет позицию и прячет выбор ткани', () => {
    renderWp(newSalesOrder({ id: 'o-1', items: [itemA()] }));
    expect(document.getElementById('garment-fabric-title')).not.toBeNull();
    // Заполненная позиция открывается свёрнутой: флажок — в разделе «Ткань и цвет»
    fireEvent.click(screen.getByLabelText(/^Ткань клиента/));
    expect(current().items[0].client_fabric).toBe(true);
    expect(document.getElementById('garment-fabric-title')).toBeNull();
  });

  it('кнопки «−» и «+» размеров названы по размеру, цены в таблице размеров нет', () => {
    renderWp(newSalesOrder({ id: 'o-1', items: [itemA()] }));
    // Запросы по роли на полном каталоге моделей и палитре — секунды; по подписи — мгновенно
    expect(screen.getAllByLabelText('Уменьшить M').length).toBeGreaterThan(0);
    fireEvent.click(screen.getAllByLabelText('Увеличить M')[0]);
    expect(current().items[0].size_grid.rows[0].sizes.M).toBe(6);
    expect(screen.queryByText('Цена/шт')).toBeNull();
  });

});

describe('OrderWorkplace — панели и адрес', () => {
  it('?tab=client открывает «Заказ и клиент»; «Готово» убирает tab, изделие остаётся', async () => {
    const a = itemA();
    renderWp(newSalesOrder({ id: 'o-1', items: [a] }), `?tab=client&item=${a.key}`);
    expect(within(await dialog('Заказ и клиент')).getByLabelText('Компания или имя')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Готово' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(location()).toBe(`/sales/o-1?item=${a.key}`);
  });

  it('плитки клиента и сроков открывают панель; Escape закрывает и возвращает фокус на них', async () => {
    renderWp(newSalesOrder({ id: 'o-1', items: [itemA()] }));
    const facts = screen.getByRole('button', { name: /изменить клиента и\s+сроки/ });
    facts.focus();
    fireEvent.click(facts);
    expect(location()).toContain('tab=client');
    const panel = await dialog('Заказ и клиент');
    expect(panel.contains(document.activeElement)).toBe(true);
    fireEvent.keyDown(document.activeElement, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(location()).not.toContain('tab=');
    await waitFor(() => expect(document.activeElement).toBe(facts));
  });

  it('менеджер в панели клиента — только чтение', async () => {
    renderWp(newSalesOrder({ id: 'o-1', manager: 'Анна' }), '?tab=client');
    const manager = await screen.findByLabelText('Менеджер');
    expect(manager).toHaveAttribute('readonly');
    expect(manager).toHaveValue('Анна');
  });

  it('?tab=summary фокусирует заголовок «Итога»', async () => {
    renderWp(newSalesOrder({ id: 'o-1', items: [itemA()] }), '?tab=summary');
    await waitFor(() => expect(document.activeElement?.id).toBe('wp-send-head'));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('«Открыть ТЗ» — сразу ТЗ выбранного изделия', async () => {
    renderWp(newSalesOrder({ id: 'o-1', items: [itemA()] }));
    fireEvent.click(screen.getByRole('button', { name: 'Открыть ТЗ' }));
    expect(within(await screen.findByRole('dialog', { name: /^ТЗ: / })).getByRole('button', { name: 'Скачать PDF' })).toBeInTheDocument();
  });
});

describe('OrderWorkplace — панель «Нанесения» (веха 5а)', () => {
  const layout = { v: 1, flat_id: 'tshirt-test', flat_version: 1, view: 'front', area_id: 'chest', x_mm: 240, y_mm: 167, rotation_deg: 0, flip_h: false, flip_v: false,
    asset: { type: 'png', source_file: 'logo.png', intrinsic_w_mm: 120, intrinsic_h_mm: 80, size_estimated: false, has_preview: false } };

  it('?tab=design: холст выбранного изделия лениво; открытие ничего не пишет', async () => {
    const a = itemA();
    const b = itemA();
    renderWp(newSalesOrder({ id: 'o-1', items: [a, b] }), `?tab=design&item=${b.key}`);
    const stub = await within(await dialog('Нанесения')).findByTestId('design-tab');
    expect(stub.textContent).toContain(`позиция ${b.key}; только чтение: false; узко: false`);
    expect(current().items[0]).toBe(a);
    expect(current().items[1]).toBe(b);
    expect(useSalesStore.getState().saveState).toBe('clean');
  });

  it('≤ 760: холсту передаётся узкая раскладка', async () => {
    stubMedia(true);
    renderWp(newSalesOrder({ id: 'o-1', items: [itemA()] }), '?tab=design');
    expect((await screen.findByTestId('design-tab')).textContent).toContain('узко: true');
  });

  it('«Не размещено на изделии: N», когда строки без холста; все на холсте или нанесений нет — пометки нет', () => {
    const half = itemA({ flat_id: 'tshirt-test', prints: [newSalesPrint({ zone: 'Грудь', layout }), newSalesPrint({ zone: 'Рукав' })] });
    const first = renderWp(newSalesOrder({ id: 'o-1', items: [half] }));
    expect(screen.getByText(/^Не размещено на изделии: 1$/)).toBeInTheDocument();
    first.unmount();
    const full = itemA({ flat_id: 'tshirt-test', prints: [newSalesPrint({ zone: 'Грудь', layout })] });
    const second = renderWp(newSalesOrder({ id: 'o-2', items: [full] }));
    expect(screen.queryByText(/Не размещено/)).toBeNull();
    second.unmount();
    renderWp(newSalesOrder({ id: 'o-3', items: [itemA()] }));
    expect(screen.queryByText(/Не размещено/)).toBeNull();
  });

  it('строка на холсте — мм только чтение, «Изменить на холсте» открывает панель; из неё — назад к строкам', async () => {
    const a = itemA({ flat_id: 'tshirt-test', prints: [newSalesPrint({ zone: 'Грудь', width_mm: 120, height_mm: 80, layout })] });
    renderWp(newSalesOrder({ id: 'o-1', items: [a] }), `?item=${a.key}`);
    fireEvent.click(screen.getByRole('button', { name: 'Параметры нанесения: Грудь', expanded: false }));
    // Первое «Ширина, мм» — у нанесения
    expect(screen.getAllByLabelText('Ширина, мм')[0]).toHaveAttribute('readonly');
    fireEvent.click(screen.getByRole('button', { name: 'Изменить на холсте' }));
    await waitFor(() => expect(location()).toContain('tab=design'));
    expect(location()).toContain(`item=${a.key}`);
    await screen.findByTestId('design-tab');
    fireEvent.click(screen.getByRole('button', { name: 'Открыть нанесения' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(location()).not.toContain('tab=');
  });

  it('нажатие на строку нанесения сразу открывает редактор', async () => {
    const a = itemA({ prints: [newSalesPrint({ zone: 'Грудь' })] });
    renderWp(newSalesOrder({ id: 'o-1', items: [a] }), `?item=${a.key}`);
    fireEvent.click(screen.getByRole('button', { name: /^Грудь/ }));
    await waitFor(() => expect(location()).toContain('tab=design'));
  });

  it('≤ 760: нанесение, которого нет на изделии, раскрывает свои поля', () => {
    stubMedia(true);
    const a = itemA({ prints: [newSalesPrint({ zone: 'Рукав' })] });
    renderWp(newSalesOrder({ id: 'o-1', items: [a] }), `?item=${a.key}`);
    fireEvent.click(screen.getByRole('button', { name: /^Рукав/, expanded: false }));
    expect(location()).not.toContain('tab=');
    expect(screen.getByRole('button', { name: 'Параметры нанесения: Рукав' })).toHaveAttribute('aria-expanded', 'true');
  });

  it('заказ не черновик — холст только для чтения', async () => {
    renderWp(newSalesOrder({ id: 'o-1', status: 'production', items: [itemA()] }), '?tab=design');
    expect((await screen.findByTestId('design-tab')).textContent).toContain('только чтение: true');
  });
});

describe('OrderWorkplace — ссылка на раздел изделия (`sec`)', () => {
  const summaryOf = (key) => document.querySelector(`#item-sec-${key} > summary`);

  it('раскрывает раздел, ставит на него фокус и уходит из адреса', async () => {
    const a = itemA();
    const b = itemA();
    renderWp(newSalesOrder({ id: 'o-1', items: [a, b] }), `?tab=item&item=${b.key}&sec=labels`);
    await waitFor(() => expect(document.activeElement).toBe(summaryOf('labels')));
    expect(document.getElementById('item-sec-labels')).toHaveAttribute('open');
    await waitFor(() => expect(location()).toBe(`/sales/o-1?item=${b.key}`));
  });

  it('просьба выполняется один раз: другое изделие фокус к разделу не уводит', async () => {
    renderWp(newSalesOrder({ id: 'o-1', items: [itemA(), itemA()] }), '?sec=labels');
    await waitFor(() => expect(document.activeElement).toBe(summaryOf('labels')));
    await waitFor(() => expect(location()).not.toContain('sec='));
    const second = tiles()[1];
    second.focus();
    fireEvent.click(second);
    await act(() => new Promise((resolve) => { requestAnimationFrame(() => requestAnimationFrame(resolve)); }));
    expect(document.activeElement).toBe(second);
    expect(document.getElementById('item-sec-labels')).not.toHaveAttribute('open');
  });

  it('замечание цены ведёт в раздел, где его исправляют', async () => {
    const bad = itemA({ sku_code: 'NOPE', product_type: 'Нечто' });
    renderWp(newSalesOrder({ id: 'o-1', items: [itemA(), bad] }));
    fireEvent.click(screen.getByRole('link', { name: /нужна ручная цена/ }));
    await waitFor(() => expect(document.activeElement).toBe(summaryOf('model')));
    await waitFor(() => expect(location()).toBe(`/sales/o-1?item=${bad.key}`));
  });

  it('раздела нет (изделие в нескольких цветах) — к началу изделия; изделий нет — к кнопке «Добавить изделие»', async () => {
    const many = itemA({ size_grid: { sizes: ['S'], rows: [{ color: 'A', sizes: { S: 1 } }, { color: 'B', sizes: { S: 1 } }] } });
    const first = renderWp(newSalesOrder({ id: 'o-1', items: [many] }), '?sec=fabric');
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('heading', { level: 2, name: new RegExp(`^${SKU.name}`) })));
    first.unmount();
    renderWp(newSalesOrder({ id: 'o-2' }), '?tab=item&sec=item');
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Добавить изделие' })));
  });

  it('обычное открытие заказа фокус не трогает', async () => {
    renderWp(newSalesOrder({ id: 'o-1', items: [itemA()] }), '?tab=item');
    await act(() => new Promise((resolve) => { requestAnimationFrame(() => requestAnimationFrame(resolve)); }));
    expect(document.activeElement).toBe(document.body);
  });
});

describe('OrderWorkplace — «Итог»', () => {
  it('итог заказа и пометка «нужна ручная цена» ссылкой на изделие', () => {
    const bad = itemA({ sku_code: 'NOPE', product_type: 'Нечто' });
    renderWp(newSalesOrder({ id: 'o-1', items: [itemA(), bad] }));
    expect(screen.getByTestId('order-total').textContent).toMatch(/₽/);
    const link = screen.getByRole('link', { name: /нужна ручная цена/ });
    expect(link.getAttribute('href')).toContain(`item=${bad.key}`);
    expect(link.getAttribute('href')).toContain('tab=item');
    expect(screen.getByText('Из чего сложилась цена')).toBeInTheDocument();
  });
});

describe('OrderWorkplace — сохранение и только чтение', () => {
  it('заказ в производстве: панели только для чтения, текст по статусу', () => {
    renderWp(newSalesOrder({ id: 'o-1', status: 'production', items: [itemA()] }));
    expect(screen.getByText('Только просмотр')).toHaveAttribute('role', 'status');
    expect(screen.getAllByText('В производстве').length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: /изменить клиента/ })).toBeNull();
    const all = swatches();
    expect(all.length).toBeGreaterThan(0);
    expect(all.every((s) => s.getAttribute('aria-disabled') === 'true')).toBe(true);
    const before = current();
    fireEvent.click(all.find((s) => s.getAttribute('aria-pressed') === 'false'));
    expect(current()).toBe(before);
    expect(screen.queryByRole('button', { name: 'Добавить изделие' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Действия с изделием/ })).toBeNull();
    expect(screen.getAllByLabelText('Увеличить M')[0]).toBeDisabled();
  });

  it('заказ в производстве: клиента и нанесения можно посмотреть', async () => {
    renderWp(newSalesOrder({ id: 'o-1', status: 'production', bitrix_id: '[777]', items: [itemA({ prints: [newSalesPrint({ zone: 'Грудь' })] })] }));
    fireEvent.click(screen.getByRole('button', { name: /посмотреть клиента и\s+сроки/ }));
    const client = await dialog('Заказ и клиент');
    expect(within(client).getByLabelText('Сделка Bitrix')).toHaveValue('[777]');
    expect(within(client).getByLabelText('Сделка Bitrix')).toBeDisabled();
    fireEvent.click(within(client).getByRole('button', { name: 'Готово' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    fireEvent.click(screen.getAllByRole('button', { name: /^(Изделие|Перед|Спина): посмотреть/ })[0]);
    expect((await screen.findByTestId('design-tab')).textContent).toContain('только чтение: true');
    fireEvent.click(screen.getByRole('button', { name: 'Открыть нанесения' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    fireEvent.click(screen.getByRole('button', { name: 'Посмотреть нанесения' }));
    expect(await screen.findByTestId('design-tab')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '+ Нанесение' })).toBeNull();
  });

  it.each([
    ['ready_to_launch', 'Отправлен в работу, правки закрыты'],
    ['done', 'Только просмотр'],
    ['archived', 'Только просмотр'],
  ])('статус %s — «%s»', (status, text) => {
    renderWp(newSalesOrder({ id: 'o-1', status, items: [itemA()] }));
    expect(screen.getByText(text)).toHaveAttribute('role', 'status');
  });

  it('вышло обновление — текст и кнопка «Обновить страницу»', () => {
    renderWp(newSalesOrder({ id: 'o-1', items: [itemA()] }));
    act(() => useSalesStore.setState({ saveState: 'outdated' }));
    expect(screen.getByText('Вышло обновление: обновите страницу, последняя правка не сохранена')).toHaveAttribute('role', 'status');
    expect(screen.getByRole('button', { name: 'Обновить страницу' })).toBeInTheDocument();
  });

  it.each([
    ['clean', 'Сохранено'],
    ['saving', 'Сохраняю…'],
    ['error', 'Не сохранено, повторим при следующей правке'],
    ['conflict', 'Заказ изменён в другой вкладке: обновите страницу'],
  ])('состояние %s — «%s»', (state, text) => {
    renderWp(newSalesOrder({ id: 'o-1', items: [itemA()] }));
    act(() => useSalesStore.setState({ saveState: state }));
    expect(screen.getByText(text)).toHaveAttribute('role', 'status');
  });

  it.each([
    ['черновик', newSalesOrder({ id: 'o-1', items: [itemA()] })],
    ['пустой черновик', newSalesOrder({ id: 'o-1' })],
    ['в производстве', newSalesOrder({ id: 'o-1', status: 'production', items: [itemA()] })],
    ['многоцветный', newSalesOrder({
      id: 'o-1',
      items: [itemA({ size_grid: { sizes: ['S'], rows: [{ color: 'A', sizes: { S: 1 } }, { color: 'B', sizes: { S: 1 } }] } })],
    })],
    ['модель не из каталога', newSalesOrder({ id: 'o-1', items: [itemA({ sku_code: 'NOPE', product_type: 'Своё' })] })],
  ])('открытие заказа (%s) не зовёт сохранение', async (_name, order) => {
    const { unmount } = renderFetched(order);
    await waitFor(() => expect(current()?.id).toBe('o-1'));
    await screen.findByRole('heading', { level: 1 });
    unmount();
    await act(() => useSalesStore.getState().flush());
    expect(api.saveSalesOrder).not.toHaveBeenCalled();
  });

  it('рабочее место не пишет в app_config (перетаскивание моделей выключено)', async () => {
    renderWp(newSalesOrder({ id: 'o-1', items: [itemA()] }));
    // Выбранная модель свёрнута в строку (08.12) — каталог открывает «Сменить модель»
    fireEvent.click(screen.getByRole('button', { name: 'Сменить модель' }));
    // Плитки сетки моделей (10.12): кнопки с aria-pressed, ни одна не перетаскивается
    const rows = [...document.querySelectorAll('button[aria-pressed]')].filter((el) => SMALL_SKU_CATALOG.some((s) => el.textContent.includes(s.name) && el.textContent.includes(s.code)));
    expect(rows.length).toBeGreaterThan(1);
    expect(rows.every((r) => r.getAttribute('draggable') !== 'true')).toBe(true);
    fireEvent.drop(rows[1], { dataTransfer: { dropEffect: 'move' } });
    fireEvent.click(otherSwatch().el);
    await act(() => useSalesStore.getState().flush());
    const tables = vi.mocked(supabase.from).mock.calls.map((c) => c[0]);
    expect(tables).not.toContain('app_config');
  });
});

describe('OrderWorkplace — перенесено из карточки заказа', () => {
  const priced = () => itemA({
    size_grid: { sizes: ['S'], rows: [{ color: 'Белый (01-01)', sizes: { S: 10 } }] },
    manual_unit_price: 1000,
  });

  it('скидка в рублях: вид выбирают при пустой сумме — он не слетает на «%»', () => {
    renderWp(newSalesOrder({ id: 'o-1', items: [priced()] }));
    fireEvent.change(screen.getByLabelText('Вид скидки'), { target: { value: 'sum' } });
    const amount = screen.getByLabelText('Размер скидки');
    fireEvent.focus(amount);
    fireEvent.change(amount, { target: { value: '1000' } });
    expect(current().discount).toEqual({ mode: 'sum', value: 1000 });
    expect(screen.getByTestId('order-total').textContent).toBe(`${(9000).toLocaleString('ru-RU')} ₽`);
  });

  it('скидка в процентах не больше 100', () => {
    renderWp(newSalesOrder({ id: 'o-1' }), '?tab=client');
    const amount = screen.getByLabelText('Размер скидки');
    fireEvent.focus(amount);
    fireEvent.change(amount, { target: { value: '150' } });
    expect(current().discount).toEqual({ mode: 'pct', value: 100 });
  });

  it('ручная цена позиции пишется по ключу позиции', () => {
    const a = itemA();
    const b = itemA();
    renderWp(newSalesOrder({ id: 'o-1', items: [a, b] }), `?item=${b.key}`);
    fireEvent.change(screen.getByLabelText('Ручная цена за штуку'), { target: { value: '1000' } });
    expect(current().items[1].manual_unit_price).toBe(1000);
    expect(current().items[0]).toBe(a);
  });

  it('уход с рабочего места сразу после правки не затирает цену в базе', async () => {
    const { unmount } = renderWp(newSalesOrder({ id: 'o-1', items: [itemA()] }));
    fireEvent.click(screen.getAllByLabelText('Увеличить S')[0]);
    unmount();
    await waitFor(() => expect(api.saveSalesOrder).toHaveBeenCalled());
    const payload = vi.mocked(api.saveSalesOrder).mock.calls.at(-1)[0];
    expect(payload.price_total).toEqual(expect.any(Number));
    expect(payload.items[0].price_unit).toEqual(expect.any(Number));
  });
});
