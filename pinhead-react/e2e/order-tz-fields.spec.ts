import { test, expect } from '@playwright/test';
import { installSupabaseMock, type MockCall } from './support/mockSupabase';
import { designExtras, FLATS_ORDER } from './support/visualStudioFx';
import { openSection, orderTotal } from './support/orderFlowUi';
import { settled, storageUploads, tzFixture } from './support/orderFlowFx';

const URL = `/sales/${FLATS_ORDER}?tab=item&studio=1`;

test('ТЗ: лекало клиента, описание модели и комментарий заполняются и переживают перезагрузку', async ({ page }) => {
  await installSupabaseMock(page, designExtras());
  await page.goto(URL);
  await openSection(page, 'Крой и пошив для ТЗ');
  const tz = page.locator('#item-sec-tz');
  await tz.getByText('Подробно для ТЗ').click();
  await tz.getByLabel('Лекало клиента').fill('Лекало клиента № 12');
  await tz.getByLabel('Описание модели').fill('Свободный крой, спущенное плечо');
  await tz.getByLabel('Особенности кроя и пошива').fill('Нитки в цвет ткани');
  await settled(page);

  await page.reload();
  await openSection(page, 'Крой и пошив для ТЗ');
  // Свёрнутое не прячет данные молча
  await expect(tz.getByText(/^Заполнено:.*лекало клиента, описание модели/)).toBeVisible();
  await tz.getByText('Подробно для ТЗ').click();
  await expect(tz.getByLabel('Лекало клиента')).toHaveValue('Лекало клиента № 12');
  await expect(tz.getByLabel('Описание модели')).toHaveValue('Свободный крой, спущенное плечо');
  await expect(tz.getByLabel('Особенности кроя и пошива')).toHaveValue('Нитки в цвет ткани');
});

test('нанесение без холста: файл макета загружен — заказ больше его не просит, файл переживает перезагрузку', async ({ page }) => {
  const calls: MockCall[] = [];
  await installSupabaseMock(page, { ...designExtras(), calls });
  await page.goto(URL);
  await openSection(page, 'Нанесения');
  const prints = page.locator('#item-sec-prints');
  // На телефоне холста нет — там одна кнопка «Добавить нанесение»
  await prints.getByRole('button', { name: /^(Нанесение без холста|Добавить нанесение)$/ }).last().click();
  const form = prints.locator('fieldset').last();
  await form.getByLabel('Зона', { exact: true }).fill('Левый рукав');
  await form.getByLabel('Ширина, мм').fill('80');
  await form.getByLabel('Высота, мм').fill('60');
  const missing = orderTotal(page).getByText(/Макет нанесения\s2/);
  await expect(missing).toBeVisible();

  await form.getByLabel('Файл макета', { exact: true })
    .setInputFiles({ name: 'rukav.png', mimeType: 'image/png', buffer: tzFixture('logo.png') });
  await expect(form.getByText('rukav.png')).toBeVisible();
  await expect(missing).toHaveCount(0);
  await settled(page);
  expect(storageUploads(calls, 'order-artworks')).toHaveLength(1);

  await page.reload();
  await openSection(page, 'Нанесения');
  await prints.getByRole('button', { name: 'Параметры нанесения: Левый рукав' }).click();
  await expect(form.getByText('rukav.png')).toBeVisible();
});
