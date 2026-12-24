import { expect, test, type Page } from '@playwright/test';
import { openAdmin, panel, settled, type Row } from './support/adminFx';
import { axeSerious } from './support/orderCatalogFx';
import { smallTargets } from './support/orderFlowFx';
import { darkTheme } from './support/visualStudioFx';

// «Производство», «Проверки» (`/admin?tab=bypass`)

const order = { id: 'o-1', title: 'Заказ один', status: 'active', due_date: '2026-12-15', items: [], materials: [], attachments: [] };
const bypass = (patch: Row) => ({
  id: 'b-1', kind: 'tz_gate', order_id: 'o-1', reason: 'Файл не открывается', created_by: 'Админ Анна', created_at: '2026-12-20T10:00:00Z',
  restored_at: null, restored_by: null, ...patch,
});

async function open(page: Page, { rows = [] as Row[], fail = [] as string[] } = {}) {
  const writes = await openAdmin(page, { path: '/admin?tab=bypass', tables: { erp_bypasses: rows, erp_orders: [order] }, fail });
  // База сама проставляет время и пустой возврат — мок этого не делает
  await page.route(/\/rest\/v1\/erp_bypasses/, (route) => (route.request().method() === 'POST'
    ? route.fallback({ postData: { ...route.request().postDataJSON(), created_at: '2026-12-24T10:00:00Z', restored_at: null } })
    : route.fallback()));
  return writes;
}
const main = (page: Page) => page.getByRole('tabpanel');
const check = (page: Page, name: string) => main(page).getByRole('region', { name });
const remove = (page: Page, name: string) => main(page).getByRole('button', { name: `Снять проверку: ${name}` });

test('снятие: ошибки у полей, вопрос, запись, затем возврат', async ({ page }) => {
  const writes = await open(page);
  for (const name of ['Материалы приняты', 'ТЗ приложено', 'Заказ готов к отгрузке']) {
    await expect(check(page, name)).toContainText('Работает');
  }
  await remove(page, 'Материалы приняты').click();
  const drawer = panel(page, 'Снять проверку');
  const send = drawer.getByRole('button', { name: 'Снять проверку' });
  const where = drawer.getByLabel('Где');
  const why = drawer.getByLabel('Причина');
  await expect(where).toHaveValue('');
  await send.click();
  await expect(where).toBeFocused();
  await expect(where).toHaveAccessibleDescription('Выберите, где снять');
  await where.selectOption('all');
  await expect(drawer).toContainText('Снимется для всех заказов сразу');
  await send.click();
  await expect(why).toBeFocused();
  await expect(why).toHaveAccessibleDescription('Напишите причину, она останется в журнале');
  await why.fill('Склад не может принять');
  await send.click();
  const ask = page.getByRole('dialog', { name: 'Снять проверку?' });
  await expect(ask).toContainText('Действует для всех заказов сразу.');
  expect(writes).toEqual([]);
  await ask.getByRole('button', { name: 'Снять', exact: true }).click();

  await expect(drawer).toHaveCount(0);
  await expect(check(page, 'Материалы приняты')).toContainText('Снята для всех');
  await expect(remove(page, 'Материалы приняты')).toHaveCount(0);
  const back = main(page).getByRole('button', { name: 'Вернуть проверку: Материалы приняты, Все заказы' });
  await expect(back).toBeFocused();
  await expect.poll(() => writes.map((w) => [w.method, w.body.kind, w.body.order_id, w.body.reason])).toEqual([['POST', 'material_gate', null, 'Склад не может принять']]);

  await back.click();
  await expect(page.getByText('Проверка снова работает')).toBeVisible();
  await expect(check(page, 'Материалы приняты')).toContainText('Работает');
  await expect(remove(page, 'Материалы приняты')).toBeFocused();
  await expect(main(page).getByRole('region', { name: 'Журнал' })).toContainText('Склад не может принять');
});

test('уже снятую там же проверку повторно не отправить', async ({ page }) => {
  const writes = await open(page, { rows: [bypass({}), bypass({ id: 'b-2', order_id: 'o-gone', kind: 'ship_gate' })] });
  await expect(check(page, 'ТЗ приложено')).toContainText('Снята для 1 заказа');
  await expect(check(page, 'Заказ готов к отгрузке')).toContainText('Заказ не в списке');
  await remove(page, 'ТЗ приложено').click();
  const drawer = panel(page, 'Снять проверку');
  await drawer.getByLabel('Где').selectOption('o-1');
  await expect(drawer.getByLabel('Где')).toHaveAccessibleDescription('Здесь эта проверка уже снята');
  await drawer.getByLabel('Причина').fill('ещё раз');
  await drawer.getByRole('button', { name: 'Снять проверку' }).click();
  await expect(drawer.getByLabel('Где')).toBeFocused();
  await expect(page.getByRole('dialog', { name: 'Снять проверку?' })).toHaveCount(0);
  expect(writes).toEqual([]);
});

