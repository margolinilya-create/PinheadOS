import { expect, test, type Page } from '@playwright/test';
import { openAdmin, panel, row, settled } from './support/adminFx';
import { axeSerious } from './support/orderCatalogFx';
import { smallTargets } from './support/orderFlowFx';
import { darkTheme } from './support/visualStudioFx';

// «Сотрудники и доступ», «Производство», «Модели». «Нет цены» решает прайс мока: в нём HOOD-320 и TEE-190

const NONE = { category: null, description: null, fit: null, pattern_tech_name: null, pattern_version: null, price_min: null, price_max: null };
const cards = () => [
  { id: 'sku-a', code: 'HOOD-320', name: 'Худи оверсайз 320', status: 'active', card_version: 3, ...NONE, category: 'hoodies', pattern_tech_name: 'HD-320-OS', price_min: 2400, price_max: 3100 },
  { id: 'sku-b', code: 'TEE-190', name: 'Футболка 190', status: 'draft', card_version: 1, ...NONE, category: 'старая-категория' },
  { id: 'sku-c', code: 'BOMB-01', name: 'Бомбер классический', status: 'archived', card_version: 1, ...NONE },
];
const history = { id: 'v3', card_id: 'sku-a', version: 3, changed_fields: ['name', 'price_min'], created_at: '2026-12-20T10:00:00Z' };
const open = (page: Page, opts: Parameters<typeof openAdmin>[1] = {}) => openAdmin(page, {
  path: '/admin?tab=sku', ...opts, tables: { erp_sku_cards: cards(), erp_sku_card_versions: [history], erp_sku_card_files: [], ...opts.tables },
});

test('список: поиск, статус в адресе, «нет цены»', async ({ page }) => {
  await open(page);
  await expect(row(page, 'Бомбер')).toContainText('Нет цены');
  await expect(row(page, 'Худи')).not.toContainText('Нет цены');
  await page.getByLabel('Найти модель').fill('hd-320');
  await expect(row(page, 'Худи')).toBeVisible();
  await expect(row(page, 'Футболка')).toHaveCount(0);
  await page.getByRole('group', { name: 'Какие модели показать' }).getByRole('button', { name: /^В архиве/ }).click();
  await expect(page).toHaveURL(/status=archived/);
  await page.getByRole('button', { name: 'Показать все' }).click();
  await expect(row(page, 'Футболка')).toBeVisible();
});

test('карточка: прежняя ссылка, ошибка цены, пишется только изменённое, сбой оставляет введённое', async ({ page }) => {
  const fail = ['PATCH erp_sku_cards'];
  const writes = await open(page, { path: '/sku-card/sku-b', fail });
  await expect(page).toHaveURL(/\/admin\?tab=sku&card=sku-b/);
  const card = panel(page, 'Футболка 190');
  await expect(card.getByLabel('Категория')).toHaveValue('старая-категория');
  await card.getByLabel('Цена от, ₽').fill('900');
  await card.getByLabel('Цена до, ₽').fill('500');
  await card.getByRole('button', { name: 'Сохранить' }).click();
  await expect(card.getByLabel('Цена до, ₽')).toBeFocused();
  await card.getByLabel('Цена до, ₽').fill('1200');
  await card.getByRole('button', { name: 'Сохранить' }).click();
  // Сбой 500 стор повторяет сам, отказ виден не сразу
  await expect(page.getByText(/сохранить карточку модели/)).toBeVisible({ timeout: 15_000 });
  await expect(card.getByLabel('Цена до, ₽')).toHaveValue('1200');
  await expect(card.getByRole('button', { name: 'Сохранить' })).toBeFocused();
  fail.length = 0;
  await card.getByRole('button', { name: 'Сохранить' }).click();
  await expect(card).toHaveCount(0);
  await expect(page).not.toHaveURL(/card=/);
  await expect.poll(() => writes.filter((w) => w.table === 'erp_sku_cards').map((w) => w.body)).toEqual([{ price_min: 900, price_max: 1200 }]);
});

test('карточку поправил другой человек: форма берёт свежее, сохранение его правку не затирает', async ({ page }) => {
  const writes = await open(page);
  await expect(row(page, 'Худи')).toBeVisible();
  // Список прочитан раньше чужой правки, карточка при открытии — позже; ответ держим, чтобы успеть начать свою
  let answer = () => {};
  const held = new Promise<void>((resolve) => { answer = resolve; });
  await page.route(/\/rest\/v1\/erp_sku_cards\?.*id=eq\.sku-a/, async (route) => {
    if (route.request().method() !== 'GET') return route.fallback();
    await held;
    const fresh = { ...cards()[0], card_version: 4, fit: 'Свободный', price_max: 3500 };
    return route.fulfill({ json: route.request().headers().accept?.includes('vnd.pgrst.object') ? fresh : [fresh] });
  });
  await row(page, 'Худи').click();
  const card = panel(page, 'Худи оверсайз 320');
  await card.getByLabel('Описание').last().fill('Плотный футер');
  answer();
  await expect(card.getByLabel('Крой')).toHaveValue('Свободный');
  await expect(card.getByLabel('Цена до, ₽')).toHaveValue('3500');
  await expect(card.getByLabel('Описание').last()).toHaveValue('Плотный футер');
  await card.getByRole('button', { name: 'Сохранить' }).click();
  await expect(card).toHaveCount(0);
  await expect.poll(() => writes.filter((w) => w.table === 'erp_sku_cards').map((w) => w.body)).toEqual([{ description: 'Плотный футер' }]);
});

