import { test, expect, type Page } from '@playwright/test';
import { installSupabaseMock, type MockCall, type MockExtras } from './support/mockSupabase';
import { axeSerious } from './support/orderCatalogFx';
import { smallTargets, storageUploads } from './support/orderFlowFx';
import { openSection } from './support/orderFlowUi';
import { FLATS_ITEM, FLATS_ORDER, darkTheme, designExtras } from './support/visualStudioFx';

/**
 * Окна заказа (26.12): «Новый заказ», просмотр КП и ТЗ, «Дополнительно» у клиента.
 * Одни и те же шаги на компьютере и на телефоне (проекты `desktop` и `mobile`), в светлой
 * и темной теме: окно целиком на экране, тач-цели, axe. Скачивание КП — `order-design-studio`.
 */

const HOODIE = '6f1c2d3e-0000-4000-8000-0000000005f1';
const LONG_NAME = 'Худи оверсайз с капюшоном и карманом кенгуру';

/** Заказ из двух изделий: футболка с нанесением и худи с длинным названием */
function twoItems(over: object = {}, calls: MockCall[] = []): MockExtras {
  const base = designExtras();
  const [order] = base.salesOrders as { order_items: object[] }[];
  const [tee] = order.order_items;
  const hoodie = { ...tee, id: HOODIE, sku_code: 'H-001', product_type: LONG_NAME, flat_id: null, sort_order: 1, order_item_prints: [] };
  return { ...base, calls, salesOrders: [{ ...order, order_items: [tee, hoodie], ...over }] } as MockExtras;
}

const openOrder = (page: Page, item = FLATS_ITEM) => page.goto(`/sales/${FLATS_ORDER}?item=${item}&studio=1`);

/** Листы дорисованы, окно доехало */
async function drawn(page: Page) {
  await expect(page.getByRole('dialog').locator('canvas').first()).toBeVisible({ timeout: 20_000 });
}

/** Окно помещается на экран, под пальцем все от 44 px, axe чист */
async function checkDialog(page: Page) {
  await page.evaluate(() => Promise.all(document.getAnimations()
    .filter((a) => a.effect?.getTiming().iterations !== Infinity)
    .map((a) => a.finished.catch(() => null))));
  const width = page.viewportSize()!.width;
  const box = (await page.getByRole('dialog').boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(width);
  // Низ окна с кнопками не уезжает за экран
  expect(box.y + box.height).toBeLessThanOrEqual(page.viewportSize()!.height);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  expect(await axeSerious(page)).toEqual([]);
  if (width < 760) expect(await smallTargets(page, '[role="dialog"]')).toEqual([]);
}

test.use({ hasTouch: true });

for (const theme of ['light', 'dark'] as const) {
  test.describe(theme === 'dark' ? 'темная тема' : 'светлая тема', () => {
    test.beforeEach(async ({ page }) => { if (theme === 'dark') await darkTheme(page); });

    test('«Новый заказ»: окно с ошибкой у поля', async ({ page }) => {
      await installSupabaseMock(page, twoItems());
      await page.goto('/sales?studio=1');
      await page.getByRole('main').getByRole('button', { name: 'Новый заказ' }).first().click();
      await page.getByRole('button', { name: 'Создать и выбрать изделие' }).click();
      await expect(page.getByText('Укажите клиента', { exact: true })).toBeVisible();
      await checkDialog(page);
    });

    test('клиент: «Дополнительно» раскрывается', async ({ page }) => {
      await installSupabaseMock(page, twoItems());
      await page.goto(`/sales/${FLATS_ORDER}?tab=client&studio=1`);
      await expect(page.getByLabel('Компания или имя')).toBeVisible();
      await expect(page.getByLabel('Название заказа')).toBeHidden();
      await expect(page.getByText(/^Ориентировочный срок по\sтехнике нанесения/)).toBeVisible();
      await openSection(page, 'Дополнительно');
      await expect(page.getByLabel('Название заказа')).toBeVisible();
      await checkDialog(page);
    });

    test('КП: все изделия на листах до скачивания', async ({ page }) => {
      await installSupabaseMock(page, twoItems());
      await openOrder(page);
      await page.getByRole('button', { name: 'Скачать КП', exact: true }).click();
      await drawn(page);
      await expect(page.getByText(/^Страница 1 из \d+\. .*Худи оверсайз/)).toBeAttached();
      await checkDialog(page);
    });

    test('ТЗ: открыто выбранное изделие, соседнее — одной кнопкой', async ({ page }) => {
      const calls: MockCall[] = [];
      await installSupabaseMock(page, twoItems({}, calls));
      await openOrder(page, HOODIE);
      await page.getByRole('button', { name: 'Открыть ТЗ', exact: true }).click();
      await expect(page.getByRole('dialog', { name: `ТЗ: ${LONG_NAME}` })).toBeVisible();
      await drawn(page);
      await checkDialog(page);
      const docs = page.getByRole('group', { name: 'ТЗ изделий заказа' });
      // Изделия — одной строкой, длинный список листается вбок и не съедает место у листа
      const rows = await docs.getByRole('button').evaluateAll((els) => new Set(els.map((el) => el.offsetTop)).size);
      expect(rows).toBe(1);
      await expect(page.getByRole('button', { name: 'Скачать PDF' })).toBeInViewport({ ratio: 1 });
      await docs.getByRole('button', { name: /^1\. Футболка/ }).click();
      await expect(page.getByRole('dialog', { name: 'ТЗ: Футболка' })).toBeVisible();
      await drawn(page);
      const download = page.waitForEvent('download');
      await page.getByRole('button', { name: 'Скачать PDF' }).click();
      expect((await download).suggestedFilename()).toBe('PH-9100-TZ-1-preview.pdf');
      expect(storageUploads(calls, 'order-artworks')).toEqual([]);
    });
  });
}

test('отправленный заказ без записанного ТЗ: сказано об этом, новая сборка не подменяет его', async ({ page }) => {
  await installSupabaseMock(page, twoItems({ status: 'ready_to_launch', sent_at: '2026-10-18T09:00:00Z' }));
  await openOrder(page);
  await page.getByRole('button', { name: 'Открыть ТЗ', exact: true }).click();
  await expect(page.getByText(/^PDF этого ТЗ не\sзаписан$/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Скачать PDF' })).toHaveAttribute('aria-disabled', 'true');
});

test('«Крупнее» на телефоне увеличивает лист', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 1280) > 760, 'На компьютере лист и так во всю ширину окна');
  await installSupabaseMock(page, twoItems());
  await openOrder(page);
  await page.getByRole('button', { name: 'Скачать КП', exact: true }).click();
  await drawn(page);
  // Сам лист: рисунок на нем при увеличении заменяется новым
  const sheet = page.getByRole('dialog').locator('ol > li').first();
  const before = (await sheet.boundingBox())!.width;
  await page.getByRole('button', { name: 'Крупнее' }).click();
  await expect.poll(async () => (await sheet.boundingBox())!.width).toBeGreaterThan(before * 2);
});
