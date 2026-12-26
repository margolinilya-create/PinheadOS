import { test, expect } from '@playwright/test';
import { installSupabaseMock } from './support/mockSupabase';

/**
 * Конструктор изделия (10.12): разделы строками одной карточки с пометками,
 * следующий обязательный раскрывается сам, необязательные ждут внизу.
 */

test('разделы идут по порядку, поля ТЗ и упаковка — ниже, по желанию', async ({ page }) => {
  await installSupabaseMock(page);
  await page.goto('/sales?studio=1');
  await page.getByRole('main').getByRole('button', { name: 'Новый заказ' }).first().click();
  await page.getByRole('button', { name: 'Добавить изделие' }).click();

  const model = page.locator('#item-sec-model');
  await expect(model).toHaveAttribute('open', '');
  await expect(model.locator('summary')).toContainText('Заполнить');

  await page.getByRole('button', { name: /^Худи Regular/ }).first().click();
  // Модель выбрана — пометка в шапке раздела, следующий обязательный раскрылся сам
  await expect(model.locator('summary')).toContainText('Худи Regular');
  await expect(model.locator('summary')).toContainText('Готово');
  await expect(page.locator('#item-sec-fabric')).toHaveAttribute('open', '');
  await expect(page.locator('#item-sec-sizes')).not.toHaveAttribute('open', '');

  // Поля кроя и упаковка есть всегда, но свёрнуты и заполнять их не просят
  await expect(page.locator('#item-sec-tz > summary')).toContainText(/Крой и\sпошив для\sТЗ/);
  await expect(page.locator('#item-sec-tz')).not.toHaveAttribute('open', '');
  await expect(page.locator('#item-sec-pack > summary')).toContainText('Упаковка изделия');
  await expect(page.locator('#item-sec-pack > summary')).not.toContainText('Заполнить');
});
