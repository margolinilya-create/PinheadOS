import { test, expect, type Page } from '@playwright/test';
import { installSupabaseMock, FX_CREATED, type MockCall } from './support/mockSupabase';
import { openOrderMenu } from './support/orderMenu';
import { draftOrder, hoodieItem, orderCatalogs } from './support/orderCatalogFx';

/**
 * Оболочка раздела ТЗ (Order Studio): сайдбар, «Заказы v4», старые адреса
 * и журнал мока (RPC и Storage). Dev-автологин — admin, сеть замокана.
 * Флаг раздела включается per-navigation: `?studio=1` (см. visual.spec.ts).
 */

const SALES_ROW = {
  id: 'sales-1',
  order_number: 'PH-9001',
  title: 'Худи для команды',
  customer: 'ООО Тест',
  status: 'draft',
  price_total: 12000,
  due_date: null,
  updated_at: FX_CREATED,
  schema_version: 4,
};

test('оболочка раздела ТЗ: сайдбар и список заказов', async ({ page }) => {
  await installSupabaseMock(page, { salesOrders: [SALES_ROW] });
  await page.goto('/sales?studio=1');
  await expect(page.getByRole('link', { name: /PH-9001/ })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Все заказы' })).toBeVisible();

  await openOrderMenu(page);
  const nav = page.getByRole('navigation', { name: 'Разделы' });
  await expect(nav.getByRole('link')).toHaveText([/^Оформление заказа/, 'Задачи разработки', 'Сотрудники и доступ']);
  await expect(nav.getByRole('link', { name: 'Оформление заказа' })).toHaveAttribute('aria-current', 'page');
});

test('меню сворачивается до значков и остаётся таким после перезагрузки', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) < 1025, 'на телефоне и планшете меню открывается поверх страницы');
  await installSupabaseMock(page, { salesOrders: [SALES_ROW] });
  await page.goto('/sales?studio=1');
  const width = async () => (await page.getByRole('main').boundingBox())!.width;
  const before = await width();
  await page.getByRole('button', { name: 'Свернуть меню' }).click();
  await expect.poll(width).toBeGreaterThan(before + 150);

  await page.reload();
  await expect(page.getByRole('button', { name: 'Развернуть меню' })).toBeVisible();
  // Значок без видимой подписи всё равно назван и ведёт в раздел
  await page.goto('/express');
  await page.getByRole('link', { name: 'Оформление заказа' }).click();
  await expect(page).toHaveURL(/\/sales$/);
});

test('/ и адреса скрытого «Производства» открывают список заказов', async ({ page }) => {
  await installSupabaseMock(page, { salesOrders: [SALES_ROW] });
  for (const path of ['/', '/board', '/queue/cutting', '/warehouse']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1, name: 'Все заказы' })).toBeVisible();
    await expect(page).toHaveURL(/\/sales$/);
  }
});

test('скрытый «Обзор» открывается по адресу и считает заказы', async ({ page }) => {
  await installSupabaseMock(page);
  await page.goto('/overview');
  // Шапка таблицы на телефоне скрыта, поэтому считаются строки заказов
  await expect(page.getByRole('table').locator('tbody tr')).toHaveCount(4);
});

