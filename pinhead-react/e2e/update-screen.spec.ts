import { test, expect, type Page } from '@playwright/test';
import { installSupabaseMock } from './support/mockSupabase';
import { designExtras, FLATS_ORDER } from './support/visualStudioFx';
import { openSection } from './support/orderFlowUi';

/** После выкладки файлы прежней версии исчезают: ленивый экран в открытой вкладке больше не загрузить */
const lose = async (page: Page, chunk: string) => {
  const url = new RegExp(`/${chunk}[^/]*\\.jsx?(\\?|$)`);
  await page.route(url, (route) => route.abort());
  return () => page.unroute(url);
};
const notice = (page: Page) => page.getByRole('alert').filter({ hasText: 'Вышло обновление приложения' });
const ORDER = `/sales/${FLATS_ORDER}?tab=item&studio=1`;

test('не загрузилось само приложение: экран во всю страницу, «Обновить» возвращает к работе', async ({ page }) => {
  await installSupabaseMock(page, designExtras());
  const restore = await lose(page, 'OrderStudioApp');
  await page.goto('/sales?studio=1');
  await expect(page.getByRole('heading', { name: 'Вышло обновление приложения' })).toBeVisible();
  // Возвращаться некуда: ни одного экрана ещё не было
  await expect(page.getByRole('button', { name: 'Позже' })).toHaveCount(0);

  await restore();
  await page.getByRole('button', { name: 'Обновить', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Все заказы' })).toBeVisible();
});

test('не загрузился другой экран: «Позже» возвращает в заказ, правки на месте, «Обновить» спрашивает о несохранённом', async ({ page }) => {
  await installSupabaseMock(page, designExtras());
  await lose(page, 'SalesList');
  // Медленная связь: правка ещё в пути, когда человек уходит с заказа
  let answer = () => {};
  const slow = new Promise<void>((resolve) => { answer = resolve; });
  await page.route('**/rest/v1/rpc/order_v4_save_full', async (route) => { await slow; await route.fallback(); });
  await page.goto(ORDER);
  await openSection(page, 'Крой и пошив для ТЗ');
  const comment = page.locator('#item-sec-tz').getByLabel('Особенности кроя и пошива');
  await comment.fill('Нитки в цвет ткани');
  await page.getByRole('link', { name: 'Все заказы' }).first().click();

  await expect(notice(page)).toBeVisible();
  const asked = page.waitForEvent('dialog');
  // Клик ждёт ответа на вопрос браузера, поэтому не `await`
  const click = notice(page).getByRole('button', { name: 'Обновить', exact: true }).click();
  const dialog = await asked;
  expect(dialog.type()).toBe('beforeunload');
  await dialog.dismiss();
  await click;

  await notice(page).getByRole('button', { name: 'Позже' }).click();
  await expect(notice(page)).toHaveCount(0);
  await openSection(page, 'Крой и пошив для ТЗ');
  await expect(comment).toHaveValue('Нитки в цвет ткани');
  answer();
  await expect(page.getByText('Сохранено', { exact: true })).toBeVisible();
});

test('не загрузилась панель заказа: сообщение внутри неё, «Позже» закрывает панель', async ({ page }) => {
  await installSupabaseMock(page, designExtras());
  await lose(page, 'ClientPanel');
  await page.goto(ORDER.replace('tab=item', 'tab=client'));
  const panel = page.getByRole('dialog', { name: 'Заказ и клиент' });
  await expect(panel.getByRole('button', { name: 'Обновить', exact: true })).toBeVisible();
  await panel.getByRole('button', { name: 'Позже' }).click();
  await expect(panel).toHaveCount(0);
  await expect(page.locator('#item-sec-tz')).toBeVisible();
});

test('не загрузилась часть экрана: сообщение на её месте, заказ можно править дальше', async ({ page }) => {
  await installSupabaseMock(page, designExtras());
  await lose(page, 'TzSummary');
  await page.goto(ORDER);
  await expect(notice(page).getByRole('button', { name: 'Обновить', exact: true })).toBeVisible();
  await notice(page).scrollIntoViewIfNeeded();
  await page.screenshot({ path: `test-results/part-${test.info().project.name}.png` });
  await expect(page.getByRole('complementary', { name: 'Итог заказа' }).getByText('Цена изделия')).toBeVisible();
  await openSection(page, 'Крой и пошив для ТЗ');
  await expect(page.locator('#item-sec-tz').getByLabel('Особенности кроя и пошива')).toBeEditable();
});
