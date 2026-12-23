// E2E smoke tests: navigation between core routes

import { test, expect } from '@playwright/test';
import { openOrderMenu } from './support/orderMenu';

test.use({ actionTimeout: 10000 });

test.describe('Core navigation', () => {
  test('/ открывает «Обзор», «Оформление заказа» в меню ведёт в список', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1, name: 'Обзор' })).toBeVisible();
    await openOrderMenu(page);
    const nav = page.getByRole('navigation', { name: 'Разделы' });
    await nav.getByRole('link', { name: 'Оформление заказа' }).click();
    await expect(page).toHaveURL(/\/sales$/);
    await expect(page.getByRole('heading', { name: 'Все заказы' })).toBeVisible();
  });

  test('express calculator route loads', async ({ page }) => {
    await page.goto('/express');
    // Шапка экрана — PageHead с h1 «Экспресс-расчёт» (веха 8, задача 4; было «EXPRESS КАЛЬКУЛЯТОР»)
    await expect(page.getByRole('heading', { level: 1, name: 'Экспресс-расчёт' })).toBeVisible({ timeout: 10000 });
  });

  test('старые адреса ведут на рабочие экраны', async ({ page }) => {
    // Все старые адреса раздела — в список заказов (веха 3)
    for (const old of ['/orders', '/print', '/analytics']) {
      await page.goto(old);
      await expect(page).toHaveURL(/\/sales$/);
      await expect(page.getByRole('heading', { name: 'Все заказы' })).toBeVisible({ timeout: 10000 });
    }
  });
});
