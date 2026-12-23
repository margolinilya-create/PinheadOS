import { test, expect } from '@playwright/test';
import { openOrderMenu } from './support/orderMenu';

test.use({ actionTimeout: 10000 });

/**
 * Онбординг-тур (`OnboardingTips`) в свежем профиле накрывает страницу
 * `.onboarding-backdrop` и перехватывает клики. В e2e профиль всегда чистый,
 * поэтому гасим тур до загрузки страницы — иначе падает любой сценарий визарда.
 */
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    try { localStorage.setItem('ph_onboarding_done', '1'); } catch { /* приватный режим */ }
  });
});


test.describe('Dark mode', () => {
  test('theme toggle switches to dark mode', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1, name: 'Все заказы' })).toBeVisible();

    // Тема — в меню профиля, на телефоне боковое меню открывают кнопкой
    await openOrderMenu(page);
    await page.getByRole('button', { name: /^Профиль/ }).click();
    const dark = page.getByRole('menuitemradio', { name: 'Тёмная' });
    await dark.click();
    await expect(dark).toBeChecked();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    await page.getByRole('menuitemradio', { name: 'Светлая' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

    // «Как на устройстве» идёт за системой, пока его не сменят
    await page.getByRole('menuitemradio', { name: 'Как на устройстве' }).click();
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });

  test('dark mode persists across navigation', async ({ page }) => {
    await page.goto('/');
    await openOrderMenu(page);
    await page.getByRole('button', { name: /^Профиль/ }).click();
    await page.getByRole('menuitemradio', { name: 'Тёмная' }).click();

    // Navigate to orders. Тему навешивает эффект после монтирования, поэтому
    // ждём атрибут, а не читаем его сразу после goto — иначе гонка.
    await page.goto('/orders');
    await expect
      .poll(() => page.evaluate(() => document.documentElement.getAttribute('data-theme')))
      .toBe('dark');
  });
});
