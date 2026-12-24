import { expect, test, type Page } from '@playwright/test';
import { openAdmin, panel, settled } from './support/adminFx';
import { axeSerious } from './support/orderCatalogFx';
import { smallTargets } from './support/orderFlowFx';
import { darkTheme } from './support/visualStudioFx';

// «Сотрудники и доступ», «Журнал»: ошибки, отметки продаж, старые заказы. Всё только для просмотра

const at = (daysAgo: number, hours: number, minutes = 0) => {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hours, minutes, 0, 0);
  return d.toISOString();
};
const CHROME = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36';
const CRASH = "Cannot read properties of undefined (reading 'map')";
const fault = (id: string, created_at: string, source: string, message: string, name: string | null) => ({
  id, created_at, source, message, stack: `TypeError: ${message}\n    at Screen-${id}`, url: `/sales?from=${id}`, release: 'abc1234', user_agent: CHROME, profile: name ? { name } : null,
});
const errors = () => [
  fault('1', at(1, 12), 'render', CRASH, 'Менеджер Олег'),
  fault('2', at(1, 11), 'erp-supabase', 'Не удалось загрузить цеха', null),
  ...[10, 9, 8, 7, 6].map((h, i) => fault(String(i + 3), at(2, h), 'render', CRASH, i ? 'Менеджер Олег' : 'Ирина Запуск')),
];
const marks = () => [
  { id: 3, profile_id: 'p-man', kind: 'sales', on_value: true, actor: 'p-admin', source: 'rpc', at: at(1, 12) },
  { id: 2, profile_id: 'p-ms', kind: 'ms', on_value: false, actor: null, source: 'service', at: at(1, 11) },
  { id: 1, profile_id: 'gone', kind: 'sales', on_value: true, actor: 'p-admin', source: 'rpc', at: at(9, 11) },
];
const order = (n: number, name: string | null, status: string, qty: number, sum: number) => ({
  id: `o-${String(n).padStart(4, '0')}`, order_number: `PH-${String(n).padStart(4, '0')}`, name, status, item_type: 'tee', total_qty: qty, total_sum: sum,
  created_at: new Date(Date.UTC(2026, 0, 1, 12, n)).toISOString(),
});

const open = (page: Page, tab: string, opts: Parameters<typeof openAdmin>[1] = {}) => openAdmin(page, {
  path: `/admin?tab=${tab}`, ...opts, tables: { erp_client_errors: errors(), sales_staff_events: marks(), ...opts.tables },
});
/** Старые заказы; сервер отдаёт страницами и считает только третью версию */
async function openOrders(page: Page, rows: ReturnType<typeof order>[], fail = { on: false }) {
  await open(page, 'errors');
  await page.route(/\/rest\/v1\/orders\?/, (route) => {
    const q = new URL(route.request().url()).searchParams;
    if (fail.on) return route.fulfill({ status: 500, json: { message: 'сбой', code: 'X' } });
    const from = Number(q.get('offset') ?? 0);
    const newest = [...rows].reverse();
    return route.fulfill({ json: q.get('schema_version') === 'eq.3' ? newest.slice(from, from + Number(q.get('limit') ?? 1000)) : [] });
  });
  await page.getByRole('button', { name: 'Старые заказы' }).click();
}
const faultRow = (page: Page, text: string) => page.getByRole('tabpanel').getByRole('listitem').filter({ hasText: text });
const orderRows = (page: Page) => page.getByRole('table', { name: 'Старые заказы' }).getByRole('row').filter({ hasText: 'PH-' });

