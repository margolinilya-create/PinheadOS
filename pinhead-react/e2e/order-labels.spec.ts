import { test, expect } from '@playwright/test';
import { installSupabaseMock, type MockCall } from './support/mockSupabase';
import { designExtras, FLATS_ORDER } from './support/visualStudioFx';
import { openSection, orderTotal } from './support/orderFlowUi';
import { settled, storageUploads, tzFixture } from './support/orderFlowFx';

/**
 * Бирки карточками: выбранной бирке нужен макет, без него заказ не уходит
 * в работу. Файл ложится в закрытый бакет заказа, путь — в строку бирки.
 */
test('макет бирки: загрузил — пункт готовности ушёл, после перезагрузки файл на месте', async ({ page }) => {
  const calls: MockCall[] = [];
  await installSupabaseMock(page, { ...designExtras(), calls });
  await page.goto(`/sales/${FLATS_ORDER}?tab=item&studio=1`);
  await openSection(page, 'Бирки');
  const labels = page.locator('#item-sec-labels');
  await labels.getByRole('button', { name: /^Размерник/ }).click();
  const missing = orderTotal(page).getByText(/Добавьте превью бирки 1/);
  await expect(missing).toBeVisible();

  await labels.getByLabel('Макет бирки', { exact: true })
    .setInputFiles({ name: 'razmernik.png', mimeType: 'image/png', buffer: tzFixture('logo.png') });
  await expect(labels.getByText('razmernik.png')).toBeVisible();
  await expect(missing).toHaveCount(0);
  await settled(page);
  expect(storageUploads(calls, 'order-artworks')).toHaveLength(1);

  await page.reload();
  await openSection(page, 'Бирки');
  await expect(labels.getByRole('button', { name: /^Размерник/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(labels.getByText('razmernik.png')).toBeVisible();
});
