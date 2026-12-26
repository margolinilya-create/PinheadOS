import { test, expect, type Locator, type Page } from '@playwright/test';
import { installSupabaseMock, type MockCall } from './support/mockSupabase';
import { FLATS_ITEM, FLATS_ORDER, designExtras } from './support/visualStudioFx';

/**
 * Кнопки вокруг макета на холсте нанесений — в настоящем браузере: жест мышью доходит до
 * `order_v4_save_full`, меню и колесо не мешают холсту konva, который лежит под кнопками.
 */

type SavedPrint = { width_mm: number; height_mm: number; layout: { view: string; x_mm: number; y_mm: number; rotation_deg: number; flip_h: boolean } | null };
const prints = (calls: MockCall[]) => calls
  .filter((c) => c.kind === 'rpc' && c.name === 'order_v4_save_full')
  .map((c) => (c.body as { p_order: { items: { prints: SavedPrint[] }[] } }).p_order.items[0].prints);

const canvas = (page: Page) => page.getByRole('application', { name: /^Холст/ });
const handle = (page: Page, name: string) => canvas(page).getByRole('button', { name, exact: true });

async function open(page: Page) {
  const calls: MockCall[] = [];
  await installSupabaseMock(page, { ...designExtras(), calls });
  await page.goto(`/sales/${FLATS_ORDER}?tab=design&item=${FLATS_ITEM}&studio=1`);
  // Первый заход собирает чанк холста на dev-сервере: на холодном это дольше обычных 5 с
  await expect(canvas(page)).toHaveAttribute('data-ready', 'true', { timeout: 20_000 });
  return calls;
}

async function center(el: Locator) {
  const b = (await el.boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}

async function pull(page: Page, el: Locator, dx: number, dy: number) {
  const { x, y } = await center(el);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, { steps: 8 });
  await page.mouse.up();
}

