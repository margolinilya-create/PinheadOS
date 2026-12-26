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

/** Библиотека с брендовыми бирками, как на рабочем сайте: цены вида ещё нет или её вводят в заказе */
function brandLibrary() {
  const variant = (id: string, name: string, extra: object) => ({ id, name, price: 0, withMaterial: false, active: true, ...extra });
  return {
    kinds: [{
      type: 'brand', name: 'Брендовая бирка', active: true, materials: [],
      variants: [
        variant('silicone', 'Силиконовая', { unpriced: true }), variant('satin', 'Сатиновая', { price: 20 }), variant('own', 'Кастом', { manual: true }),
      ],
    }],
    schemes: [{ id: 'neck', name: 'На воротнике (спина)', active: true }, { id: 'inseam', name: 'Петля вшивная (шов)', active: true }],
  };
}

test('несколько брендовых бирок: своя схема у каждой, после перезагрузки все на месте', async ({ page }) => {
  const extras = designExtras();
  await installSupabaseMock(page, { ...extras, catalogs: { app_config: { ...extras.catalogs?.app_config, labelLibrary: brandLibrary() } } });
  await page.goto(`/sales/${FLATS_ORDER}?tab=item&studio=1`);
  await openSection(page, 'Бирки');
  const labels = page.locator('#item-sec-labels');
  const card = (name: RegExp) => labels.getByRole('group', { name: 'Брендовая бирка' }).getByRole('button', { name });
  await card(/^Силиконовая/).click();
  await card(/^Сатиновая/).click();
  const first = labels.getByRole('group', { name: 'Бирка 1, силиконовая' });
  const second = labels.getByRole('group', { name: 'Бирка 2, сатиновая' });
  await expect(orderTotal(page).getByText(/Добавьте превью бирки 2/)).toBeVisible();

  const file = (name: string) => ({ name, mimeType: 'image/png', buffer: tzFixture('logo.png') });
  await first.getByLabel('Макет бирки', { exact: true }).setInputFiles(file('silikon.png'));
  await first.getByRole('button', { name: 'Левый рукав' }).click();
  await first.getByLabel('Где').fill('Левый рукав, по центру');
  await second.getByLabel('Макет бирки', { exact: true }).setInputFiles(file('satin.png'));
  await second.getByLabel('Файл своей схемы', { exact: true }).setInputFiles(file('shema.png'));
  await expect(second.getByText('shema.png')).toBeVisible();
  await expect(second.getByRole('button', { name: 'Левый рукав' })).toHaveCount(0);
  await expect(orderTotal(page).getByText(/Добавьте превью бирки/)).toHaveCount(0);
  await settled(page);

  await page.reload();
  await openSection(page, 'Бирки');
  await expect(card(/^Силиконовая/)).toHaveAttribute('aria-pressed', 'true');
  await expect(card(/^Сатиновая/)).toHaveAttribute('aria-pressed', 'true');
  await expect(first.getByText('Левый рукав', { exact: true })).toBeVisible();
  await expect(first.getByLabel('Где')).toHaveValue('Левый рукав, по центру');
  await expect(second.getByText('shema.png')).toBeVisible();
});
