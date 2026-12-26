import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { installSupabaseMock, FX_CREATED, type MockCall } from './support/mockSupabase';
import { hoodieItem, orderCatalogs } from './support/orderCatalogFx';
import { seedFlatObjects, seedFlatsCatalog } from './support/flatsFixture';
import {
  clientFacts, closePanel, doneClient, openBreakdown, openClient, openSection, orderTotal, panel,
} from './support/orderFlowUi';

/**
 * Рабочее место заказа v4 `/sales/:id` (веха 3, задача 7): настоящий
 * supabase-js, настоящие панели визарда и автосохранение, мок сети.
 *
 * Проверяется путь до БАЗЫ, а не вид: что правка на панелях визарда доходит
 * до `order_v4_save_full` (буфер позиции → `bindBuffer` → заказ), что копия
 * в другом цвете не тянет правку в исходную позицию (отписка в cleanup
 * `useItemBuffer`), и что перезагрузка открывает записанное — мок отдаёт
 * сохранённый payload следующим чтением.
 *
 * Сторожа проверены мутацией (отчёт задачи 7): без `bindBuffer` размеры
 * не доезжают до сохранения, без отписки правка копии затирает исходную
 * позицию — оба раза основной сценарий красный.
 */

type SavedItem = {
  key: string;
  sku_code: string;
  product_type: string;
  fabric_code: string;
  extras: string[];
  size_grid: { sizes: string[]; rows: { color: string; sizes: Record<string, number> }[] };
};
type SavedOrder = {
  id: string | null;
  client_rev: number;
  customer: string;
  price_total: number | null;
  items: SavedItem[];
};

const saves = (calls: MockCall[]) => calls
  .filter((c) => c.kind === 'rpc' && c.name === 'order_v4_save_full')
  .map((c) => (c.body as { p_order: SavedOrder }).p_order);

const qty = (it: SavedItem) => it.size_grid.rows
  .reduce((n, r) => n + Object.values(r.sizes).reduce((a, b) => a + Number(b || 0), 0), 0);

/** Автосохранение дошло: индикатор «Сохранено» после правки */
async function settled(page: Page) {
  await expect(page.getByRole('status').filter({ hasText: /^Сохранено$/ })).toBeVisible();
}

/** Количество размера в таблице визарда (поле с отложенной записью — уходим с него) */
async function setSize(page: Page, size: string, n: number) {
  const input = page.getByRole('spinbutton', { name: `Размер ${size}`, exact: true });
  await input.fill(String(n));
  await input.blur();
}

/** Лента изделий плитками — одна на всех ширинах */
const listRows = (page: Page) => page.getByRole('list', { name: 'Изделия заказа' }).getByRole('listitem');
const tile = (page: Page, index: number) => listRows(page).nth(index).locator('button[id^="order-item-"]');

async function selectItem(page: Page, index: number) {
  await tile(page, index).click();
  await expect(tile(page, index)).toHaveAttribute('aria-current', 'true');
}

/** Строки «Из чего сложилась цена» — по одной на изделие */
async function expectPriceRows(page: Page, n: number) {
  const breakdown = await openBreakdown(page);
  await expect(breakdown.locator('dt small').filter({ hasText: /^\d+\sшт\sпо/ })).toHaveCount(n);
}

/** Открытая панель дорастает из кнопки: axe мерит контраст после анимации */
const still = (page: Page) => page.evaluate(() => Promise.all(document.getAnimations()
  .filter((a) => a.effect?.getTiming().iterations !== Infinity)
  .map((a) => a.finished.catch(() => null))));

const DRAFT_ITEM = {
  id: '6f1c2d3e-0000-4000-8000-000000000001',
  kind: 'sku',
  sku_code: '',
  product_type: 'Худи',
  fabric_code: '',
  main_fabric: 'Футер 3-х нитка',
  color_supplier: '',
  size_grid: {
    sizes: ['M', 'L'],
    rows: [
      { color: 'Чёрный (40-01)', sizes: { M: 10, L: 5 } },
      { color: 'Белый (01-01)', sizes: { M: 4, L: 2 } },
    ],
  },
  extras: [],
  sort_order: 0,
  order_item_prints: [],
  order_item_labels: [],
};