test.describe('кнопки вокруг макета', () => {
  test.skip(({ viewport }) => (viewport?.width ?? 1280) <= 760, 'На телефоне холст только для просмотра');

  test('макет выбран сразу; размер, поворот и отражение доходят до заказа, открытие не пишет', async ({ page }) => {
    const calls = await open(page);
    await expect(handle(page, 'Повернуть')).toBeVisible();
    await expect(page.getByRole('group', { name: 'Техника' })).toBeVisible();
    await page.waitForTimeout(1200);
    expect(prints(calls)).toEqual([]);

    await pull(page, handle(page, 'Изменить размер'), -40, -20);
    await expect.poll(() => prints(calls).at(-1)?.[0].width_mm).toBeLessThan(180);
    const sized = prints(calls).at(-1)![0];
    expect(sized.width_mm / sized.height_mm).toBeCloseTo(2, 1);
    expect(sized.layout!.x_mm).toBeCloseTo(377.6, 0);
    expect(sized.layout!.y_mm).toBeCloseTo(230, 0);

    // Протяжка на полкруга вниз: щелчок браузера после нее еще 90° не добавляет
    const [from, corner] = [await center(handle(page, 'Повернуть')), await center(handle(page, 'Отразить по горизонтали'))];
    const mid = { x: from.x, y: ((await center(handle(page, 'Удалить нанесение'))).y + corner.y) / 2 };
    await pull(page, handle(page, 'Повернуть'), mid.y - from.y, mid.y - from.y);
    await expect.poll(() => prints(calls).at(-1)?.[0].layout?.rotation_deg).toBe(90);

    await handle(page, 'Отразить по горизонтали').click();
    await expect.poll(() => prints(calls).at(-1)?.[0].layout?.flip_h).toBe(true);
  });

  test('строка нанесения в заказе открывает редактор, макет в нем уже выбран', async ({ page }) => {
    const calls: MockCall[] = [];
    await installSupabaseMock(page, { ...designExtras(), calls });
    await page.goto(`/sales/${FLATS_ORDER}?item=${FLATS_ITEM}&studio=1`);
    const section = page.locator('#item-sec-prints');
    await section.locator('> summary').click();
    await section.getByTitle('Открыть в редакторе').first().click();
    await expect(canvas(page)).toHaveAttribute('data-ready', 'true');
    await expect(handle(page, 'Повернуть')).toBeVisible();
    expect(prints(calls)).toEqual([]);
  });

  test('у центра макет прилипает к оси изделия', async ({ page }) => {
    const calls = await open(page);
    const [a, b] = [await center(handle(page, 'Копия на другое место')), await center(handle(page, 'Изменить размер'))];
    const art = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const drag = async (dx: number, dy: number) => {
      await page.mouse.move(art.x, art.y);
      await page.mouse.down();
      await page.mouse.move(art.x + dx / 2, art.y + dy, { steps: 4 });
      await page.mouse.move(art.x + dx, art.y + dy, { steps: 4 });
      await page.mouse.up();
    };
    // Макет стоит по центру: 3 px от оси — меньше порога магнита
    await drag(3, 60);
    await expect.poll(() => prints(calls).at(-1)?.[0].layout?.y_mm).toBeGreaterThan(250);
    const x = prints(calls).at(-1)![0].layout!.x_mm;
    await expect(page.getByRole('textbox', { name: 'От центра, мм (+ вправо)' })).toHaveValue('0');
    expect(x).toBeCloseTo(377.6, 0);
  });

  test('копия на спину и удаление с возвратом', async ({ page }) => {
    const calls = await open(page);
    await handle(page, 'Копия на другое место').click();
    await expect(page.getByRole('menuitem', { name: 'Спина' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('menu', { name: 'Копия на другое место' })).toHaveCount(0);
    await expect(handle(page, 'Копия на другое место')).toBeFocused();
    await page.keyboard.press('Enter');
    await page.getByRole('menuitem', { name: 'Спина' }).click();
    await expect(canvas(page)).toHaveAccessibleName(/вид спина$/);
    await expect.poll(() => prints(calls).at(-1)?.length).toBe(2);

    await handle(page, 'Удалить нанесение').click();
    await expect(page.getByText('Нанесение удалено.')).toBeVisible();
    await expect.poll(() => prints(calls).at(-1)?.length).toBe(1);
    await page.getByRole('button', { name: 'Вернуть', exact: true }).click();
    await expect.poll(() => prints(calls).at(-1)?.length).toBe(2);
    await expect(handle(page, 'Удалить нанесение')).toBeVisible();
  });

  test('колесо над кнопкой приближает холст; фон тянут — кнопки идут следом; крупный макет — кнопки на экране', async ({ page }) => {
    await open(page);
    const zoom = page.getByRole('group', { name: 'Масштаб холста' }).locator('output');
    const at = await center(handle(page, 'Повернуть'));
    await page.mouse.move(at.x, at.y);
    await page.mouse.wheel(0, -100);
    await expect(zoom).toHaveText('108 %');

    const box = (await canvas(page).boundingBox())!;
    const before = await center(handle(page, 'Повернуть'));
    await page.mouse.move(box.x + 30, box.y + box.height * 0.5);
    await page.mouse.down();
    await page.mouse.move(box.x + 70, box.y + box.height * 0.5 + 30, { steps: 5 });
    const during = await center(handle(page, 'Повернуть'));
    expect(during.x - before.x).toBeCloseTo(40, 0);
    expect(during.y - before.y).toBeCloseTo(30, 0);
    await page.mouse.up();

    const art = await center(handle(page, 'Повернуть'));
    await page.mouse.move(art.x, art.y + 60);
    for (let i = 0; i < 24; i += 1) await page.mouse.wheel(0, -100);
    for (const name of ['Повернуть', 'Копия на другое место', 'Удалить нанесение', 'Отразить по горизонтали', 'Изменить размер']) {
      const p = await center(handle(page, name));
      expect(p.x).toBeGreaterThan(box.x);
      expect(p.x).toBeLessThan(box.x + box.width);
      expect(p.y).toBeGreaterThan(box.y + 50);
      expect(p.y).toBeLessThan(box.y + box.height - 50);
    }
  });
});
