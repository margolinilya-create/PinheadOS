import { test, expect, type Page } from '@playwright/test';
import { installSupabaseMock } from './support/mockSupabase';
import { SUPPLIERS_FX } from './support/orderCatalogFx';
import { LABEL_LIBRARY_SEED, TZ_SETTINGS_SEED } from '../src/orderstudio/catalog/seeds';

/** «Ткани и поставщики» (/fabrics): справочник только для просмотра, для продавца */

const FABRICS = [
  { code: 'f-1', name: 'Футер трёхнитка', supplier: 'Медас', composition: '80% хлопок, 20% ПЭ', density: 320, priceUSD: 9.9, priceRub: 777, unit: 'm', mPerKg: 1.7, forCategories: ['hoodies', 'sweatshirts'] },
  { code: 'f-2', name: 'Кулирка пенье', supplier: 'Медас', composition: '100% хлопок', density: 180, priceUSD: 7.7, priceRub: 555, forCategories: ['tshirts'] },
  { code: 'f-3', name: 'Интерлок гребенной', supplier: 'ТД Коттон', composition: '100% хлопок', density: 240, priceUSD: 8.8, priceRub: 666, forCategories: ['tshirts'] },
];

async function open(page: Page, url: string, fabrics: unknown[] = FABRICS) {
  await page.addInitScript(() => localStorage.setItem('pinhead_dev_profile', 'seller'));
  await installSupabaseMock(page, {
    catalogs: {
      catalog_config: { suppliers: structuredClone(SUPPLIERS_FX), fabricsCatalog: fabrics },
      app_config: { labelLibrary: LABEL_LIBRARY_SEED, tzSettings: TZ_SETTINGS_SEED },
    },
  });
  await page.goto(url);
}

const fabricList = (page: Page) => page.getByRole('list', { name: 'Ткани поставщика' });
const palette = (page: Page) => page.getByRole('region', { name: /^Цвета/ });
const suppliers = (page: Page) => page.getByRole('group', { name: 'Поставщик' });

test('продавец из списка заказов видит ткани и палитру поставщика без цен', async ({ page }) => {
  await open(page, '/sales');
  await page.getByRole('link', { name: 'Ткани и поставщики' }).click();
  await expect(page).toHaveURL(/\/fabrics$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ткани и поставщики');

  await expect(suppliers(page).getByRole('button', { name: /^Медас/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(fabricList(page).getByRole('listitem')).toHaveCount(2);
  const first = fabricList(page).getByRole('listitem').filter({ hasText: 'Футер трёхнитка' });
  await expect(first).toContainText('320 г/м²');
  await expect(first).toContainText('Худи');
  await expect(palette(page)).toContainText('Белый');

  await suppliers(page).getByRole('button', { name: /^ТД\sКоттон/ }).click();
  await expect(fabricList(page).getByRole('listitem')).toHaveCount(1);
  // Своей палитры нет — берётся палитра по умолчанию; снятый цвет не показан
  await expect(palette(page)).toContainText('Чёрный');
  await expect(palette(page)).not.toContainText('Бордо');
  // Цены закупки менеджеру не показываются
  await expect(page.getByRole('main')).not.toContainText(/₽|777|555|666/);

  await page.goBack();
  await expect(fabricList(page).getByRole('listitem')).toHaveCount(2);
});

test('поиск и фильтр живут в адресе и переживают перезагрузку', async ({ page }) => {
  await open(page, '/fabrics?supplier=%D0%A2%D0%94+%D0%9A%D0%BE%D1%82%D1%82%D0%BE%D0%BD');
  await expect(fabricList(page)).toContainText('Интерлок гребенной');

  const search = page.getByRole('searchbox', { name: 'Поиск по ткани и поставщику' });
  await search.fill('футер');
  await expect(page).toHaveURL(/q=/);
  await expect(fabricList(page).getByRole('listitem')).toHaveCount(1);
  await expect(suppliers(page).getByRole('button')).toHaveCount(1);
  await page.reload();
  await expect(search).toHaveValue('футер');
  await expect(fabricList(page)).toContainText('Футер трёхнитка');

  await search.fill('нет такой ткани');
  await expect(page.getByText(/Ничего\sне\sнашлось/)).toBeVisible();
  await page.getByRole('button', { name: 'Сбросить поиск' }).click();
  await expect(search).toHaveValue('');
  await expect(fabricList(page)).toContainText('Интерлок гребенной');

  await page.getByRole('combobox', { name: 'Вид изделия' }).selectOption({ label: 'Худи' });
  await expect(page).toHaveURL(/cat=hoodies/);
  await expect(fabricList(page).getByRole('listitem')).toHaveCount(1);
  await expect(suppliers(page).getByRole('button')).toHaveCount(1);
});

test('пустой справочник тканей', async ({ page }) => {
  await open(page, '/fabrics', []);
  await expect(page.getByText(/Тканей\sв\sсправочнике\sнет/)).toBeVisible();
});

test('справочники не загрузились — предупреждение и повтор', async ({ page }) => {
  await open(page, '/fabrics');
  let broken = true;
  await page.route(/\/rest\/v1\/(catalog|app)_config/, (route) => (broken
    ? route.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"boom"}' })
    : route.fallback()));
  await page.evaluate(() => sessionStorage.clear());
  await page.reload();
  const alert = page.getByRole('alert').filter({ hasText: 'Справочник не' });
  await expect(alert).toBeVisible();
  broken = false;
  await alert.getByRole('button', { name: 'Повторить' }).click();
  await expect(fabricList(page)).toContainText('Футер трёхнитка');
  await expect(alert).toHaveCount(0);
});
