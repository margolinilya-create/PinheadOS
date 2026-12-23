import { expect, type Page } from '@playwright/test';

/** С этой ширины и уже меню раздела «Оформление заказа» выезжает по кнопке (`src/ui/Shell.module.css`) */
const MENU_COLLAPSED_MAX = 1024;

/** Открыть меню раздела и дождаться, пока оно доедет; на широком экране оно и так на месте */
export async function openOrderMenu(page: Page) {
  const width = page.viewportSize()?.width ?? 0;
  if (width > MENU_COLLAPSED_MAX) return;
  await page.getByRole('button', { name: 'Меню', exact: true }).click();
  await expect.poll(async () => {
    const box = await page.locator('#order-menu').boundingBox();
    return box ? Math.round(box.x + box.width) : Infinity;
  }).toBeLessThanOrEqual(width);
}

/** Перейти по адресу внутри приложения, без перезагрузки: у скрытого раздела пункта меню нет, а профиль теста не переживает F5 */
export async function openInApp(page: Page, path: string) {
  await page.evaluate((to) => {
    window.history.pushState({}, '', to);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }, path);
}