test('«Сотрудники и доступ» открывает админку в этой же оболочке; F5 и прямая ссылка работают', async ({ page }) => {
  await installSupabaseMock(page, { salesOrders: [SALES_ROW] });
  await page.goto('/sales');
  await openOrderMenu(page);
  await page.getByRole('link', { name: 'Сотрудники и доступ' }).click();
  const users = page.getByRole('tab', { name: 'Люди' });
  await expect(users).toHaveAttribute('aria-selected', 'true');
  await expect(page).toHaveURL(/\/admin$/);

  await page.reload();
  await expect(users).toBeVisible();
  await expect(page.locator('#order-menu')).toBeAttached();

  await page.goto('/admin?tab=roles');
  await expect(page.getByRole('tab', { name: 'Права' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#order-menu').getByRole('link', { name: 'Сотрудники и доступ', includeHidden: true })).toHaveAttribute('aria-current', 'page');
});

test('счётчик в меню не закрывает название раздела', async ({ page }) => {
  await installSupabaseMock(page, { salesOrders: [draftOrder([hoodieItem()])] });
  await page.goto('/sales');
  await openOrderMenu(page);
  const link = page.locator('#order-menu').getByRole('link', { name: 'Оформление заказа' });
  const count = link.locator('span[aria-hidden="true"]');
  await expect(count).toHaveText('1');
  // Трёхзначное число — самый широкий счётчик, который должен поместиться
  const gap = await count.evaluate((el) => {
    el.textContent = '888';
    const text = document.createRange();
    text.selectNodeContents(el.previousElementSibling as Element);
    return el.getBoundingClientRect().left - text.getBoundingClientRect().right;
  });
  expect(gap).toBeGreaterThanOrEqual(0);
});

test('«Новый заказ»: до подтверждения окна черновика нет, двойное нажатие — один заказ', async ({ page }) => {
  const calls: MockCall[] = [];
  await installSupabaseMock(page, { salesOrders: [SALES_ROW], calls });
  await page.goto('/sales?studio=1');
  await expect(page.getByRole('link', { name: /PH-9001/ })).toBeVisible();

  // Кнопка в шапке списка: на телефоне меню свёрнуто, кнопку меню проверяет OrderLayout.test
  await page.getByRole('main').getByRole('button', { name: 'Новый заказ' }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Новый заказ' });
  const saves = () => calls.filter((c) => c.kind === 'rpc' && c.name === 'order_v4_save_full');
  await expect(dialog.getByLabel('Клиент')).toBeFocused();
  await dialog.getByLabel('Клиент').fill('ООО Ромашка');
  await dialog.getByRole('button', { name: 'Отмена' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL(/\/sales\?/);
  expect(saves()).toHaveLength(0);

  await page.getByRole('main').getByRole('button', { name: 'Новый заказ' }).first().click();
  // Прошлый ввод не остался; без клиента заказа нет
  await expect(dialog.getByLabel('Клиент')).toHaveValue('');
  await dialog.getByRole('button', { name: 'Создать и выбрать изделие' }).click();
  await expect(dialog.getByText('Укажите клиента')).toBeVisible();
  expect(saves()).toHaveLength(0);

  await dialog.getByLabel('Клиент').fill('ООО Ромашка');
  await dialog.getByLabel('Контактное лицо').fill('Анна');
  await dialog.getByRole('button', { name: 'Создать и выбрать изделие' }).dblclick();
  // Сразу выбор модели первого изделия
  await expect(page).toHaveURL(/\/sales\/mock-sales-1\?.*item=/);
  await expect(page.locator('#item-sec-model')).toHaveAttribute('open', '');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('ООО Ромашка');
  expect(saves()).toHaveLength(1);
});

test('мок пишет журнал RPC и Storage', async ({ page }) => {
  const calls: MockCall[] = [];
  await installSupabaseMock(page, { calls });
  await page.goto('/?studio=1');

  await page.evaluate(async () => {
    const { supabase } = await import('/src/lib/supabase.ts');
    await supabase.rpc('erp_create_order', { p: 1 });
    await supabase.storage.from('order-artworks').upload('t/a.txt', new Blob(['x']));
  });

  expect(calls).toContainEqual(expect.objectContaining({ kind: 'rpc', name: 'erp_create_order' }));
  expect(calls).toContainEqual(expect.objectContaining({ kind: 'storage', name: 'order-artworks/t/a.txt' }));
});

test('мок сохранения v4 отвечает как сервер миграции K (D — версия заказа): ревизия клиента 4 и версия заказа', async ({ page }) => {
  await installSupabaseMock(page, { salesOrders: [SALES_ROW] });
  await page.goto('/?studio=1');

  const r = await page.evaluate(async (created) => {
    const { saveSalesOrder } = await import('/src/orderstudio/api/salesOrders.ts');
    const noRev = await saveSalesOrder({ id: 'sales-1' });
    const rev3 = await saveSalesOrder({ id: 'sales-1', client_rev: 3, expected_updated_at: created });
    const first = await saveSalesOrder({ id: 'sales-1', client_rev: 4, expected_updated_at: created });
    const stale = await saveSalesOrder({ id: 'sales-1', client_rev: 4, expected_updated_at: created });
    const next = first.ok
      ? await saveSalesOrder({ id: 'sales-1', client_rev: 4, expected_updated_at: first.saved.updated_at })
      : null;
    const fresh = await saveSalesOrder({ id: null, client_rev: 4 });
    return { noRev, rev3, first, stale, next, fresh };
  }, FX_CREATED);

  expect(r.noRev).toEqual({ ok: false, kind: 'outdated', message: 'Вышло обновление — обновите страницу, правка не сохранена' });
  expect(r.rev3).toEqual(r.noRev);
  expect(r.first).toMatchObject({ ok: true, saved: { id: 'sales-1', order_number: 'PH-9001' } });
  expect(r.stale).toEqual({ ok: false, kind: 'conflict', message: 'Заказ изменён в другой вкладке — обновите страницу' });
  expect(r.next).toMatchObject({ ok: true });
  expect(r.fresh).toMatchObject({ ok: true, saved: { id: 'mock-sales-1' } });
});

test('мок Storage различает sign, list, move, copy и загрузку', async ({ page }) => {
  const calls: MockCall[] = [];
  await installSupabaseMock(page, { calls });
  await page.goto('/?studio=1');

  const r = await page.evaluate(async () => {
    const { supabase } = await import('/src/lib/supabase.ts');
    const b = supabase.storage.from('order-artworks');
    const one = await b.createSignedUrl('o1/a.png', 60);
    const many = await b.createSignedUrls(['o1/a.png', 'o1/b.png'], 60);
    const list = await b.list('o1');
    const move = await b.move('o1/a.png', 'o2/a.png');
    const copy = await b.copy('o1/b.png', 'o2/b.png');
    const up = await b.upload('o1/c.txt', new Blob(['x']));
    return {
      one: [one.data?.signedUrl, one.error?.message],
      many: many.data?.map((d) => [d.path, d.signedUrl, d.error]),
      list: [list.data, list.error?.message],
      move: move.error?.message ?? null,
      copy: copy.error?.message ?? null,
      up: up.error?.message ?? null,
    };
  });

  expect(r.one[0]).toContain('token=mock-signed');
  expect(r.one[1]).toBeUndefined();
  expect(r.many).toHaveLength(2);
  for (const [, url, err] of r.many ?? []) {
    expect(url).toContain('token=mock-signed');
    expect(err).toBeNull();
  }
  expect(r.list[0]).toEqual([]);
  expect(r.move).toBeNull();
  expect(r.copy).toBeNull();
  expect(r.up).toBeNull();

  const brief = calls.map((c) => [c.kind, c.name]);
  expect(brief).toEqual([
    ['storage-sign', 'order-artworks/o1/a.png'],
    ['storage-sign', 'order-artworks/o1/a.png'],
    ['storage-sign', 'order-artworks/o1/b.png'],
    ['storage-list', 'order-artworks/o1'],
    ['storage-move', 'order-artworks/o1/a.png->o2/a.png'],
    ['storage-copy', 'order-artworks/o1/b.png->o2/b.png'],
    ['storage', 'order-artworks/o1/c.txt'],
  ]);
});

test('старые адреса', async ({ page }) => {
  await installSupabaseMock(page);

  await page.goto('/orders?studio=1');
  await expect(page).toHaveURL(/\/sales(\?|$)/);

  await page.goto('/print?studio=1');
  await expect(page).toHaveURL(/\/sales(\?|$)/);
});

// ─── Выбор оболочки по профилю (веха 8, задача 5, К1) ───────────────────────
//
// Профиль вошедшего — подменой в сторе входа поверх dev-автологина (admin).
// Другой `id` — это «другой человек»: `ShellGate` (ключ `user.id`) выбирает
// оболочку заново по ТЕКУЩЕМУ адресу, ровно как после входа. До подмены
// профиля в dev-моке (`pinhead_dev_profile`, задача 9) F5 возвращает админа —
// поэтому после каждой перезагрузки профиль ставится снова.

const LIVE = { active: true, approved: true };
const SELLER = { id: 'e2e-seller', role: 'manager', name: 'Анна Продавец', is_sales: true, is_ms: false, ...LIVE };
const DESIGNER = { id: 'e2e-designer', role: 'designer', name: 'Дина Дизайнер', is_sales: false, is_ms: false, ...LIVE };
/** Меню раздела: на телефоне оно в разметке, но спрятано до нажатия «Меню» */
const ORDER_MENU = '#order-menu';
const ERP_HOME = 'Обзор производства';

/**
 * Войти «другим человеком» в этой вкладке (оболочка выбирается заново).
 * Сначала — дождаться оболочки: dev-автологин ставит админа ПОСЛЕ события
 * `load`, и ранняя подмена была бы им перезаписана
 */
async function signInAs(page: Page, profile: Record<string, unknown>) {
  await expect(page.locator('main#main-content')).toBeAttached();
  await page.evaluate(async (p) => {
    const { useAuthStore } = await import('/src/store/useAuthStore.ts');
    useAuthStore.setState({ user: { email: `${p.id}@pinhead.ru`, ...p }, profileStatus: 'active' });
  }, profile);
}

const storedChoice = (page: Page) => page.evaluate(() => localStorage.getItem('pinhead_feature_orderStudio'));

test.describe('выбор оболочки по профилю', () => {
  test('продавец: F5 на /sales/:id с записанным «0» остаётся в разделе', async ({ page }) => {
    await installSupabaseMock(page, { salesOrders: [SALES_ROW] });
    await page.addInitScript(() => localStorage.setItem('pinhead_feature_orderStudio', '0'));
    for (let i = 0; i < 2; i += 1) {
      if (i === 0) await page.goto('/sales/sales-1');
      else await page.reload();
      await signInAs(page, SELLER);
      await expect(page.locator(ORDER_MENU)).toBeAttached();
      await expect(page).toHaveURL(/\/sales\/sales-1/);
    }
  });

  test('дизайнер на /sales видит «Разделы закрыты»', async ({ page }) => {
    await installSupabaseMock(page);
    await page.goto('/sales');
    await signInAs(page, DESIGNER);
    await expect(page.getByRole('heading', { level: 1, name: 'Разделы закрыты' })).toBeVisible();
    expect(new URL(page.url()).pathname).toBe('/');
    expect(await storedChoice(page)).toBeNull();
  });

  test('admin: ?studio=0 — прежнее «Производство» на этот заход', async ({ page }) => {
    await installSupabaseMock(page);
    await page.goto('/?studio=0');
    await expect(page.getByRole('heading', { name: ERP_HOME })).toBeVisible();
    await expect(page.locator(ORDER_MENU)).toHaveCount(0);
  });

  test('refreshProfile того же человека на /sku оболочку не меняет', async ({ page }) => {
    await installSupabaseMock(page);
    await page.goto('/sku');
    await expect(page.locator(ORDER_MENU)).toBeAttached();
    await page.evaluate(async () => {
      const { useAuthStore } = await import('/src/store/useAuthStore.ts');
      const user = useAuthStore.getState().user;
      useAuthStore.setState({ checkingProfile: true });
      useAuthStore.setState({ checkingProfile: false, user: { ...user } });
    });
    await expect(page.locator(ORDER_MENU)).toBeAttached();
    await expect(page.getByRole('heading', { name: ERP_HOME })).toHaveCount(0);
  });

  test('выход стирает выбор раздела', async ({ page }) => {
    await installSupabaseMock(page);
    await page.goto('/sales');
    await page.evaluate(() => localStorage.setItem('pinhead_feature_orderStudio', '1'));
    await openOrderMenu(page);
    await page.getByRole('button', { name: /^Профиль/ }).click();
    await page.getByRole('menuitem', { name: 'Выйти' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Выйти' }).click();
    await expect.poll(() => storedChoice(page)).toBeNull();
  });
});

test.describe('оболочка на 375 px', () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test('«Итог» виден целиком при неразмещённом нанесении и пустом клиенте; шапка без переполнения', async ({ page }) => {
    const ORDER = '6f1c2d3e-0000-4000-8000-0000000005a1';
    const order = draftOrder(ORDER, [hoodieItem('6f1c2d3e-0000-4000-8000-0000000005a2', 'Чёрный (40-01)', [
      { id: '6f1c2d3e-0000-4000-8000-0000000005a3', method: 'dtf', zone: 'Спина', sort_order: 0 },
    ])]);
    await installSupabaseMock(page, { catalogs: orderCatalogs(), salesOrders: [{ ...order, customer: '' }] });
    await page.goto(`/sales/${ORDER}?tab=summary`);

    // Старый адрес «ТЗ и цена» ведёт к заголовку «Итога»
    const summary = page.locator('#wp-send-head');
    await expect(summary).toBeFocused();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Без клиента');
    await expect(page.getByRole('list', { name: 'Чек-лист отправки' }).getByRole('link', { name: /Укажите клиента/ })).toBeVisible();
    const total = await page.getByRole('complementary', { name: 'Итог заказа' }).boundingBox();
    expect(total).not.toBeNull();
    expect((total?.x ?? 0) + (total?.width ?? 0)).toBeLessThanOrEqual(375);

    const header = await page.locator('header').first().evaluate((h) => [h.scrollWidth, h.clientWidth]);
    expect(header[0]).toBeLessThanOrEqual(header[1]);
    const doc = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    expect(doc[0]).toBeLessThanOrEqual(doc[1]);
  });
});

/*
 * Прокручивается содержимое, а не страница. Невидимые подписи для читалок стоят `absolute`: без
 * позиции у блока прокрутки они растягивали документ, и под заказом открывалась пустая полоса.
 */
for (const width of [375, 1024, 1440]) {
  test(`длинный заказ на ${width} px: до конца листается содержимое, оболочка стоит на месте`, async ({ page }) => {
    const ORDER = '6f1c2d3e-0000-4000-8000-0000000005b1';
    const items = ['5b2', '5b3'].map((k, i) => ({ ...hoodieItem(`6f1c2d3e-0000-4000-8000-000000000${k}`, 'Чёрный (40-01)'), sort_order: i }));
    await page.setViewportSize({ width, height: 800 });
    await installSupabaseMock(page, { catalogs: orderCatalogs(), salesOrders: [draftOrder(ORDER, items)] });
    await page.goto(`/sales/${ORDER}`);
    await expect(page.getByRole('complementary', { name: 'Итог заказа' })).toBeVisible();

    await page.getByRole('main').hover();
    // «Готовность» догружается отдельно и удлиняет экран: листаем, пока не дойдём до настоящего конца
    await expect.poll(async () => {
      await page.mouse.wheel(0, 20000);
      return page.getByRole('main').evaluate((m) => m.scrollHeight - m.clientHeight - m.scrollTop);
    }).toBeLessThanOrEqual(1);
    await page.mouse.wheel(0, 20000);
    expect(await page.evaluate(() => [scrollY, document.documentElement.scrollHeight - innerHeight])).toEqual([0, 0]);
  });
}

for (const width of [375, 1440]) for (const view of ['Доска', 'Список']) {
  test(`сорок заказов на ${width} px, «${view}»: колесо доводит до последнего`, async ({ page }) => {
    const salesOrders = Array.from({ length: 40 }, (_, i) => ({ ...SALES_ROW, id: `sales-${i}`, order_number: `PH-${9000 + i}`, customer: `ООО Клиент ${i}` }));
    await page.setViewportSize({ width, height: 800 });
    await installSupabaseMock(page, { salesOrders });
    await page.goto('/sales?studio=1');
    await page.getByRole('button', { name: view, exact: true }).click();
    const orders = page.getByRole('main').getByRole('link', { name: /PH-90\d\d/ });
    await expect(orders).toHaveCount(40);

    await orders.first().hover();
    await page.mouse.wheel(0, 20000);
    await expect(orders.last()).toBeInViewport();
  });
}

for (const width of [481, 760, 1024]) {
  test(`шапка раздела на ${width} px без переполнения`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await installSupabaseMock(page, { salesOrders: [SALES_ROW] });
    await page.goto('/sales');
    await openOrderMenu(page);
    const btn = page.getByRole('link', { name: 'Оформление заказа' });
    await expect(btn).toBeVisible();
    const header = await page.locator('header').first().evaluate((h) => [h.scrollWidth, h.clientWidth]);
    expect(header[0]).toBeLessThanOrEqual(header[1]);
    const box = await btn.boundingBox();
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(width);
  });
}
