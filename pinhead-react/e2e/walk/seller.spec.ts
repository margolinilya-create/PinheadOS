import { test, expect, type Page } from '@playwright/test';
import { installSupabaseMock, type MockCall } from '../support/mockSupabase';
import { NOW, flowMock, newOrderGetsUuid, rpcCalls, settled } from '../support/orderFlowFx';
import {
  CUSTOMER, addTee, doneClient, fillClient, markPrepaid, panel, placeLogo, sendToWork, viewTiles,
} from '../support/orderFlowUi';
import { asProfile, callerOf, enterOrders, inOrderSection, ORDER_NAV, walkLog } from './walkFx';

/**
 * Смена ПРОДАВЦА (веха 8, задача 9; сценарий 1 обхода T10). Входит — попадает
 * в «Оформление заказа»; новый заказ; изделие, цвет, размеры; логотип на холсте;
 * клиент и «Комментарий к заказу и упаковке»; «Итог» — чек-лист ведёт к пропускам;
 * «Отправить в работу»; F5 на заказе; «Производство», затем `/` — снова раздел; выход.
 */

// Смена собирает заказ на холсте «Дизайн» и идёт по боковому меню — это десктоп;
// 375 px агент `pinhead-qa` проходит руками (К12), CI гоняет `@walk` только на desktop
test.beforeEach(() => test.skip(test.info().project.name !== 'desktop', 'Смена на десктопе; 375 px — обход агентом'));

/** Шаги 1–6: вход, новый заказ, изделие, чек-лист, клиент, холст */
async function sellerBuildsOrder(page: Page, calls: MockCall[]) {
  const extra = flowMock(calls, { v4: { caller: callerOf('seller') } });
  await page.clock.setFixedTime(new Date(NOW));
  await asProfile(page, 'seller');
  await installSupabaseMock(page, extra);
  await newOrderGetsUuid(page);
  const shot = walkLog(page, 'seller');

  // 1. Вход: раздел заказа, «Мои заказы», следующее действие — «Новый заказ»
  await enterOrders(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Мои заказы' })).toBeVisible();
  const newOrder = page.getByRole('main').getByRole('button', { name: 'Новый заказ' }).first();
  await expect(newOrder).toBeVisible();
  await shot('vhod');

  // 2. Новый заказ → рабочее место, следующее действие — «Добавить изделие»
  await newOrder.click();
  await expect(page).toHaveURL(/\/sales\/[^/?]+/);
  await expect(page.getByRole('button', { name: 'Добавить изделие' })).toBeVisible();
  await shot('novyi-zakaz');

  // 3. Изделие, цвет, размеры — следующее действие: нанесение в превью
  await addTee(page);
  await expect(viewTiles(page).first()).toBeVisible();
  await shot('izdelie');

  // 4. «Итог» до клиента: чек-лист называет пропуск и ведёт в «Заказ и клиент»
  const checklist = page.getByRole('list', { name: 'Чек-лист отправки' });
  await expect(checklist).toBeVisible();
  await shot('chek-list-propuski');
  await checklist.getByRole('link', { name: /Укажите клиента/ }).click();
  await expect(page).toHaveURL(/tab=client/);
  await expect(panel(page, 'Заказ и клиент').getByLabel('Компания или имя')).toBeVisible();
  await doneClient(page);

  // 5. Клиент, срок, «Комментарий к заказу и упаковке» — подсказка говорит, куда он попадёт
  await fillClient(page);
  const notes = page.getByLabel('Комментарий к заказу и упаковке');
  await expect(notes).toBeVisible();
  await expect(page.getByText('Попадёт в ТЗ, в блок «Общее». Видят все цеха')).toBeVisible();
  await notes.fill('Упаковать по размерам, бирки не срезать');
  await settled(page);
  await shot('klient');
  await doneClient(page);

  // 6. Логотип в панели «Нанесения» — ложится в зону «Грудь (перед)»
  await placeLogo(page);
  await shot('dizain');
  return shot;
}

test('@walk продавец: от входа до отправки в работу и выхода', async ({ page }) => {
  test.setTimeout(180_000);
  const calls: MockCall[] = [];
  const shot = await sellerBuildsOrder(page, calls);

  // Без F5: у нового заказа автор известен сразу (находка обхода W1, задача 11)
  await expect(page.getByRole('button', { name: 'Отметить предоплату 50\u00a0%' })).toBeVisible();

  // 7. «Итог»: предоплата (автор отмечает сам), чек-лист пройден, «Отправить в работу»
  await markPrepaid(page);
  await sendToWork(page);
  expect(rpcCalls(calls, 'order_v4_transition').map((c) => (c.body as { p_to: string }).p_to)).toEqual(['ready_to_launch']);
  await shot('otpravlen');

  // 8. F5 на заказе: тот же адрес, тот же заказ, правка закрыта
  const url = page.url();
  await page.reload();
  await expect(page).toHaveURL(url);
  await inOrderSection(page);
  await expect(page.getByRole('heading', { level: 1 })).toContainText(CUSTOMER);
  await expect(page.getByRole('heading', { level: 2, name: 'Готов к запуску', exact: true })).toBeVisible();
  await shot('f5');

  // 9. В меню один раздел; «Производство» скрыто, его адрес ведёт в заказы
  await expect(page.getByRole('navigation', { name: ORDER_NAV }).getByRole('link')).toHaveText([/^Оформление заказа/]);
  await page.goto('/board?studio=0');
  await expect(page).toHaveURL(/\/sales$/);
  await inOrderSection(page);
  await shot('board');

  // 10. Выход — с подтверждением, дальше форма входа
  await page.getByRole('button', { name: /^Профиль/ }).click();
  await page.getByRole('menuitem', { name: 'Выйти' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Выйти' }).click();
  await expect(page.getByRole('button', { name: /Войти/ })).toBeVisible();
  await shot('vyhod');
});

test('@walk продавец W1: автор нового заказа отмечает оплату и отправляет без F5', async ({ page }) => {
  test.setTimeout(180_000);
  const calls: MockCall[] = [];
  await sellerBuildsOrder(page, calls);
  await expect(page.getByRole('button', { name: 'Отметить предоплату 50\u00a0%' })).toBeVisible();
  await markPrepaid(page);
  await sendToWork(page);
  expect(rpcCalls(calls, 'order_v4_transition').map((c) => (c.body as { p_to: string }).p_to)).toEqual(['ready_to_launch']);
});
