import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { installSupabaseMock, FX_CREATED, type MockCall, type MockExtras } from './support/mockSupabase';
import { seedFlatObjects, seedFlatsCatalog } from './support/flatsFixture';
import { axeSerious } from './support/orderCatalogFx';
import { NEW_ORDER, newOrderGetsUuid } from './support/orderFlowFx';

/**
 * «Дизайн» 2.0 (веха 5в, Э2): «Стандарты Pinhead», вид холста, проверки под
 * холстом, итог позиции, копия на вид — в настоящем браузере с холстом konva
 * и моком сети. Проверяется путь до базы: пресет и копия уходят в
 * `order_v4_save_full`, вид холста и цвет ткани ничего не пишут.
 */

const FIX = new URL('./fixtures/', import.meta.url);
const fixture = (name: string) => readFileSync(new URL(name, FIX));

const FLAT = 'tshirt-freefit';
const ORDER_ID = '6f1c2d3e-0000-4000-8000-0000000005e1';
const ITEM_ID = '6f1c2d3e-0000-4000-8000-0000000005e2';
const ORDER_NUMBER = 'PH-9150';
const LOGO_PATH = `orders/${ORDER_ID}/logo/00000000-0000-4000-8000-000000000001-logo.png`;

function placedPrint() {
  return {
    id: '6f1c2d3e-0000-4000-8000-0000000005e3',
    sort_order: 0,
    method: 'dtf',
    zone: 'Грудь (перед)',
    sizes: [],
    width_mm: 200,
    height_mm: 100,
    colors: 1,
    textile: 'white',
    fill: 1,
    artwork_path: LOGO_PATH,
    offset_mm: 80,
    offset_from: 'neck_seam',
    offset_dir: 'down',
    layout: {
      v: 1, flat_id: FLAT, flat_version: 1, view: 'front', area_id: 'chest',
      x_mm: 377.6, y_mm: 198.8, rotation_deg: 0, flip_h: false, flip_v: false,
      asset: {
        type: 'png', source_file: 'logo.png', intrinsic_w_mm: 50.8, intrinsic_h_mm: 25.4,
        px_w: 600, px_h: 300, dpi: 300, size_estimated: false, has_preview: false,
      },
    },
  };
}

function mock(calls: MockCall[]): MockExtras {
  return {
    calls,
    salesOrders: [{
      id: ORDER_ID,
      schema_version: 4,
      order_number: ORDER_NUMBER,
      title: 'Футболки для команды',
      customer: 'ООО Тест',
      status: 'draft',
      kind: 'run',
      price_total: null,
      due_date: null,
      updated_at: FX_CREATED,
      created_by: null,
      order_items: [{
        id: ITEM_ID,
        kind: 'sku',
        sku_code: 'T-004',
        product_type: 'Футболка',
        size_grid: { sizes: ['M', 'L'], rows: [{ color: 'Белый (01-01)', sizes: { M: 20, L: 10 } }, { color: 'Чёрный (15-01)', sizes: { M: 10, L: 0 } }] },
        extras: [],
        sort_order: 0,
        flat_id: FLAT,
        order_item_prints: [placedPrint()],
        order_item_labels: [],
      }],
      order_notes_cards: [],
    }],
    catalogs: { app_config: { garmentFlats: seedFlatsCatalog([FLAT]) } },
    storageObjects: {
      ...seedFlatObjects([FLAT]),
      [`order-artworks/${LOGO_PATH}`]: { type: 'image/png', body: fixture('logo-300dpi.png') },
    },
  };
}

type SavedOrder = { items: { prints: { width_mm: number | null; layout: { view?: string } | null }[] }[] };
const saves = (calls: MockCall[]) => calls
  .filter((c) => c.kind === 'rpc' && c.name === 'order_v4_save_full')
  .map((c) => (c.body as { p_order: SavedOrder }).p_order);

const canvas = (page: Page) => page.getByRole('application', { name: /^Холст/ });

