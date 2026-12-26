import { test, expect, type Page } from '@playwright/test';
import { installSupabaseMock, type MockCall } from './support/mockSupabase';
import { draftOrder, hoodieItem, orderCatalogs } from './support/orderCatalogFx';

/** Доска заказов: меню «…» карточки, готовность; экспресс-расчёт — с чего открывается */

const ID = (n: number) => `6f1c2d3e-0000-4000-8000-0000000009b${n}`;
const order = (n: number, status: string) => ({
  ...draftOrder(ID(n), [hoodieItem(`6f1c2d3e-0000-4000-8000-0000000019b${n}`, 'Чёрный')]), order_number: `PH-930${n}`, status,
});

async function openBoard(page: Page, calls: MockCall[] = []) {
  await installSupabaseMock(page, { catalogs: orderCatalogs(), salesOrders: [order(1, 'draft'), order(2, 'ready_to_launch'), order(3, 'production')], calls });
  await page.goto('/sales?studio=1');
  await expect(page.getByRole('link', { name: /PH-9301/ })).toBeVisible();
}
const openMenu = async (page: Page, number: string) => {
  await page.getByRole('button', { name: `Перенести ${number}` }).click();
  const menu = page.getByRole('menu', { name: 'Перенести в' });
  // Меню целиком на экране и поверх соседних карточек
  for (const item of await menu.getByRole('menuitem').all()) await item.click({ trial: true });
  return menu;
};

test('меню черновика ведёт в «Итог», счёт готовности тот же', async ({ page }) => {
  await openBoard(page);
  const text = await page.getByText(/^Готово \d+ из\s\d+$/).textContent();
  const [done, total] = text!.match(/\d+/g)!;
  await (await openMenu(page, 'PH-9301')).getByRole('menuitem', { name: /К запуску/ }).click();
  await expect(page).toHaveURL(new RegExp(`/sales/${ID(1)}\\?tab=summary#send$`));
  await expect(page.locator('#send')).toContainText(new RegExp(`${done} из\\s${total}`));
});

test('возврат и сдача с доски спрашивают причину и подтверждение', async ({ page }) => {
  const calls: MockCall[] = [];
  await openBoard(page, calls);
  const moves = () => calls.filter((c) => c.kind === 'rpc' && c.name === 'order_v4_transition');
  await (await openMenu(page, 'PH-9302')).getByRole('menuitem', { name: /Черновики/ }).click();
  await page.getByLabel('Что исправить менеджеру').fill('Нет размера');
  expect(moves()).toHaveLength(0);
  await page.getByRole('button', { name: 'Вернуть с причиной' }).click();
  await expect(page.getByRole('region', { name: 'Черновики' }).getByRole('link', { name: /PH-9302/ })).toBeVisible();

  await (await openMenu(page, 'PH-9303')).getByRole('menuitem', { name: /Сданы/ }).click();
  expect(moves()).toHaveLength(1);
  await page.getByRole('button', { name: 'Отметить: заказ сдан' }).click();
  await expect(page.getByRole('region', { name: 'Сданы' }).getByRole('link', { name: /PH-9303/ })).toBeVisible();
});

test('экспресс-расчёт открывается на «Нанесении» с ценой', async ({ page }) => {
  await installSupabaseMock(page, { catalogs: orderCatalogs() });
  await page.goto('/express?studio=1');
  const modes = page.getByRole('group', { name: 'Что считаем' }).getByRole('button');
  await expect(modes).toHaveText(['Нанесение', 'Обработки', 'Ткань на тираж', 'Изделие']);
  await expect(page.getByRole('status').filter({ hasText: '₽' })).toBeVisible();
});
