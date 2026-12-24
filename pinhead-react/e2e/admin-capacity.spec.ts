import { expect, test, type Page } from '@playwright/test';
import { openAdmin, settled } from './support/adminFx';
import { axeSerious } from './support/orderCatalogFx';
import { smallTargets } from './support/orderFlowFx';
import { darkTheme } from './support/visualStudioFx';

// «Производство», «Мощность» (`/admin?tab=capacity`)

const order = { id: 'o-1', title: 'Заказ один', status: 'active', due_date: '2026-12-15', items: [{ id: 'i-1', qty: 4000, stages: [] }], materials: [], attachments: [] };
const tables = () => ({
  erp_settings: [{ key: 'production_capacity', value: { monthly_units: 10000, work_days_per_week: 5 } }],
  erp_orders: [order],
});

async function open(page: Page, fail: string[] = []) {
  await page.clock.setFixedTime('2026-12-24T09:00:00Z');
  return openAdmin(page, { path: '/admin?tab=capacity', tables: tables(), fail });
}
const main = (page: Page) => page.getByRole('tabpanel');
const units = (page: Page) => page.getByLabel('Изделий в месяц');
const save = (page: Page) => main(page).getByRole('button', { name: 'Сохранить' });

test('загрузка считается по введённому, сохранение пишет настройку', async ({ page }) => {
  const writes = await open(page);
  await expect(main(page).getByRole('heading', { name: 'Загрузка, декабрь 2026' })).toBeVisible();
  await expect(main(page)).toContainText(/40\s%\s*Набрано 4\s000 из\s10\s000, свободно 6\s000/);
  await expect(main(page)).toContainText(/23\sрабочих дня, примерно 435\sизделий/);
  await expect(save(page)).toHaveAttribute('aria-disabled', 'true');

  await units(page).fill('3000');
  await page.getByLabel(/Рабочих дней/).selectOption('6');
  await expect(main(page)).toContainText(/133\s%/);
  await expect(main(page)).toContainText(/Сверх мощности 1\s000/);
  await expect(main(page)).toContainText(/27\sрабочих дней/);
  expect(writes).toEqual([]);

  await save(page).click();
  await expect(page.getByText('Мощность производства сохранена')).toBeVisible();
  await expect(save(page)).toHaveAttribute('aria-disabled', 'true');
  await expect.poll(() => writes.map((w) => [w.table, w.body.value])).toEqual([['erp_settings', { monthly_units: 3000, work_days_per_week: 6 }]]);
});

test('пустое поле снимает мощность, ноль — ошибка у поля без запроса', async ({ page }) => {
  const writes = await open(page);
  await units(page).fill('0');
  await save(page).click();
  await expect(units(page)).toHaveAttribute('aria-invalid', 'true');
  await expect(units(page)).toBeFocused();
  await expect(main(page)).toContainText('Укажите число больше нуля или оставьте поле пустым');
  expect(writes).toEqual([]);

  await units(page).fill('');
  await expect(main(page)).toContainText('здесь появится загрузка');
  await units(page).press('Enter');
  await expect.poll(() => writes.map((w) => w.body.value)).toEqual([{ monthly_units: null, work_days_per_week: 5 }]);
});

test('сбой записи оставляет введённое', async ({ page }) => {
  await open(page, ['POST erp_settings']);
  await units(page).fill('12000');
  await save(page).click();
  await expect(page.getByText(/Мощность не\s+сохранена/)).toBeVisible();
  await expect(units(page)).toHaveValue('12000');
  await expect(save(page)).not.toHaveAttribute('aria-disabled', 'true');
});

for (const table of ['erp_settings', 'erp_orders']) {
  test(`сбой чтения ${table}: ошибка вместо запасных значений, повтор читает`, async ({ page }) => {
    const fail = [`GET ${table}`];
    await open(page, fail);
    await expect(main(page).getByRole('alert')).toContainText('Мощность не загрузилась');
    await expect(units(page)).toHaveCount(0);
    await settled(page);
    fail.length = 0;
    await main(page).getByRole('button', { name: 'Повторить' }).click();
    await expect(units(page)).toHaveValue('10000');
  });
}

test.describe('доступность', () => {
  test.use({ hasTouch: true });
  test.beforeEach(() => test.skip(test.info().project.name !== 'desktop', 'Ширины задаются в тесте — один проект'));

  for (const theme of ['light', 'dark'] as const) {
    test(`axe, ширина страницы и цели ≥ 44 px, тема ${theme}`, async ({ page }) => {
      if (theme === 'dark') await darkTheme(page);
      await open(page);
      await expect(units(page)).toBeVisible();
      for (const width of [375, 1280]) {
        await page.setViewportSize({ width, height: 900 });
        expect(await axeSerious(page), `${width} px`).toEqual([]);
        expect(await smallTargets(page), `${width} px`).toEqual([]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${width} px`).toBeLessThanOrEqual(0);
      }
    });
  }
});
