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
    // `/` раздела «ТЗ» — список заказов (веха 3: визард v3 убран)
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Все заказы' })).toBeVisible();

    // Переключатель темы живёт в меню раздела, на телефоне меню открывают кнопкой
    await openOrderMenu(page);
    const toggle = page.getByRole('switch', { name: 'Тёмная тема' });
    await toggle.click();
    await expect(toggle).toBeChecked();

    // HTML should have data-theme="dark"
    const theme = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
    expect(theme).toBe('dark');

    // Toggle back
    await toggle.click();
    const themeLight = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
    expect(themeLight).toBe('light');
  });

  test('dark mode persists across navigation', async ({ page }) => {
    await page.goto('/');
    await openOrderMenu(page);
    await page.getByRole('switch', { name: 'Тёмная тема' }).click();

    // Navigate to orders. Тему навешивает эффект после монтирования, поэтому
    // ждём атрибут, а не читаем его сразу после goto — иначе гонка.
    await page.goto('/orders');
    await expect
      .poll(() => page.evaluate(() => document.documentElement.getAttribute('data-theme')))
      .toBe('dark');
  });
});
