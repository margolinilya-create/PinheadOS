import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { openAdmin, type Row } from './support/adminFx';
import { axeSerious } from './support/orderCatalogFx';
import { smallTargets } from './support/orderFlowFx';
import { darkTheme } from './support/visualStudioFx';

// «Аналитика» на `/admin?tab=analytics`: фильтры, отсечение строк на экране, CSV и отказ без старых чисел

const DICT = ['Футболка', 'Худи'].map((name, i) => ({ id: `t${i}`, kind: 'product_type', name, active: true, sort_order: i }));

const OVERVIEW = {
  from: '2026-11-25', to: '2026-12-24', prev_from: '2026-10-26', prev_to: '2026-11-24',
  released: 120, released_prev: 100, defect: 4, rework: 2, extra: 5, assembly_avg: 415.5, assembly_covered_qty: 90,
  fabric_kg: 0, fabric_rolls: 3, fabric_m: 112.5, fabric_cut_good: 125, fabric_per_item: 0.9, fabric_calc: true, fabric_incomplete: true,
};
const sku = (product_type: string, released: number) => ({ sku_card_id: null, product_type, released, defect: 1, rework: 0, extra: 0, defect_pct: 1.2, assembly_avg: 415.5, orders: 2 });
const dept = (department_id: string, done_qty: number) => ({ department_id, done_qty, defect: 4, rework: 2, defect_pct: 3.2 });
const SNAPSHOT: Record<string, unknown> = {
  overview: OVERVIEW,
  series: [['2026-12-01', 34], ['2026-12-08', 56], ['2026-12-22', 120]].map(([bucket, released]) => ({
    bucket, released, defect: 4, rework: 2, extra: 5, fabric: 112.5, fabric_calc: true, fabric_incomplete: false,
  })),
  by_sku: [sku('Футболка', 80), sku('Худи', 40)],
  by_dept: [dept('dep-cutting', 125), dept('dep-sewing', 120)],
  fabric_by_sku: [{ product_type: 'Футболка', material: 'Кулирка', width_cm: 180, fabric_m: 112.5, cut_good: 125, per_item: 0.9, calc: true, incomplete: true, orders: 2 }],
};

interface Server { fail: boolean; empty: boolean; delay: (args: Row) => number; released: (args: Row) => number }

/** Открывает вкладку с подменённой сводкой; `server` можно менять по ходу теста */
async function open(page: Page, patch: Partial<Server> = {}) {
  const server: Server = { fail: false, empty: false, delay: () => 0, released: () => 120, ...patch };
  const calls: { fn: string; args: Row }[] = [];
  await openAdmin(page, { mock: { dictionaries: DICT } as never });
  await page.route('**/rest/v1/rpc/erp_analytics_*', async (route) => {
    const fn = new URL(route.request().url()).pathname.split('erp_analytics_')[1];
    const args = route.request().postDataJSON() as Row;
    calls.push({ fn, args });
    const answer = fn !== 'overview' ? (server.empty ? [] : SNAPSHOT[fn])
      : { ...OVERVIEW, released: server.empty ? 0 : server.released(args), ...(server.empty && { fabric_m: 0 }) };
    const failed = server.fail;
    await new Promise((done) => setTimeout(done, server.delay(args)));
    await route.fulfill(failed ? { status: 500, json: { message: 'сбой', code: 'X' } } : { json: answer });
  });
  await page.evaluate(() => {
    history.pushState({}, '', '/admin?tab=analytics');
    dispatchEvent(new PopStateEvent('popstate'));
  });
  return { server, calls };
}

const tiles = (page: Page) => page.getByRole('list', { name: 'Показатели' });
const csv = (page: Page) => page.getByRole('button', { name: 'Скачать CSV' });
const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-24T12:00:00+03:00'));
});

test('период, плитки, отметки и пояснения', async ({ page }) => {
  const { calls } = await open(page);
  await expect(tiles(page)).toContainText('+20 к прошлому периоду, было 100');
  await expect(tiles(page)).toContainText('Посчитано по 90 шт из 120');
  await expect(tiles(page)).toContainText('Рулонов в работе: 3');
  await expect(tiles(page)).toContainText('расчёт');
  await expect(tiles(page)).toContainText('неполные данные');
  await expect(page.getByText('С 25 ноября по 24 декабря. Сравниваем с 30 днями до этого.')).toBeVisible();
  await expect(page.getByLabel('С даты')).toHaveCount(0);
  expect(calls.find((c) => c.fn === 'overview')?.args).toEqual({ p_from: '2026-11-25', p_to: '2026-12-24', p_product: null, p_dept: null });
  await press(page, 'Как это считается');
  await expect(page.getByText('От сделанного: годные плюс брак.')).toBeVisible();

  await press(page, 'Этот месяц');
  await expect(page.getByText('С 1 декабря по 24 декабря. Сравниваем с 24 днями до этого.')).toBeVisible();
  await press(page, '7 дней');
  await expect(page.getByText('С 18 декабря по 24 декабря. Сравниваем с 7 днями до этого.')).toBeVisible();
});

