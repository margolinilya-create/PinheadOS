import { expect, test, type Page } from '@playwright/test';
import { openAdmin } from './support/adminFx';
import { axeSerious } from './support/orderCatalogFx';
import { smallTargets } from './support/orderFlowFx';
import { darkTheme } from './support/visualStudioFx';

// «Производство» → «Подряд без маршрута» (`/admin?tab=legacy`): только пока есть записи без этапа

const op = (id: string, patch: Record<string, unknown>) => ({
  id, order_id: `order-${id}`, stage_id: null, operation: 'Вышивка', contractor: 'Подрядчик А', status: 'planned', phase: 'at_contractor',
  order: { title: `Пример заказа ${id}`, bitrix_id: `10${id}` }, ...patch,
});
const ROWS = [
  op('1', {}),
  op('2', { order_id: null, operation: 'Стирка', contractor: null, phase: 'returned', order: null }),
  op('3', { stage_id: 'stage-1', operation: 'С маршрутом' }),
];

const open = (page: Page, subcontracting: unknown[] = ROWS) => openAdmin(page, { path: '/admin?tab=legacy', mock: { subcontracting } });

test('прямая ссылка: записи без этапа и переход в прежнее «Производство» только при заказе', async ({ page }) => {
  await open(page);
  const list = page.getByRole('tabpanel').getByRole('listitem');
  await expect(list).toHaveCount(2);
  await expect(list.nth(0)).toContainText('№ 101 Пример заказа 1');
  await expect(list.nth(0)).toContainText('Вышивка, Подрядчик А');
  await expect(list.nth(0)).toContainText('У подрядчика');
  await expect(list.nth(1)).toContainText('Стирка');
  await expect(list.nth(1).getByRole('link')).toHaveCount(0);
  await expect(list.getByRole('link')).toHaveAttribute('href', '/orders/order-1?studio=0');
});

test('без таких записей вкладки нет', async ({ page }) => {
  await open(page, [ROWS[2]]);
  await expect(page.getByRole('tab', { name: 'Люди' })).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('tab', { name: 'Производство' }).click();
  await expect(page.getByRole('button', { name: 'Участки' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Подряд без маршрута' })).toHaveCount(0);
});

test.describe('доступность', () => {
  test.use({ hasTouch: true });
  test.beforeEach(() => test.skip(test.info().project.name !== 'desktop', 'Ширины задаются в тесте — один проект'));

  for (const theme of ['light', 'dark'] as const) {
    test(`axe, ширина страницы и цели ≥ 44 px, тема ${theme}`, async ({ page }) => {
      test.slow();
      if (theme === 'dark') await darkTheme(page);
      await open(page);
      await expect(page.getByRole('tabpanel').getByRole('listitem')).toHaveCount(2);
      for (const width of [375, 1280]) {
        await page.setViewportSize({ width, height: 900 });
        expect(await axeSerious(page), `${width} px`).toEqual([]);
        expect(await smallTargets(page), `${width} px`).toEqual([]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${width} px`).toBeLessThanOrEqual(0);
      }
    });
  }
});