test('ошибки: одинаковые — одной строкой, вид, случаи, текст для разработчика', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await open(page, 'errors');
  const crash = faultRow(page, 'Cannot read');
  await expect(crash).toHaveCount(1);
  await expect(crash).toContainText('6 раз');
  await expect(crash).toContainText('у 2 человек');
  await expect(faultRow(page, 'загрузить цеха')).toContainText('без профиля');

  await page.getByRole('group', { name: 'Вид ошибки' }).getByRole('button', { name: /^Отказ базы/ }).click();
  await expect(crash).toHaveCount(0);
  await page.getByRole('group', { name: 'Вид ошибки' }).getByRole('button', { name: /^Все/ }).click();

  await crash.getByRole('button').click();
  const card = panel(page, 'Экран упал');
  await expect(card.getByText('/sales?from=1')).toBeVisible();
  await expect(card.getByText('Chrome, macOS')).toBeVisible();
  await expect(card.getByText('Менеджер Олег')).toHaveCount(4);
  await card.getByRole('button', { name: 'Показать все: 6' }).click();
  await expect(card.getByText('Менеджер Олег')).toHaveCount(5);
  await card.getByRole('button', { name: /Ирина Запуск/ }).click();
  await expect(card.getByText('/sales?from=3')).toBeVisible();
  await card.getByRole('button', { name: 'Скопировать для разработчика' }).click();
  await expect(page.getByText('Скопировано')).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  for (const part of [`Экран упал: ${CRASH}`, 'У кого: Ирина Запуск', 'Экран: /sales?from=3', 'Сборка: abc1234', CHROME, 'at Screen-3']) expect(copied).toContain(part);
  await page.keyboard.press('Escape');
  await expect(card).toHaveCount(0);
  await expect(crash.getByRole('button')).toBeFocused();
});

test('отметки продаж: по дням, кто кому, имя открывает карточку', async ({ page }) => {
  await open(page, 'access');
  await expect(page.getByRole('button', { name: 'Отметки продаж' })).toHaveAttribute('aria-pressed', 'true');
  const day = page.getByRole('region', { name: 'Вчера' });
  await expect(day.getByRole('listitem')).toHaveCount(2);
  await expect(day.getByRole('listitem').first()).toContainText(/Менеджер Олег.*Включили.*Ведёт заказы.*Админ Анна/);
  await expect(day.getByRole('listitem').last()).toContainText(/Ирина Запуск.*Сняли.*Запускает в\sпроизводство.*Служебно/);
  await expect(page.getByText('Профиль не найден')).toBeVisible();
  await day.getByRole('button', { name: 'Менеджер Олег' }).click();
  await expect(panel(page, 'Менеджер Олег')).toBeVisible();
});

test('старые заказы: все страницы, поиск, статус, сумма найденного', async ({ page }) => {
  const many = Array.from({ length: 1005 }, (_, i) => order(i + 1, i === 0 ? 'Первый клиент' : null, i % 2 ? 'done' : 'draft', 10, 1000));
  await openOrders(page, many);
  await expect(page.getByRole('heading', { name: '1005 заказов' })).toBeVisible();
  await expect(page.getByText('1 005 000 ₽')).toBeVisible();
  await page.getByLabel('Найти заказ').fill('первый');
  await expect(orderRows(page)).toHaveCount(1);
  await expect(orderRows(page)).toContainText('PH-0001');
  await expect(page.getByRole('heading', { name: 'Показано 1 из 1005' })).toBeVisible();
  await page.getByRole('group', { name: 'Статус заказа' }).getByRole('button', { name: /^Готов/ }).click();
  await expect(page.getByText('Ничего не нашли')).toBeVisible();
  await page.getByRole('button', { name: 'Показать все' }).click();
  await expect(page.getByRole('heading', { name: '1005 заказов' })).toBeVisible();
});

test('старые заказы: сортировка заголовком на компьютере и списком на телефоне', async ({ page }) => {
  await openOrders(page, [order(1, 'Белка', 'done', 30, 500), order(2, 'Аист', 'draft', 10, 900), order(3, null, 'review', 20, 700)]);
  const numbers = () => orderRows(page).getByRole('rowheader').allTextContents();
  await expect.poll(numbers).toEqual(['PH-0003', 'PH-0002', 'PH-0001']);
  if ((page.viewportSize()?.width ?? 0) > 760) {
    const sum = page.getByRole('columnheader', { name: 'Сумма' });
    await sum.getByRole('button').click();
    await expect(sum).toHaveAttribute('aria-sort', 'ascending');
    await expect.poll(numbers).toEqual(['PH-0001', 'PH-0003', 'PH-0002']);
    await sum.getByRole('button').click();
    await expect.poll(numbers).toEqual(['PH-0002', 'PH-0003', 'PH-0001']);
    await sum.getByRole('button').click();
    await expect.poll(numbers).toEqual(['PH-0003', 'PH-0002', 'PH-0001']);
  } else {
    await page.getByLabel('Порядок').selectOption({ label: 'Количество: больше' });
    await expect.poll(numbers).toEqual(['PH-0001', 'PH-0003', 'PH-0002']);
  }
});