test('свой период: начало позже конца — ошибка у поля, запрос не уходит', async ({ page }) => {
  const { calls } = await open(page);
  await expect(tiles(page)).toBeVisible();
  await press(page, 'Свой');
  await expect(page.getByLabel('С даты')).toHaveValue('2026-11-25');
  const before = calls.length;
  await page.getByLabel('С даты').fill('2026-12-30');
  await expect(page.getByLabel('По дату')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByLabel('По дату')).toHaveAccessibleDescription('Начало позже конца');
  await expect(tiles(page)).toHaveCount(0);
  await expect(csv(page)).toHaveAttribute('aria-disabled', 'true');
  expect(calls.length).toBe(before);
});

test('фильтры режут строки на экране, виды и шаг, CSV', async ({ page }) => {
  const { calls } = await open(page);
  const table = page.getByRole('table');
  await expect(table.getByRole('row')).toHaveCount(3);
  await press(page, 'По моделям');
  await expect(table.getByRole('row')).toHaveCount(3);
  await page.getByLabel('Изделие').selectOption('Худи');
  await expect(table.getByRole('row')).toHaveCount(2);
  await expect(table.getByRole('rowheader')).toHaveText('Худи');
  await page.getByLabel('Цех').selectOption('dep-sewing');
  await press(page, 'По цехам');
  await expect(table.getByRole('rowheader')).toHaveText('Швейный цех');
  expect(calls.filter((c) => c.fn === 'by_dept').at(-1)?.args).toEqual({ p_from: '2026-11-25', p_to: '2026-12-24', p_product: 'Худи' });

  await press(page, 'Ткань');
  await expect(table).toContainText('неполные данные');
  await press(page, 'По дням');
  await expect(page.getByRole('img', { name: /Больше всего выпустили: 22 декабря, 120/ })).toBeVisible();
  await press(page, 'Недели');
  await expect(table.getByRole('columnheader', { name: 'Неделя с' })).toBeVisible();
  expect(calls.filter((c) => c.fn === 'series').at(-1)?.args.p_bucket).toBe('week');

  const [file] = await Promise.all([page.waitForEvent('download'), csv(page).click()]);
  expect(file.suggestedFilename()).toBe('analytics-2026-11-25_2026-12-24.csv');
  const text = await readFile(await file.path(), 'utf8');
  for (const part of ['Сводка', 'Динамика выпуска', 'Расход полотна по моделям', 'Производство по моделям', 'Брак и переделка по цехам', 'Неделя', 'Швейный цех']) expect(text).toContain(part);
  expect(text).not.toContain('Закройный цех');
});

test('сбой нового периода прячет старые числа, «Повторить» загружает', async ({ page }) => {
  const { server } = await open(page);
  await expect(tiles(page)).toContainText('120');
  server.fail = true;
  await press(page, '7 дней');
  await expect(page.getByRole('alert').filter({ hasText: 'Не удалось загрузить аналитику' })).toBeVisible();
  await expect(tiles(page)).toHaveCount(0);
  await expect(page.getByRole('table')).toHaveCount(0);
  await expect(csv(page)).toHaveAttribute('aria-disabled', 'true');
  server.fail = false;
  await press(page, 'Повторить');
  await expect(tiles(page)).toContainText('120');
});

test('медленный ответ прежнего периода не заменяет числа нового', async ({ page }) => {
  const slow = (args: Row) => args.p_from === '2026-12-18';
  await open(page, { delay: (a) => (slow(a) ? 1500 : 0), released: (a) => (slow(a) ? 7 : String(a.p_from) === '2026-12-01' ? 31 : 120) });
  await expect(tiles(page)).toContainText('120');
  await press(page, '7 дней');
  await expect(page.getByRole('status').filter({ hasText: 'Считаем' })).toBeVisible();
  await press(page, 'Этот месяц');
  await expect(tiles(page)).toContainText('31 шт');
  await page.waitForTimeout(2000);
  await expect(tiles(page)).toContainText('31 шт');
});

test('пустой период говорит, откуда берутся числа', async ({ page }) => {
  await open(page, { empty: true });
  await expect(page.getByText('За этот период данных нет')).toBeVisible();
  await expect(tiles(page)).toHaveCount(0);
  await expect(csv(page)).toHaveAttribute('aria-disabled', 'true');
  await expect(csv(page)).toHaveAccessibleDescription('За этот период нечего скачивать');
});

test.describe('доступность', () => {
  test.use({ hasTouch: true });
  test.beforeEach(() => test.skip(test.info().project.name !== 'desktop', 'Ширины задаются в тесте — один проект'));

  for (const theme of ['light', 'dark'] as const) {
    test(`axe, ширина страницы и цели ≥ 44 px, тема ${theme}`, async ({ page }) => {
      test.slow();
      if (theme === 'dark') await darkTheme(page);
      await open(page);
      await expect(tiles(page)).toBeVisible();
      await press(page, 'Как это считается');
      for (const view of ['По цехам', 'По моделям', 'Ткань', 'По дням']) {
        await press(page, view);
        for (const width of [375, 768, 1280]) {
          await page.setViewportSize({ width, height: 900 });
          expect(await axeSerious(page), `${view}, ${width} px`).toEqual([]);
          expect(await smallTargets(page), `${view}, ${width} px`).toEqual([]);
          expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${view}, ${width} px`).toBeLessThanOrEqual(0);
        }
      }
    });
  }
});
