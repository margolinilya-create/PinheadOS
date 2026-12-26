import { test, expect } from '@playwright/test';
import { installSupabaseMock } from './support/mockSupabase';
import { createOrder } from './support/orderFlowUi';
import { SUPPLIERS_SEED } from '../src/orderstudio/catalog/seeds';

/**
 * Конструктор изделия, ткань по плотности (08.12): после выбора модели каталог сворачивается; ступени «Стандарт / Плотнее»
 * фильтруют ткани модели, цены за метр в выборе нет, цвет палитры с плотностями
 * в чужой плотности бледный и не выбирается — причина в имени образца.
 */

const BLACK = '40-01';

/** Справочник поставщиков сида, у чёрного Медаса — только 320 г/м² */
const suppliers = SUPPLIERS_SEED.map((s) => ({
  ...s,
  palette: {
    ...s.palette,
    colors: s.palette.colors.map((c) => (c.code === BLACK ? { ...c, densities: [320] } : c)),
  },
}));

test.skip(({ viewport }) => (viewport?.width ?? 1280) <= 760, 'Панели изделия — десктоп; телефон смотрим глазами');

test('ткань по ступеням плотности, цвет гаснет в чужой плотности', async ({ page }) => {
  await installSupabaseMock(page, { catalogs: { catalog_config: { suppliers } } });
  await page.goto('/sales?studio=1');
  await createOrder(page);
  await page.getByRole('button', { name: /^Худи Free Fit/ }).first().click();
  // Раздел модели свернулся, ткань сразу под ним
  await expect(page.locator('#item-sec-model > summary')).toContainText('Худи Free Fit');
  await expect(page.locator('#item-sec-model')).not.toHaveAttribute('open', '');
  await expect(page.locator('#item-sec-fabric > summary')).toBeFocused();

  const tiers = page.getByRole('group', { name: 'Плотность ткани' });
  await expect(tiers.getByRole('button')).toHaveText(['Стандарт320–350 г/м²', 'Плотнее380–500 г/м²']);
  await expect(tiers.getByRole('button', { name: /^Стандарт/ })).toHaveAttribute('aria-pressed', 'true');
  // Цены ткани за метр в выборе нет — это себестоимость
  await expect(page.locator('section[aria-labelledby="garment-fabric-title"]')).not.toContainText('₽/м');

  await page.getByRole('button', { name: /^Футер 3-х нитка петля 65% хб \/ 35% ПЭ · 320/ }).click();
  // На виду одна группа цветов: образец ищем по коду
  await page.getByLabel('Поиск цвета').fill(BLACK);
  await expect(page.getByRole('button', { name: `Чёрный (${BLACK})`, exact: true })).not.toHaveAttribute('aria-disabled', 'true');

  await tiers.getByRole('button', { name: /^Плотнее/ }).click();
  await expect(page.getByRole('button', { name: /^Футер 3-х нитка петля 65% хб \/ 35% ПЭ · 320/ })).toHaveCount(0);
  await page.getByRole('button', { name: /· 400 г\/м² · Медас$/ }).first().click();

  const black = page.getByRole('button', { name: `Чёрный (${BLACK}) — нет в 400 г/м², есть в 320 г/м²` });
  await expect(black).toHaveAttribute('aria-disabled', 'true');
  await expect(page.getByText(/^Нет\sв\s400\sг\/м²: Чёрный/)).toBeVisible();
});
