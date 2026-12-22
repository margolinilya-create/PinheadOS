import { test, expect } from '@playwright/test';
import { installSupabaseMock } from './support/mockSupabase';

/**
 * Конструктор изделия (10.12): разделы карточками с пометками, готовность
 * справа ведёт к незаполненному разделу, «Кастом» добавляет поля ТЗ.
 */

test('разделы идут по порядку, готовность ведёт к разделу, «Кастом» добавляет поля ТЗ', async ({ page }) => {
  await installSupabaseMock(page);
  await page.goto('/sales?studio=1');
  await page.getByRole('main').getByRole('button', { name: 'Новый заказ' }).first().click();
  await page.getByRole('button', { name: 'Добавить изделие' }).click();

  const aside = page.getByRole('complementary', { name: 'Итог позиции' });
  await expect(aside.getByRole('heading', { name: /^Готовность/ })).toContainText('0 из 3');

  await page.getByRole('button', { name: /^Худи Regular/ }).first().click();
  await expect(aside.getByRole('heading', { name: /^Готовность/ })).toContainText('1 из 3');
  // Модель выбрана — пометка в шапке раздела, следующий обязательный раскрылся сам
  const model = page.locator('#item-sec-model');
  await expect(model.locator('summary')).toContainText('Худи Regular');
  await expect(page.locator('#item-sec-fabric')).toHaveAttribute('open', '');
  await expect(page.locator('#item-sec-sizes')).not.toHaveAttribute('open', '');

  // Шаг готовности — кнопка: раскрывает свой раздел
  await aside.getByRole('button', { name: 'Размеры и тираж' }).click();
  await expect(page.locator('#item-sec-sizes')).toHaveAttribute('open', '');

  // Поля кроя и упаковки — только в «Кастоме»
  await expect(page.locator('#item-sec-tz')).toHaveCount(0);
  await page.getByRole('radio', { name: 'Кастом' }).click();
  await expect(page.getByRole('radio', { name: 'Кастом' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('#item-sec-tz summary')).toContainText('Крой и пошив для ТЗ');
  await expect(page.locator('#item-sec-pack summary')).toContainText('Упаковка позиции');

  // Себестоимости и маржи продавец в итоге не видит
  await expect(aside).not.toContainText(/себестоимост|маржа/i);
});
