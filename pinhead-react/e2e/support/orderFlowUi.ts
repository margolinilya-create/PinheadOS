import { openInApp } from './orderMenu';
import { expect, type Page } from '@playwright/test';
import { installSupabaseMock, type MockCall, type MockExtras } from './mockSupabase';
import { MS, NOW, loginAs, newOrderGetsUuid, rpcCalls, settled, tzFixture } from './orderFlowFx';

/**
 * Шаги сквозного потока заказа по экранам (`order-flow.spec.ts`, веха 6+7,
 * задача 7): продавец собирает заказ и отправляет его в работу, МС открывает
 * «К запуску» из меню. Сеть — мок J (`mock/orderV4Rpc.ts`).
 */

export const CUSTOMER = 'ООО «Ромашка»';
export const TITLE = 'Футболки для фестиваля «Ёлка»';

/** Раздел вкладки «Изделие» (конструктор 10.12): заполненные свёрнуты — раскрыть, если закрыт */
export async function openSection(page: Page, title: string) {
  const section = page.locator('details').filter({ has: page.locator('summary', { hasText: title }) }).first();
  if (!(await section.evaluate((el) => (el as HTMLDetailsElement).open))) await section.locator('> summary').click();
}

/** «Новый заказ» из списка: окно с клиентом, затем выбор модели первого изделия */
export async function createOrder(page: Page, customer = CUSTOMER) {
  await page.getByRole('main').getByRole('button', { name: 'Новый заказ' }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Новый заказ' });
  await dialog.getByLabel('Клиент').fill(customer);
  await dialog.getByRole('button', { name: 'Создать и выбрать изделие' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.locator('#item-sec-model')).toHaveAttribute('open', '');
}

/** Образец палитры: на виду одна группа цветов, поэтому ищем по коду */
export async function pickColor(page: Page, name: string, code: string) {
  await page.getByLabel('Поиск цвета').fill(code);
  await page.getByRole('button', { name: `${name} (${code})`, exact: true }).click();
  await page.getByLabel('Поиск цвета').fill('');
}

/** Первое изделие нового заказа: футболка Free Fit, кулирка, чёрный, M 20 + L 10 */
export async function fillTee(page: Page) {
  await page.getByRole('button', { name: /^Футболка Free Fit T-/ }).click();
  await page.getByRole('button', { name: /^Кулирка 100% хб · 180 г\/м²/ }).first().click();
  await pickColor(page, 'Чёрный', '40-01');
  for (const [size, n] of [['M', 20], ['L', 10]] as const) {
    const input = page.getByRole('spinbutton', { name: `Размер ${size}`, exact: true });
    await input.fill(String(n));
    await input.blur();
  }
  await settled(page);
}

/** Файл фикстуры в «Загрузить логотип»; тип — по расширению имени, как у браузера */
export async function uploadLogo(page: Page, file: string) {
  const mimeType = file.endsWith('.svg') ? 'image/svg+xml' : 'image/png';
  await page.getByRole('region', { name: 'Логотипы' }).locator('input[type="file"]')
    .setInputFiles({ name: file, mimeType, buffer: tzFixture(file) });
}

/**
 * Логотип сценария: 600 × 300 px при 120 dpi = 127 × 64 мм (копия `logo.png` с другим
 * pHYs). У `logo.png` 300 dpi — 51 × 25 мм, меньше предела шелкографии (меньшая сторона
 * от 30 мм, веха 5в, Э1): отправку останавливает чек-лист
 */
export const FLOW_LOGO = 'logo-print.png';

// ─── Экран заказа: панели вместо вкладок ────────────────────────────────────

/** Панель поверх заказа: «Нанесения», «Заказ и клиент» */
export const panel = (page: Page, name: 'Нанесения' | 'Заказ и клиент') => page.getByRole('dialog', { name, exact: true });

/** Крестик панели; закрытая панель убирает `tab` из адреса */
export async function closePanel(page: Page, name: 'Нанесения' | 'Заказ и клиент') {
  await panel(page, name).getByRole('button', { name: 'Закрыть' }).click();
  await expect(panel(page, name)).toHaveCount(0);
  await expect(page).not.toHaveURL(/tab=(design|client)/);
}

/** Кнопки кадров превью (перед, спина) — вход в «Нанесения» */
export const viewTiles = (page: Page) => page.getByRole('region', { name: /^Превью: / })
  .getByRole('button', { name: /: (править, |поставить нанесение|посмотреть)/ });

/** «Нанесения» с готовым холстом */
export async function openDesign(page: Page) {
  if (!(await panel(page, 'Нанесения').isVisible())) await viewTiles(page).first().click();
  await expect(page).toHaveURL(/tab=design/);
  await expect(page.getByRole('application', { name: /^Холст/ })).toHaveAttribute('data-ready', 'true');
}

/** Плитки клиента и срока в шапке (только черновик) */
export const clientFacts = (page: Page) => page.getByRole('button', { name: /изменить клиента и сроки$/ });

/** «Заказ и клиент» из шапки */
export async function openClient(page: Page) {
  await clientFacts(page).click();
  await expect(page).toHaveURL(/tab=client/);
  await expect(panel(page, 'Заказ и клиент')).toBeVisible();
}

/** «Дополнительно» в панели клиента: название, Bitrix, скидка, упаковка */
export const openClientMore = (page: Page) => openSection(page, 'Дополнительно');

/** Клиент, название и срок в панели; панель закрывается «Готово» */
export async function fillClient(page: Page) {
  await openClient(page);
  await page.getByLabel('Компания или имя').fill(CUSTOMER);
  await openClientMore(page);
  await page.getByLabel('Название заказа').fill(TITLE);
  await page.getByLabel('Срок сдачи').fill('2026-11-20');
  await page.getByLabel('Телефон').fill('9990000000');
  await page.getByLabel('Почта').fill('client@example.com');
  await page.getByLabel('ИНН').fill('7700000000');
  await settled(page);
}

export async function doneClient(page: Page) {
  await panel(page, 'Заказ и клиент').getByRole('button', { name: 'Готово' }).click();
  await expect(panel(page, 'Заказ и клиент')).toHaveCount(0);
  await expect(page).not.toHaveURL(/tab=client/);
}

/** Карточка «Итог» справа: оплата, отправка, «Повторить заказ» */
export const orderTotal = (page: Page) => page.getByRole('complementary', { name: 'Итог заказа' });

/** «Из чего сложилась цена» свёрнуто — раскрыть */
export async function openBreakdown(page: Page) {
  const details = orderTotal(page).locator('details').filter({ has: page.locator('summary', { hasText: 'Из чего сложилась цена' }) });
  if (!(await details.evaluate((el) => (el as HTMLDetailsElement).open))) await details.locator('summary').click();
  return details;
}

/** Логотип в панели «Нанесения» (по умолчанию PNG) — ложится в зону «Грудь (перед)»; панель закрывается */
export async function placeLogo(page: Page, file = FLOW_LOGO) {
  await openDesign(page);
  await uploadLogo(page, file);
  const layers = page.getByRole('list', { name: 'Нанесения на виде' }).getByRole('listitem');
  await expect(layers).toHaveCount(1);
  await expect(layers.getByRole('button', { name: /^Нанесение 1, Грудь \(перед\)/ })).toBeVisible();
  await settled(page);
  await closePanel(page, 'Нанесения');
}

/** Новый заказ с изделием, открыта панель «Нанесения» с готовым холстом */
export async function buildOrderUntilDesign(page: Page, extra: MockExtras) {
  await page.clock.setFixedTime(new Date(NOW));
  await installSupabaseMock(page, extra);
  await newOrderGetsUuid(page);
  await page.goto('/sales?studio=1');
  await createOrder(page);
  await fillTee(page);
  await openDesign(page);
}

/** Продавец собирает заказ до готовности к отправке; `logo` — файл фикстуры логотипа */
export async function buildOrder(page: Page, extra: MockExtras, logo = FLOW_LOGO) {
  await buildOrderUntilDesign(page, extra);
  await placeLogo(page, logo);
  await fillClient(page);
  await doneClient(page);
}

/** «Предоплата 50 %» (dev-админ — руководство продаж, подтверждения нет) */
export async function markPrepaid(page: Page) {
  await page.getByRole('button', { name: 'Отметить предоплату 50\u00a0%' }).click();
  await expect(page.getByText(/^Предоплата получена/).first()).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Оплата', level: 2 })).toBeFocused();
}

/** Кнопка раздела «Отправить в работу» (кнопка шапки только ведёт сюда) */
export const sendButton = (page: Page) => page.locator('#send').getByRole('button', { name: 'Отправить в работу', exact: true });

/** Отправлен: фокус на заголовке «Итога», в шапке — флаг «правки закрыты» */
export async function expectSent(page: Page) {
  await expect(page.getByRole('heading', { level: 2, name: 'К запуску', exact: true })).toBeFocused();
  await expect(page.getByRole('status').filter({ hasText: /^Отправлен\s\d{1,2}\s[а-я]+, правки закрыты$/ })).toBeVisible();
}

/** «Отправить в работу» и итог «К запуску» */
export async function sendToWork(page: Page) {
  await expect(page.getByText('Чек-лист пройден. ТЗ соберётся в PDF при отправке.')).toBeVisible();
  await sendButton(page).click();
  await expectSent(page);
}

/** Путь PDF ТЗ позиции из последнего сохранения */
export function tzPathOf(calls: MockCall[]): string {
  const save = rpcCalls(calls, 'order_v4_save_full').at(-1)!.body as { p_order: { items: { tz_pdf_path: string }[] } };
  return save.p_order.items[0].tz_pdf_path;
}

/** Расчёт `layoutTz` той же модели, что у отправки (метрики шрифта PDF) — число страниц */
export async function expectedPages(page: Page, flats: unknown): Promise<number> {
  return page.evaluate(async (flatsCatalog) => {
    const { useSalesStore } = await import('/src/orderstudio/store/useSalesStore.ts');
    const { useStore } = await import('/src/store/useStore.ts');
    const { tzCatalogsOf } = await import('/src/orderstudio/tz/tzCatalogs.ts');
    const { tzGroups } = await import('/src/orderstudio/tz/model/tzGroups.ts');
    const { tzDocument } = await import('/src/orderstudio/tz/model/tzDocument.ts');
    const { layoutTz } = await import('/src/orderstudio/tz/model/layoutTz.ts');
    const { loadPdfFonts, newPdf } = await import('/src/orderstudio/design/export/pdfCore.ts');
    const { fontMeasure } = await import('/src/orderstudio/tz/pdf/drawBoxes.ts');
    const { APP_ORIGIN } = await import('/src/orderstudio/tz/appOrigin.ts');
    const order = useSalesStore.getState().current!;
    const catalogs = tzCatalogsOf(useStore.getState() as never, flatsCatalog as never);
    const pdf = await newPdf(await loadPdfFonts(), 'a4', 'portrait');
    const [group] = tzGroups(order);
    const doc = tzDocument(order, group, catalogs, { issuedOn: '2026-10-20', appOrigin: APP_ORIGIN });
    return layoutTz(doc, fontMeasure(pdf)).pages;
  }, flats);
}


/** Заказ продавца в `ready_to_launch`: сборка, предоплата, отправка */
export async function sentOrder(page: Page, extra: MockExtras, logo = FLOW_LOGO) {
  await buildOrder(page, extra, logo);
  await markPrepaid(page);
  await sendToWork(page);
}

/** Вход МС (профиль приложения и вызывающий мока) → список «К запуску» → строка → экран запуска */
export async function openLaunchAsMs(page: Page, extra: MockExtras, v4: MockExtras['v4'] = { caller: MS }) {
  extra.v4 = v4;
  await loginAs(page, { ...MS, ...(v4?.caller ?? {}) });
  await openInApp(page, '/sales?status=ready_to_launch&sort=due');
  await expect(page).toHaveURL(/status=ready_to_launch/);
  await page.getByRole('main').getByRole('link', { name: /PH-9001/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('К запуску: PH-9001');
}

export const launchButton = (page: Page) => page.getByRole('button', { name: 'Запустить в производство' });