test('сбой снятия оставляет панель с введённым', async ({ page }) => {
  await open(page, { fail: ['POST erp_bypasses'] });
  await remove(page, 'ТЗ приложено').click();
  const drawer = panel(page, 'Снять проверку');
  await drawer.getByLabel('Где').selectOption('o-1');
  await drawer.getByLabel('Причина').fill('Файл не открывается');
  await drawer.getByRole('button', { name: 'Снять проверку' }).click();
  await page.getByRole('dialog', { name: 'Снять проверку?' }).getByRole('button', { name: 'Снять', exact: true }).click();
  await expect(page.getByText(/Проверка не\s+снята/)).toBeVisible();
  await expect(drawer.getByLabel('Причина')).toHaveValue('Файл не открывается');
  await expect(check(page, 'ТЗ приложено')).toContainText('Работает');
});

test('возврат не показывается до ответа сервера, отказ оставляет снятой', async ({ page }) => {
  await open(page, { rows: [bypass({})] });
  let release = () => {};
  const held = new Promise<void>((resolve) => { release = resolve; });
  await page.route(/\/rest\/v1\/erp_bypasses/, async (route) => {
    if (route.request().method() !== 'PATCH') return route.fallback();
    await held;
    return route.fulfill({ status: 500, json: { message: 'сбой', code: 'X' } });
  });
  const back = main(page).getByRole('button', { name: 'Вернуть проверку: ТЗ приложено, Заказ один' });
  await back.click();
  await expect(back).toHaveAttribute('aria-disabled', 'true');
  await expect(check(page, 'ТЗ приложено')).toContainText('Снята для 1 заказа');
  release();
  await expect(page.getByText(/Проверка не\s+возвращена/)).toBeVisible();
  await expect(back).not.toHaveAttribute('aria-disabled', 'true');
});

test('сбой чтения: ни слова о работающих проверках, повтор читает', async ({ page }) => {
  const fail = ['GET erp_bypasses'];
  await open(page, { fail });
  await expect(main(page).getByRole('alert')).toContainText('Не удалось загрузить проверки');
  await expect(main(page)).not.toContainText('Работает');
  await settled(page);
  fail.length = 0;
  await main(page).getByRole('button', { name: 'Повторить' }).click();
  await expect(check(page, 'ТЗ приложено')).toContainText('Работает');
});

test.describe('доступность', () => {
  test.use({ hasTouch: true });
  test.beforeEach(() => test.skip(test.info().project.name !== 'desktop', 'Ширины задаются в тесте — один проект'));

  for (const theme of ['light', 'dark'] as const) {
    test(`axe, ширина страницы и цели ≥ 44 px, тема ${theme}`, async ({ page }) => {
      test.slow();
      if (theme === 'dark') await darkTheme(page);
      await open(page, { rows: [bypass({}), bypass({ id: 'b-3', kind: 'material_gate', order_id: null }), bypass({ id: 'b-4', restored_at: '2026-12-21T10:00:00Z', restored_by: 'Админ Анна' })] });
      await expect(check(page, 'ТЗ приложено')).toBeVisible();
      for (const width of [375, 1280]) {
        await page.setViewportSize({ width, height: 900 });
        expect(await axeSerious(page), `${width} px`).toEqual([]);
        expect(await smallTargets(page), `${width} px`).toEqual([]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${width} px`).toBeLessThanOrEqual(0);
        await remove(page, 'ТЗ приложено').click();
        const drawer = panel(page, 'Снять проверку');
        await drawer.getByLabel('Где').selectOption('all');
        await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => null))));
        expect(await axeSerious(page, '[role="dialog"]'), `${width} px`).toEqual([]);
        expect(await smallTargets(page, '[role="dialog"]'), `${width} px`).toEqual([]);
        await page.keyboard.press('Escape');
        await page.getByRole('button', { name: 'Закрыть', exact: true }).last().click();
        await expect(drawer).toHaveCount(0);
      }
    });
  }
});