const salesRow = (id: string, status: string, items: unknown[]) => ({
  id,
  schema_version: 4,
  order_number: 'PH-9100',
  title: 'Худи для команды',
  customer: 'ООО Тест',
  status,
  kind: 'run',
  price_total: 12000,
  due_date: null,
  updated_at: FX_CREATED,
  created_by: null,
  order_items: items,
  order_notes_cards: [],
});

test.describe('рабочее место заказа', () => {
  test('новый заказ: изделие на панелях визарда, копия в цвете, клиент, цена — до базы и обратно', async ({ page }) => {
    const calls: MockCall[] = [];
    await installSupabaseMock(page, { calls });
    await page.goto('/sales?studio=1');

    await page.getByRole('main').getByRole('button', { name: 'Новый заказ' }).first().click();
    await expect(page).toHaveURL(/\/sales\/mock-sales-1\?tab=item$/);
    await page.getByRole('button', { name: 'Добавить изделие' }).click();

    // Модель → ткань → цвет → размеры 10 + 5 → обработка
    await page.getByRole('button', { name: /^Худи Regular regular/ }).click();
    await page.getByRole('button', { name: /^Футер 3-х нитка петля 65% хб/ }).first().click();
    await page.getByRole('button', { name: 'Чёрный (40-01)', exact: true }).click();
    await setSize(page, 'M', 10);
    await setSize(page, 'L', 5);
    await openSection(page, 'Обработки');
    // Обработка — строка-флажок `role="checkbox"` прямо в разделе
    const extra = page.locator('#item-sec-extras [role="checkbox"]').first();
    await extra.click();
    await expect(extra).toHaveAttribute('aria-checked', 'true');
    await settled(page);

    const first = saves(calls).at(-1)!;
    expect(first.items).toHaveLength(1);
    const original = first.items[0];
    expect(original.sku_code).not.toBe('');
    expect(original.fabric_code).not.toBe('');
    expect(original.extras).toHaveLength(1);
    expect(original.size_grid.rows).toEqual([
      { color: 'Чёрный (40-01)', sizes: expect.objectContaining({ M: 10, L: 5 }) },
    ]);

    // «Копия в другом цвете»: новая позиция с нулём штук, ей — свои размеры
    const actions = page.getByRole('button', { name: /^Действия с изделием/ }).first();
    const copy = page.getByRole('button', { name: /^Копия в другом цвете…/ });
    // Передумал — фокус возвращается на кнопку меню: сам пункт к этому времени исчез
    await actions.click();
    await copy.click();
    await expect(page.getByLabel('Цвет нового изделия')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(actions).toBeFocused();
    await actions.click();
    await copy.click();
    await page.getByLabel('Цвет нового изделия').fill('Белый (01-01)');
    await page.getByRole('button', { name: 'Создать изделие' }).click();
    await expect(listRows(page)).toHaveCount(2);
    // Копия выбрана и загружена в буфер: её штуки — с нуля
    await expect(tile(page, 1)).toHaveAttribute('aria-current', 'true');
    await expect(page.getByRole('spinbutton', { name: 'Размер L', exact: true })).toHaveValue(/^0?$/);
    await setSize(page, 'M', 3);
    await settled(page);

    // Клиент — в панели «Заказ и клиент» из шапки
    await openClient(page);
    await page.getByLabel('Компания или имя').fill('ООО Ромашка');
    // «Комментарий к заказу и упаковке» (веха 8): мок отвечает как сервер после K — поле есть
    await page.getByRole('textbox', { name: 'Комментарий к заказу и упаковке' }).fill('Упаковать по 10 шт.');
    await settled(page);
    await doneClient(page);

    // «Итог» — на том же экране: строка на каждое изделие, сумма больше нуля
    await expectPriceRows(page, 2);
    // Итог на экране — не ноль (цифры есть и они не «0 ₽»)
    const total = page.getByTestId('order-total');
    await expect(total).toHaveText(/[1-9]/);
    await settled(page);

    const last = saves(calls).at(-1)!;
    expect(last.client_rev).toBe(4);
    expect(last.notes).toBe('Упаковать по 10 шт.');
    expect(last.id).toBe('mock-sales-1');
    expect(last.customer).toBe('ООО Ромашка');
    expect(last.price_total).toBeGreaterThan(0);
    expect(last.items).toHaveLength(2);
    const [a, b] = last.items;
    // Исходная позиция не задета правкой копии (отписка буфера при смене позиции)
    expect(a.key).toBe(original.key);
    expect(a.size_grid.rows).toEqual(original.size_grid.rows);
    expect(qty(a)).toBe(15);
    expect(b.key).not.toBe(a.key);
    expect(b.sku_code).toBe(a.sku_code);
    expect(b.size_grid.rows).toHaveLength(1);
    expect(b.size_grid.rows[0].color).toBe('Белый (01-01)');
    expect(qty(b)).toBe(3);

    // Перезагрузка открывает записанное
    const savesBefore = saves(calls).length;
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('ООО Ромашка PH-9001');
    await expectPriceRows(page, 2);
    await expect(listRows(page)).toHaveCount(2);
    // В адресе осталась копия: её 3 шт; исходная — 10 + 5
    await openSection(page, 'Размеры и тираж');
    await expect(page.getByRole('spinbutton', { name: 'Размер M', exact: true })).toHaveValue('3');
    await selectItem(page, 0);
    await openSection(page, 'Размеры и тираж');
    await openSection(page, 'Ткань и цвет');
    await expect(page.getByRole('spinbutton', { name: 'Размер M', exact: true })).toHaveValue('10');
    await expect(page.getByRole('spinbutton', { name: 'Размер L', exact: true })).toHaveValue('5');
    await expect(page.getByRole('button', { name: 'Чёрный (40-01)', exact: true })).toHaveAttribute('aria-pressed', 'true');
    // Комментарий к заказу и упаковке на месте после перезагрузки
    await openClient(page);
    await expect(page.getByRole('textbox', { name: 'Комментарий к заказу и упаковке' })).toHaveValue('Упаковать по 10 шт.');
    // Открытие ничего не пишет
    await page.waitForTimeout(1500);
    expect(saves(calls)).toHaveLength(savesBefore);
  });

  test('срок сдачи: опечатка в годе видна в поле, на плитке, в списке и держит отправку', async ({ page }) => {
    const calls: MockCall[] = [];
    const id = '6f1c2d3e-0000-4000-8000-0000000000ab';
    await page.clock.setFixedTime('2026-12-25T09:00:00Z');
    await installSupabaseMock(page, { calls, salesOrders: [{ ...salesRow(id, 'draft', [DRAFT_ITEM]), due_date: '2099-03-04' }] });

    await page.goto('/sales?studio=1');
    await expect(page.getByText(/до\s4\sмар\s2099/)).toBeVisible();

    await page.goto(`/sales/${id}?tab=client&studio=1`);
    const due = page.getByLabel('Срок сдачи');
    await expect(due).toHaveAttribute('aria-invalid', 'true');
    await expect(panel(page, 'Заказ и клиент').getByText(/Проверьте год в\sсроке сдачи/)).toBeVisible();
    await closePanel(page);
    await expect(clientFacts(page)).toContainText(/4\sмарта\s2099/);
    await expect(clientFacts(page)).toContainText('проверьте год');
    await expect(orderTotal(page).getByText(/Проверьте год в\sсроке сдачи/)).toBeVisible();

    await openClient(page);
    await due.fill('2027-03-04');
    await due.blur();
    await expect(due).not.toHaveAttribute('aria-invalid', 'true');
    await closePanel(page);
    await expect(clientFacts(page)).toContainText(/69\sдней\sдо\sсдачи/);
    await expect(orderTotal(page).getByText(/Проверьте год в\sсроке сдачи/)).toHaveCount(0);
  });

  test('заказ отправлен в работу (ready_to_launch) — только просмотр, сохранений нет', async ({ page }) => {
    const calls: MockCall[] = [];
    const id = '6f1c2d3e-0000-4000-8000-0000000000aa';
    const item = { ...DRAFT_ITEM, size_grid: { sizes: ['M', 'L'], rows: [DRAFT_ITEM.size_grid.rows[0]] } };
    await installSupabaseMock(page, { calls, salesOrders: [salesRow(id, 'ready_to_launch', [item])] });
    await page.goto(`/sales/${id}?tab=item&studio=1`);

    await expect(page.getByRole('status').filter({ hasText: 'Отправлен в работу, правки закрыты' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Добавить изделие' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^Действия с изделием/ })).toHaveCount(0);
    await openSection(page, 'Размеры и тираж');
    await expect(page.getByRole('spinbutton', { name: 'Размер M', exact: true })).toBeDisabled();

    // Клиента и нанесения можно посмотреть: панели открываются, поля в них закрыты
    await expect(clientFacts(page)).toHaveCount(0);
    await page.getByRole('button', { name: /посмотреть клиента и\s+сроки/ }).click();
    await expect(page.getByLabel('Компания или имя')).toBeDisabled();
    await page.getByRole('button', { name: 'Готово', exact: true }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await openSection(page, 'Нанесения');
    await page.getByRole('button', { name: 'Посмотреть нанесения' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.goto(`/sales/${id}?tab=client&studio=1`);
    await expect(page.getByLabel('Компания или имя')).toBeDisabled();
    await page.waitForTimeout(1500);
    expect(saves(calls)).toHaveLength(0);
  });

  test('разбор цены открыли, пока грузится блок оплаты, — он не закрывается сам', async ({ page }) => {
    const id = '6f1c2d3e-0000-4000-8000-0000000000ab';
    await installSupabaseMock(page, { salesOrders: [salesRow(id, 'draft', [DRAFT_ITEM])] });
    let release = () => {};
    const gate = new Promise<void>((resolve) => { release = resolve; });
    await page.route('**/tz/ui/TzSummary.jsx*', async (route) => { await gate; await route.continue(); });
    await page.goto(`/sales/${id}?tab=item&studio=1`, { waitUntil: 'commit' });
    await expect(orderTotal(page).getByText('Загружаем оплату и отправку…')).toBeVisible();

    // Временный вид не нажимается: раскрытое в нём закрылось бы, когда придёт настоящий
    const opening = openBreakdown(page);
    await Promise.race([opening, page.waitForTimeout(500)]);
    release();
    const breakdown = await opening;
    await expect(orderTotal(page).getByRole('region', { name: 'Оплата' })).toBeVisible();
    await expect(breakdown).toHaveJSProperty('open', true);
  });

  test('«Вышло обновление» — плашка и кнопка «Обновить страницу», правка дальше не уходит', async ({ page }) => {
    const calls: MockCall[] = [];
    const id = '6f1c2d3e-0000-4000-8000-0000000000bb';
    await installSupabaseMock(page, {
      calls,
      salesOrders: [salesRow(id, 'draft', [])],
      salesSaveFailure: { code: 'P0001', message: 'Вышло обновление — обновите страницу, правка не сохранена' },
    });
    await page.goto(`/sales/${id}?tab=client&studio=1`);

    await page.getByLabel('Компания или имя').fill('ООО Новое имя');
    await expect(page.getByRole('status').filter({
      hasText: 'Вышло обновление: обновите страницу, последняя правка не сохранена',
    })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Обновить страницу' })).toBeVisible();
    await expect(page.getByRole('status', { name: 'Обновление приложения' })).toContainText('Обновите страницу');

    // Конечное состояние: поля закрыты, повторных сохранений нет
    const n = saves(calls).length;
    expect(n).toBe(1);
    await expect(page.getByLabel('Компания или имя')).toBeDisabled();
    await page.waitForTimeout(1500);
    expect(saves(calls)).toHaveLength(n);
  });

  test('многоцветная позиция — плашка «Разнести по цветам», после разнесения две позиции', async ({ page }) => {
    const calls: MockCall[] = [];
    const id = '6f1c2d3e-0000-4000-8000-0000000000cc';
    await installSupabaseMock(page, { calls, salesOrders: [salesRow(id, 'draft', [DRAFT_ITEM])] });
    await page.goto(`/sales/${id}?tab=item&studio=1`);

    await expect(page.getByRole('note')).toContainText('В изделии 2 цвета — разнесите по цветам');
    // Панели визарда для многоцветной позиции не показываются
    await expect(page.getByRole('spinbutton', { name: 'Размер M', exact: true })).toHaveCount(0);
    await page.getByRole('note').getByRole('button', { name: 'Разнести по цветам' }).click();
    await page.getByRole('dialog').getByRole('button', { name: /Разнести/ }).click();

    await expect(listRows(page)).toHaveCount(2);
    await expect(page.getByRole('note')).toHaveCount(0);
    await settled(page);

    const last = saves(calls).at(-1)!;
    expect(last.items).toHaveLength(2);
    expect(last.items.map((it) => it.size_grid.rows.map((r) => r.color))).toEqual([
      ['Чёрный (40-01)'], ['Белый (01-01)'],
    ]);
    expect(last.items.map(qty)).toEqual([15, 6]);
    expect(last.items[0].key).toBe(DRAFT_ITEM.id);
  });

  test('снятый цвет, цвет чужой палитры и свой текстом — показаны как есть, открытие ничего не пишет', async ({ page }) => {
    // Веха 4: справочник «Поставщики и палитры». Снятый с продажи цвет
    // и цвет из другой палитры в заказе уже стоят — заказ их не стирает
    const calls: MockCall[] = [];
    const id = '6f1c2d3e-0000-4000-8000-0000000000ff';
    const items = [
      { ...hoodieItem('6f1c2d3e-0000-4000-8000-0000000000f1', 'Бордо (77-07)'), sort_order: 0 },
      { ...hoodieItem('6f1c2d3e-0000-4000-8000-0000000000f2', 'Белый (5001)'), sort_order: 1 },
      { ...hoodieItem('6f1c2d3e-0000-4000-8000-0000000000f3', 'розовый'), sort_order: 2 },
    ];
    await installSupabaseMock(page, { calls, catalogs: orderCatalogs(), salesOrders: [salesRow(id, 'draft', items)] });
    await page.goto(`/sales/${id}?tab=item&studio=1`);

    const current = page.getByTestId('color-current');
    // Снятый: с пометкой, в палитре не предлагается
    await expect(current).toHaveText(/Выбран: Бордо \(77-07\) — снят с продажи/);
    await expect(page.getByRole('button', { name: 'Бордо (77-07)', exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Чёрный (40-01)', exact: true })).toBeVisible();

    // Из палитры другого поставщика (ткань без поставщика — палитра по умолчанию)
    await selectItem(page, 1);
    await expect(current).toHaveText(/Выбран: Белый \(5001\) — из палитры «Медастекс»/);

    // Свой цвет текстом — в поле «Свой цвет», без пометки
    await selectItem(page, 2);
    await expect(current).toHaveCount(0);
    await expect(page.getByLabel('Свой цвет', { exact: true })).toHaveValue('розовый');

    await page.waitForTimeout(1500);
    expect(saves(calls)).toHaveLength(0);
  });

  test('нанесение на холсте: в разделе изделия зона и мм только для чтения, «Изменить на холсте» открывает «Нанесения»', async ({ page }) => {
    // Веха 5а: строка нанесения с раскладкой — зону, мм и отступ пишет холст
    test.skip((page.viewportSize()?.width ?? 1280) <= 760, 'На телефоне холст только для просмотра — e2e/order-design.spec.ts');
    const calls: MockCall[] = [];
    const id = '6f1c2d3e-0000-4000-8000-0000000000e5';
    const itemId = '6f1c2d3e-0000-4000-8000-0000000000e6';
    const print = {
      id: '6f1c2d3e-0000-4000-8000-0000000000e7', sort_order: 0, method: 'dtf', zone: 'Грудь (перед)', sizes: [],
      width_mm: 200, height_mm: 100, colors: 1, textile: 'white', fill: 1,
      artwork_path: `orders/${id}/logo/00000000-0000-4000-8000-000000000001-logo.png`,
      offset_mm: 111, offset_from: 'neck_seam', offset_dir: 'down',
      layout: {
        v: 1, flat_id: 'tshirt-freefit', flat_version: 1, view: 'front', area_id: 'chest',
        x_mm: 377.6, y_mm: 230, rotation_deg: 0, flip_h: false, flip_v: false,
        asset: { type: 'png', source_file: 'logo.png', intrinsic_w_mm: 50.8, intrinsic_h_mm: 25.4, size_estimated: false, has_preview: false },
      },
    };
    const item = {
      ...DRAFT_ITEM, id: itemId, sku_code: 'T-004', product_type: 'Футболка', flat_id: 'tshirt-freefit',
      size_grid: { sizes: ['M'], rows: [{ color: 'Белый (01-01)', sizes: { M: 30 } }] },
      order_item_prints: [print],
    };
    await installSupabaseMock(page, {
      calls,
      salesOrders: [salesRow(id, 'draft', [item])],
      catalogs: { app_config: { garmentFlats: seedFlatsCatalog(['tshirt-freefit']) } },
      storageObjects: seedFlatObjects(['tshirt-freefit']),
    });
    await page.goto(`/sales/${id}?tab=item&item=${itemId}&studio=1`);
    await openSection(page, 'Нанесения');
    // Нажатие на строку ведёт в редактор, поля раскрывает стрелка
    await page.locator('#item-sec-prints').getByRole('button', { name: 'Параметры нанесения: Грудь (перед)' }).click();
    await expect(page.getByText(/^Зона,\sразмер\sи\sотступ\sзаданы\sна\sхолсте:\s+отступ/)).toBeVisible();
    const row = page.getByText(/^Зона,\sразмер\sи\sотступ\sзаданы\sна\sхолсте/).locator('..');
    await expect(row.getByLabel('Зона', { exact: true })).toHaveAttribute('readonly', '');
    await expect(row.getByLabel('Ширина, мм', { exact: true })).toHaveAttribute('readonly', '');
    await expect(row.getByLabel('Ширина, мм', { exact: true })).toHaveValue('200');

    await page.getByRole('button', { name: 'Изменить на холсте' }).click();
    await expect(page).toHaveURL(/tab=design/);
    await expect(page.getByRole('application', { name: /^Холст/ })).toHaveAttribute('data-ready', 'true');
    await expect(page.getByRole('list', { name: 'Нанесения на виде' }).getByRole('listitem')).toHaveCount(1);
    await closePanel(page, 'Нанесения');
    await page.waitForTimeout(1500);
    expect(saves(calls)).toHaveLength(0);
  });

  test('рабочее место: нет нарушений axe уровня serious/critical', async ({ page }) => {
    // Экран и три адреса панелей, четыре прогона axe — под нагрузкой CI 30 с не хватало (финальное ревью 6+7)
    test.slow();
    const id = '6f1c2d3e-0000-4000-8000-0000000000dd';
    const item = { ...DRAFT_ITEM, size_grid: { sizes: ['M', 'L'], rows: [DRAFT_ITEM.size_grid.rows[0]] } };
    await installSupabaseMock(page, { salesOrders: [salesRow(id, 'draft', [item])] });

    for (const tab of ['item', 'design', 'client', 'summary']) {
      await page.goto(`/sales/${id}?tab=${tab}&studio=1`);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('ООО Тест PH-9100');
      if (tab === 'item') await expect(page.getByRole('region', { name: /^Превью: / })).toBeVisible();
      if (tab === 'design') await expect(panel(page, 'Нанесения').getByRole('region', { name: 'Дизайн изделия' })).toBeVisible();
      if (tab === 'client') await expect(panel(page, 'Заказ и клиент').getByLabel('Компания или имя')).toBeVisible();
      if (tab === 'summary') await expect(orderTotal(page).getByRole('list', { name: 'Чек-лист отправки' })).toBeVisible();
      await still(page);

      const { violations } = await new AxeBuilder({ page })
        .include('main')
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze();
      const serious = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      const report = serious.map((v) => {
        const nodes = v.nodes.slice(0, 3).map((n) => {
          const why = (n.failureSummary ?? '').replace(/\s+/g, ' ').trim();
          return `      ${n.target.join(' ')}\n        ${why}`;
        }).join('\n');
        return `${v.id} (${v.impact}): ${v.help}\n${nodes}`;
      });
      expect(report, `вкладка ${tab} — нарушения:\n${report.join('\n')}`).toEqual([]);
    }
  });
});

/**
 * Панели «Изделия» на телефоне (веха 8, задача 6): тач-цели — токеном
 * `--control-h-md` на `pointer: coarse` (44 px), а не `:global`-заплатками
 * рабочего места; палитра без вложенной прокрутки — она «ловила» палец.
 * `hasTouch` обязателен: без него `pointer: coarse` не срабатывает.
 */
test.describe('панели изделия на 375 px с тачем', () => {
  test.use({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });

  test('тач-цели не меньше 44 px, палитра без своей прокрутки, страница без горизонтальной', async ({ page }) => {
    const id = '6f1c2d3e-0000-4000-8000-0000000000ee';
    const items = [{ ...hoodieItem('6f1c2d3e-0000-4000-8000-0000000000e1', 'Чёрный (40-01)'), sort_order: 0 }];
    await installSupabaseMock(page, { catalogs: orderCatalogs(), salesOrders: [salesRow(id, 'draft', items)] });
    await page.goto(`/sales/${id}?tab=item&studio=1`);

    const main = page.locator('main');
    for (const title of ['Модель', 'Ткань и цвет', 'Размеры и тираж', 'Обработки']) await openSection(page, title);
    const palette = main.getByRole('group', { name: /^Палитра/ });
    await expect(palette).toBeVisible();

    // Палитра: высота по содержимому, прокрутки внутри нет
    const scroll = await palette.evaluate((el) => ({
      overflowY: getComputedStyle(el).overflowY,
      maxHeight: getComputedStyle(el).maxHeight,
      clipped: el.scrollHeight > el.clientHeight + 1,
    }));
    expect(scroll).toEqual({ overflowY: 'visible', maxHeight: 'none', clipped: false });

    // Тач-цели панелей: образцы, «−»/«+», поле размера, поиск, обработки; модель выбрана —
    // каталог свёрнут в строку с «Сменить модель», у ткани — ступени плотности (08.12)
    const targets = [
      palette.getByRole('button').first(),
      main.getByRole('button', { name: /^Увеличить/ }).first(),
      main.getByRole('button', { name: /^Уменьшить/ }).first(),
      main.getByRole('spinbutton').first(),
      main.getByLabel('Поиск цвета'),
      main.getByRole('button', { name: 'Сменить модель' }),
      main.getByRole('group', { name: 'Плотность ткани' }).getByRole('button').first(),
      main.locator('#item-sec-extras').getByRole('checkbox').first(),
    ];
    for (const t of targets) {
      const what = await t.evaluate((el) => el.outerHTML.slice(0, 80));
      const box = await t.boundingBox();
      expect(box, what).not.toBeNull();
      expect(box!.height, what).toBeGreaterThanOrEqual(44);
    }

    // Без горизонтальной прокрутки страницы
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