test('выпустить, убрать в архив, история и заказы со сбоем', async ({ page }) => {
  const writes = await open(page);
  await row(page, 'Футболка').click();
  await panel(page, 'Футболка 190').getByRole('button', { name: /Выпустить/ }).click();
  await panel(page, 'Выпустить в работу?').getByRole('button', { name: 'Выпустить' }).click();
  await expect(panel(page, 'Футболка 190').getByText('Требует заполнения')).toHaveCount(0);
  await panel(page, 'Футболка 190').getByRole('button', { name: 'Ещё' }).click();
  await page.getByRole('menuitem', { name: 'В архив' }).click();
  await panel(page, 'Убрать в архив?').getByRole('button', { name: 'В архив' }).click();
  await expect(panel(page, 'Футболка 190').getByText('В архиве')).toBeVisible();
  await expect.poll(() => writes.filter((w) => w.table === 'erp_sku_cards').map((w) => w.body)).toEqual([{ status: 'active' }, { status: 'archived' }]);
  await panel(page, 'Футболка 190').getByRole('button', { name: 'Закрыть' }).first().click();

  let ok = false;
  await page.route('**/rest/v1/rpc/erp_sku_card_stats', (route) => (ok
    ? route.fulfill({ json: { orders: 2, qty: 1500, last_order_at: '2026-12-01T10:00:00Z' } })
    : route.fulfill({ status: 400, json: { message: 'сбой', code: 'X' } })));
  await row(page, 'Худи').click();
  const hoodie = panel(page, 'Худи оверсайз 320');
  await hoodie.getByRole('tab', { name: 'История' }).click();
  await expect(hoodie.getByRole('tabpanel')).toContainText('Версия 3');
  await page.keyboard.press('ArrowLeft');
  await expect(hoodie.getByRole('tab', { name: 'Заказы' })).toBeFocused();
  await expect(hoodie.getByText('Не удалось загрузить заказы модели')).toBeVisible();
  ok = true;
  await hoodie.getByRole('button', { name: 'Повторить' }).click();
  await expect(hoodie.getByRole('definition').nth(1)).toHaveText(/1.500/);
});

test('новая модель: повтор артикула, черновик, сразу открыта карточка', async ({ page }) => {
  const writes = await open(page);
  await page.getByRole('button', { name: 'Добавить модель' }).click();
  const form = panel(page, 'Новая модель');
  await form.getByLabel('Артикул').fill('tee-190');
  await form.getByLabel('Название').fill('Лонгслив');
  await form.getByRole('button', { name: 'Добавить', exact: true }).click();
  await expect(form.getByLabel('Артикул')).toBeFocused();
  await form.getByLabel('Артикул').fill('LONG-01');
  await form.getByRole('button', { name: 'Добавить', exact: true }).click();
  await expect(panel(page, 'Лонгслив')).toBeVisible();
  await expect.poll(() => writes.at(-1)?.body).toMatchObject({ code: 'LONG-01', name: 'Лонгслив' });
});

test('не загрузились: отказ с повтором; чужая ссылка — модель не нашлась', async ({ page }) => {
  const fail = ['GET erp_sku_cards'];
  await open(page, { fail, path: '/admin?tab=sku&card=нет-такой' });
  await expect(page.getByText('Не удалось загрузить модели')).toBeVisible();
  await settled(page);
  fail.length = 0;
  await page.getByRole('button', { name: 'Повторить' }).click();
  await panel(page, 'Модель не нашлась').getByRole('button', { name: 'Закрыть' }).last().click();
  await expect(row(page, 'Худи')).toBeVisible();
});

test.describe('доступность', () => {
  test.use({ hasTouch: true });
  test.beforeEach(() => test.skip(test.info().project.name !== 'desktop', 'Ширины задаются в тесте — один проект'));
  for (const theme of ['light', 'dark'] as const) {
    test(`axe, ширина и цели ≥ 44 px, тема ${theme}`, async ({ page }) => {
      test.slow();
      if (theme === 'dark') await darkTheme(page);
      await open(page);
      await expect(row(page, 'Худи')).toBeVisible();
      for (const opened of [false, true]) {
        if (opened) {
          await row(page, 'Бомбер').click();
          await expect(page.getByRole('dialog')).toBeVisible();
          await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => null))));
        }
        for (const width of [375, 1280]) {
          await page.setViewportSize({ width, height: 900 });
          expect(await axeSerious(page, opened ? '[role="dialog"]' : undefined), `${width}`).toEqual([]);
          expect(await smallTargets(page), `${width}`).toEqual([]);
          expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${width}`).toBeLessThanOrEqual(0);
          if (process.env.SHOTS_DIR) await page.screenshot({ path: `${process.env.SHOTS_DIR}/models-${opened ? 'panel' : 'list'}-${width}-${theme}.png` });
        }
      }
    });
  }
});
