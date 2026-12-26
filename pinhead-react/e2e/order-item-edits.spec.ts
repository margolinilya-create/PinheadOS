import { readFileSync } from 'node:fs';
import { test, expect, type Page } from '@playwright/test';
import { installSupabaseMock } from './support/mockSupabase';
import { newOrderGetsUuid } from './support/orderFlowFx';

/** Правки изделия глазами менеджера: один размер у шопера, сетка до 6XL, отмена удаления, макет на пакете */

const logo = readFileSync(new URL('./fixtures/logo-300dpi.png', import.meta.url));

async function openCatalog(page: Page) {
  await installSupabaseMock(page, { storageObjects: {} });
  await newOrderGetsUuid(page);
  await page.goto('/sales?studio=1');
  await page.getByRole('main').getByRole('button', { name: 'Новый заказ' }).first().click();
  await page.getByRole('button', { name: 'Добавить изделие' }).click();
}

async function openSection(page: Page, key: string) {
  const section = page.locator(`#item-sec-${key}`);
  if (await section.getAttribute('open') === null) await section.locator('> summary').click();
  return section;
}

/** Лента сменила изделие: разделы на экране уже его */
const shown = (page: Page, name: RegExp) => expect(page.getByRole('heading', { level: 2, name })).toBeVisible();

test('шопер — одним тиражом, худи — до 6XL, удалённое изделие возвращается', async ({ page }) => {
  await openCatalog(page);
  await page.getByRole('button', { name: /^Шоппер/ }).first().click();
  await openSection(page, 'sizes');
  const qty = page.getByRole('spinbutton', { name: 'Тираж' });
  await qty.fill('50');

  await page.getByRole('button', { name: 'Добавить изделие' }).click();
  await page.getByRole('button', { name: /^Худи Free Fit/ }).first().click();
  await shown(page, /^Худи Free Fit/);
  await openSection(page, 'sizes');
  await page.getByRole('spinbutton', { name: 'Размер 6XL' }).fill('3');

  const list = page.getByRole('list', { name: 'Изделия заказа' });
  await list.getByRole('button', { name: /^Шоппер/ }).first().click();
  await shown(page, /^Шоппер/);
  await openSection(page, 'sizes');
  await expect(qty).toHaveValue('50');
  await page.getByRole('button', { name: 'Увеличить тираж' }).click();
  await expect(qty).toHaveValue('51');

  await list.getByRole('button', { name: /^Удалить Худи/ }).click();
  await expect(list.getByRole('button', { name: /^Худи Free Fit/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Вернуть', exact: true }).click();
  await list.getByRole('button', { name: /^Худи Free Fit/ }).click();
  await shown(page, /^Худи Free Fit/);
  await openSection(page, 'sizes');
  await expect(page.getByRole('spinbutton', { name: 'Размер 6XL' })).toHaveValue('3');
});

test('брендированный ЗИП пакет: раздел готов с размером и макетом, макет виден на схеме', async ({ page }) => {
  await openCatalog(page);
  await page.getByRole('button', { name: /^Худи Free Fit/ }).first().click();
  const pack = await openSection(page, 'pack');
  await pack.getByText('Брендированный ЗИП пакет').first().click();
  await pack.getByLabel('Ширина, мм').fill('300');
  await pack.getByLabel('Высота, мм').fill('400');
  await expect(pack.locator('> summary')).toContainText('Заполнить');
  await pack.locator('input[type="file"]').setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: logo });
  await expect(pack.locator('> summary')).toContainText('Готово');

  const scheme = page.getByRole('img', { name: 'Пакет 300 × 400 мм, поле печати 260 × 330 мм' });
  const href = await scheme.locator('image').getAttribute('href');
  expect(await page.evaluate(async (src) => {
    const img = new Image();
    img.src = src!;
    await img.decode();
    return img.naturalWidth;
  }, href)).toBe(600);
});