test('сбой — отказ с повтором, а не пусто; «Обновить» при сбое не стирает список', async ({ page }) => {
  const fail = ['GET erp_client_errors', 'GET sales_staff_events'];
  await open(page, 'errors', { fail });
  // Об отказе говорят и блок на месте списка, и всплывающее сообщение: проверяем блок, повтор — в нём
  await expect(page.getByRole('tabpanel').getByRole('alert')).toContainText('Не удалось загрузить ошибки');
  await expect(page.getByText('Ошибок нет')).toHaveCount(0);
  await page.getByRole('button', { name: 'Отметки продаж' }).click();
  await expect(page.getByText('Не удалось загрузить отметки')).toBeVisible();
  await settled(page);
  fail.length = 0;
  await page.getByRole('button', { name: 'Повторить' }).click();
  await expect(page.getByRole('region', { name: 'Вчера' })).toBeVisible();
  fail.push('GET sales_staff_events');
  await page.getByRole('button', { name: 'Обновить' }).click();
  await expect(page.getByText('Не удалось загрузить журнал отметок')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Вчера' })).toBeVisible();
});

test('старые заказы: сбой', async ({ page }) => {
  const fail = { on: true };
  await openOrders(page, [order(1, 'Белка', 'done', 30, 500)], fail);
  await expect(page.getByRole('tabpanel').getByRole('alert')).toContainText('Не удалось загрузить старые заказы');
  await settled(page);
  fail.on = false;
  await page.getByRole('button', { name: 'Повторить' }).click();
  await expect(orderRows(page)).toHaveCount(1);
});

test('пусто — сказано прямо', async ({ page }) => {
  await open(page, 'errors', { tables: { erp_client_errors: [], sales_staff_events: [] } });
  await expect(page.getByText('Ошибок нет')).toBeVisible();
  await page.getByRole('button', { name: 'Отметки продаж' }).click();
  await expect(page.getByText('Отметки ещё не меняли')).toBeVisible();
  await page.getByRole('button', { name: 'Старые заказы' }).click();
  await expect(page.getByText('Старых заказов нет')).toBeVisible();
});

test.describe('доступность', () => {
  test.use({ hasTouch: true });
  test.beforeEach(() => test.skip(test.info().project.name !== 'desktop', 'Ширины задаются в тесте — один проект'));

  for (const theme of ['light', 'dark'] as const) {
    test(`axe, ширина страницы и цели ≥ 44 px, тема ${theme}`, async ({ page }) => {
      test.slow();
      if (theme === 'dark') await darkTheme(page);
      await openOrders(page, [order(1, 'Клиент с длинным названием компании', 'production', 1200, 1_250_000), order(2, null, 'approved', 10, 900)]);
      const check = async (what: string) => {
        for (const width of [375, 768, 1280]) {
          await page.setViewportSize({ width, height: 900 });
          expect(await axeSerious(page), `${what}, ${width} px`).toEqual([]);
          expect(await smallTargets(page), `${what}, ${width} px`).toEqual([]);
          expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${what}, ${width} px`).toBeLessThanOrEqual(0);
        }
      };
      await expect(orderRows(page)).toHaveCount(2);
      await check('Старые заказы');
      await page.getByRole('button', { name: 'Отметки продаж' }).click();
      await expect(page.getByRole('region', { name: 'Вчера' })).toBeVisible();
      await check('Отметки продаж');
      await page.getByRole('button', { name: 'Ошибки', exact: true }).click();
      await expect(faultRow(page, 'Cannot read')).toBeVisible();
      await check('Ошибки');
      await faultRow(page, 'Cannot read').getByRole('button').click();
      const card = panel(page, 'Экран упал');
      await expect(card).toBeVisible();
      await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => null))));
      for (const width of [375, 1280]) {
        await page.setViewportSize({ width, height: 900 });
        expect(await axeSerious(page, '[role="dialog"]'), `панель, ${width} px`).toEqual([]);
        expect(await card.evaluate((el) => el.scrollWidth - el.clientWidth), `панель, ${width} px`).toBeLessThanOrEqual(0);
      }
    });
  }
});