async function open(page: Page) {
  await page.goto(`/sales/${ORDER_ID}?tab=design&item=${ITEM_ID}&studio=1`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(`ООО Тест ${ORDER_NUMBER}`);
  await expect(canvas(page)).toHaveAttribute('data-ready', 'true');
}

test.describe('вкладка «Дизайн» 2.0', () => {
  test.skip(({ viewport }) => (viewport?.width ?? 1280) <= 760, 'На телефоне — превью без холста');

  test('места на изделии: рукав и левая грудь ставятся с холста, рукав правится прямо на переде', async ({ page }) => {
    const calls: MockCall[] = [];
    await installSupabaseMock(page, mock(calls));
    await open(page);

    const spots = page.getByRole('group', { name: 'Места на изделии' });
    const row = page.getByRole('group', { name: 'Места нанесения' });
    await expect(row.getByRole('button')).toHaveText([/Грудь \(перед\)/, /Левая грудь/, /Правый рукав/, /Левый рукав/, /Спина/, /Этикетка/]);

    await spots.getByRole('button', { name: 'Правый рукав: добавить на изделии' }).click();
    await expect(canvas(page)).toHaveAccessibleName(/вид перед$/);
    await expect.poll(() => saves(calls).at(-1)?.items[0].prints.map((p) => [p.width_mm, p.layout?.view]), { timeout: 10_000 })
      .toEqual([[200, 'front'], [70, 'sleeve_right']]);

    // Тянем за середину макета вбок-вниз: он идет вдоль рукава, середина остается на оси
    const sleeve = () => saves(calls).at(-1)?.items[0].prints[1] as { width_mm: number; layout: { x_mm: number; y_mm: number; rotation_deg: number } };
    const before = sleeve();
    const mid = async () => {
      const boxes = await Promise.all(['Копия на другое место', 'Изменить размер'].map((name) => page.getByRole('button', { name, exact: true }).boundingBox()));
      const [a, b] = boxes.map((r) => ({ x: r!.x + r!.width / 2, y: r!.y + r!.height / 2 }));
      return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    };
    const from = await mid();
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x - 10, from.y + 5, { steps: 4 });
    await page.mouse.move(from.x - 20, from.y + 10, { steps: 4 });
    await page.mouse.up();
    await expect.poll(() => sleeve().layout.y_mm, { timeout: 10_000 }).toBeGreaterThan(before.layout.y_mm + 5);
    expect(sleeve().layout.x_mm).toBeCloseTo(before.layout.x_mm, 0);
    await page.getByRole('button', { name: 'Изменить размер' }).press('ArrowRight');
    await expect.poll(() => sleeve().width_mm, { timeout: 10_000 }).toBe(80);
    expect(sleeve().layout.x_mm).toBeCloseTo(before.layout.x_mm - 5, 0);
    await page.getByRole('button', { name: 'Повернуть' }).press('Enter');
    await expect.poll(() => sleeve().layout.rotation_deg, { timeout: 10_000 }).toBe(90);

    await row.getByRole('button', { name: /Левая грудь/ }).click();
    await expect.poll(() => saves(calls).at(-1)?.items[0].prints.length, { timeout: 10_000 }).toBe(3);
    await row.getByRole('button', { name: /Правый рукав/ }).click();
    await expect(canvas(page)).toHaveAccessibleName(/вид перед$/);
    await expect(row.getByRole('button', { name: /Правый рукав/ })).toHaveAttribute('aria-pressed', 'true');
  });

  test('вид холста и цвет ткани ничего не пишут; пресет и копия на вид — пишут', async ({ page }) => {
    const calls: MockCall[] = [];
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await installSupabaseMock(page, mock(calls));
    await open(page);

    // Вид холста и цвет ткани — только показ
    await page.getByRole('group', { name: 'Вид холста' }).getByRole('button', { name: 'Как на изделии' }).click();
    await expect(canvas(page)).toHaveAccessibleName(/как на изделии$/);
    await page.getByRole('group', { name: 'Показать на цвете' }).getByRole('button', { name: /Чёрный/ }).click();
    await page.waitForTimeout(1200);
    expect(saves(calls)).toHaveLength(0);

    // Проверки и цена
    await expect(page.getByRole('region', { name: 'Проверка макета' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Цена изделия' })).toContainText('Итог за');

    // Пресет: макет выбран сразу; без выбора — недоступен; с выбором — ширина стандарта
    const chest = page.getByRole('group', { name: 'Стандарты Pinhead' }).getByRole('button', { name: 'Центр груди' });
    await expect(chest).not.toHaveAttribute('aria-disabled', 'true');
    await canvas(page).press('Escape');
    await expect(chest).toHaveAttribute('aria-disabled', 'true');
    await page.getByRole('button', { name: /^Нанесение 1, / }).click();
    await expect(chest).not.toHaveAttribute('aria-disabled', 'true');
    await chest.click();
    // Стандарт груди 250 мм, но зона FreeFit — 280 мм с отступом 20: ширина ужимается до 240
    await expect.poll(() => saves(calls).at(-1)?.items[0].prints[0].width_mm, { timeout: 10_000 }).toBe(240);

    // Копия на спину
    await page.getByRole('group', { name: 'Копировать нанесение 1 на вид' }).getByRole('button', { name: /Спина/ }).click();
    await expect.poll(() => saves(calls).at(-1)?.items[0].prints.length, { timeout: 10_000 }).toBe(2);
    expect(saves(calls).at(-1)?.items[0].prints[1].layout?.view).toBe('back');

    expect(await axeSerious(page)).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('«Файлы печати» — ZIP с PNG 300 dpi нанесения и списком (Э4а)', async ({ page }) => {
    await installSupabaseMock(page, mock([]));
    await open(page);
    const download = page.waitForEvent('download');
    await page.getByRole('group', { name: 'Файлы изделия' }).getByRole('button', { name: 'Файлы печати' }).click();
    const file = await download;
    expect(file.suggestedFilename()).toBe('PH-9150-print-files.zip');
    const bytes = readFileSync(await file.path());
    const text = bytes.toString('latin1');
    expect(text.startsWith('PK')).toBe(true);
    expect(text).toContain('PH-9150_p1_front_dtf_200x100mm.png');
    expect(text).toContain('\x89PNG');
    expect(text).toContain('pHYs');
  });

  test('«Мокапы» — ZIP с PNG «вид × цвет» (Э5)', async ({ page }) => {
    await installSupabaseMock(page, mock([]));
    await open(page);
    const download = page.waitForEvent('download');
    await page.getByRole('group', { name: 'Файлы изделия' }).getByRole('button', { name: 'Мокапы' }).click();
    const file = await download;
    expect(file.suggestedFilename()).toBe('PH-9150-mockups.zip');
    const text = readFileSync(await file.path()).toString('latin1');
    expect(text).toContain('PH-9150_mockup_front_01-01.png');
    expect(text).toContain('PH-9150_mockup_front_15-01.png');
    expect(text).toContain('\x89PNG');
  });

  test('«Скачать КП» в шапке заказа — просмотр, затем PDF с мокапом (Э6)', async ({ page }) => {
    await installSupabaseMock(page, mock([]));
    await page.goto(`/sales/${ORDER_ID}?tab=summary&studio=1`);
    const btn = page.getByRole('button', { name: 'Скачать КП', exact: true });
    await expect(btn).toBeVisible();
    await btn.click();
    const dialog = page.getByRole('dialog', { name: 'Коммерческое предложение' });
    // Лист нарисован, а не пустое место под него
    await expect(dialog.locator('canvas').first()).toBeVisible({ timeout: 20_000 });
    await expect(dialog.getByText(/Страница 1 из \d+\. .*PH-9150/)).toBeAttached();
    const download = page.waitForEvent('download');
    await dialog.getByRole('button', { name: 'Скачать PDF' }).click();
    const file = await download;
    expect(file.suggestedFilename()).toBe('PH-9150-KP.pdf');
    const bytes = readFileSync(await file.path());
    expect(bytes.subarray(0, 5).toString('latin1')).toBe('%PDF-');
    expect(bytes.length).toBeGreaterThan(5000);
  });

  test('«Повторить заказ» в «Итоге» — черновик с parent_id, файл скопирован в папку нового заказа (Э8)', async ({ page }) => {
    const calls: MockCall[] = [];
    await installSupabaseMock(page, mock(calls));
    await newOrderGetsUuid(page);
    await page.goto(`/sales/${ORDER_ID}?tab=summary&studio=1`);
    await page.getByRole('button', { name: 'Повторить заказ' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Создать черновик' }).click();
    await expect(page).toHaveURL(new RegExp(`/sales/${NEW_ORDER}\\?tab=item`));
    const newId = NEW_ORDER;
    await expect.poll(() => calls.filter((c) => c.kind === 'storage-copy').map((c) => c.name), { timeout: 10_000 })
      .toEqual([`order-artworks/${LOGO_PATH}->${LOGO_PATH.replace(ORDER_ID, newId)}`]);
    type Saved = { parent_id?: string; items: { prints: { artwork_path: string; layout: unknown }[] }[] };
    const last = () => calls.filter((c) => c.kind === 'rpc' && c.name === 'order_v4_save_full').map((c) => (c.body as { p_order: Saved }).p_order).at(-1);
    await expect.poll(() => last()?.items[0]?.prints[0]?.artwork_path, { timeout: 10_000 }).toBe(LOGO_PATH.replace(ORDER_ID, newId));
    expect(last()?.parent_id).toBe(ORDER_ID);
    expect(last()?.items[0].prints[0].layout).not.toBeNull();
  });

  test('?design2=0 — прежний вид: без «Стандартов Pinhead» и вида холста', async ({ page }) => {
    await installSupabaseMock(page, mock([]));
    await page.goto(`/sales/${ORDER_ID}?tab=design&item=${ITEM_ID}&studio=1&design2=0`);
    await expect(canvas(page)).toHaveAttribute('data-ready', 'true');
    await expect(page.getByRole('group', { name: 'Вид холста' })).toHaveCount(0);
    await expect(page.getByRole('group', { name: 'Стандарты Pinhead' })).toHaveCount(0);
  });
});
