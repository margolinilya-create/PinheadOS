import { expect, test } from '@playwright/test';
import { openAdmin, panel, row } from './support/adminFx';
import { axeSerious } from './support/orderCatalogFx';
import { smallTargets } from './support/orderFlowFx';
import { darkTheme } from './support/visualStudioFx';

// «Сотрудники и доступ» (`/admin`). Кто кого меняет, повторяет `profiles_super_guard`; отказ сервера — supabase/probes/super_admin.sql

const open = openAdmin;

test('список: кто что видит, метки у исключений, поиск и фильтры', async ({ page }) => {
  await open(page);
  await expect(row(page, 'Менеджер Олег')).toContainText('Свои заказы');
  await expect(row(page, 'Супер Сергей')).toContainText('Супер-админ');
  await expect(row(page, 'Швея Вера')).toHaveCount(1);
  await expect(row(page, 'Швея Вера')).toContainText('Без входа');
  await expect(row(page, 'Бывший Борис')).toHaveCount(0);

  await page.getByRole('button', { name: /^Отключённые/ }).click();
  await expect(row(page, 'Бывший Борис')).toBeVisible();
  await page.getByRole('button', { name: /^Действующие/ }).click();
  await page.getByLabel('Найти сотрудника').fill('irina@');
  await expect(row(page, 'Ирина Запуск')).toBeVisible();
  await expect(row(page, 'Менеджер Олег')).toHaveCount(0);
  await page.getByLabel('Найти сотрудника').fill('нет такого');
  await expect(page.getByText('Никого не нашли')).toBeVisible();
});

test('обычный администратор ведёт сотрудников, но не администраторов', async ({ page }) => {
  await open(page, { isSuper: false });
  await row(page, 'Менеджер Олег').click();
  const oleg = panel(page, 'Менеджер Олег');
  await expect(oleg.getByLabel('Роль').locator('option')).toHaveText(['Директор', 'РОП', 'Менеджер', 'Производство', 'Дизайнер']);
  await expect(oleg.getByRole('button', { name: 'Ещё' })).toBeVisible();
  await oleg.getByRole('button', { name: 'Отмена' }).click();

  for (const [name, reason] of [['Админ Анна', 'Администраторами управляет супер-администратор'], ['Супер Сергей', 'Запись супер-администратора изменить нельзя']]) {
    await row(page, name).click();
    await expect(panel(page, name).getByLabel('Роль')).toBeDisabled();
    await expect(panel(page, name).getByText(reason)).toBeVisible();
    await expect(panel(page, name).getByLabel('Имя', { exact: true })).toBeDisabled();
    await expect(panel(page, name).getByRole('button', { name: 'Ещё' })).toHaveCount(0);
    await panel(page, name).getByRole('button', { name: 'Отмена' }).click();
    await expect(panel(page, name)).toHaveCount(0);
  }
});

test('супер-администратор назначает и снимает администраторов, другого супера не трогает', async ({ page }) => {
  const writes = await open(page);
  await row(page, 'Админ Анна').click();
  const anna = panel(page, 'Админ Анна');
  await expect(anna.getByLabel('Роль').locator('option').first()).toHaveText('Админ');
  await anna.getByLabel('Роль').selectOption('manager');
  await anna.getByRole('button', { name: 'Сохранить' }).click();
  await panel(page, 'Снять права администратора?').getByRole('button', { name: 'Снять' }).click();
  await expect(anna).toHaveCount(0);
  await expect.poll(() => writes).toEqual([{ table: 'profiles', method: 'PATCH', body: { role: 'manager' } }]);

  await row(page, 'Супер Сергей').click();
  await expect(panel(page, 'Супер Сергей').getByLabel('Роль')).toBeDisabled();
});

test('«Запускает» ставит должность МС: сначала должность, потом отметка', async ({ page }) => {
  const writes = await open(page);
  await row(page, 'Менеджер Олег').click();
  const oleg = panel(page, 'Менеджер Олег');
  await expect(oleg.getByRole('button', { name: 'Сохранить' })).toHaveAttribute('aria-disabled', 'true');
  await oleg.getByRole('switch', { name: 'Запускает в производство' }).click();
  await expect(oleg.getByText(/Должность станет/)).toBeVisible();
  await oleg.getByRole('button', { name: 'Сохранить' }).click();
  await expect(oleg).toHaveCount(0);
  await expect(row(page, 'Менеджер Олег')).toContainText('Свои заказы и запуск');
  await expect.poll(() => writes).toEqual([{ table: 'erp_employees', method: 'PATCH', body: { role: 'manager' } }]);
});

test('сбой записи оставляет введённое, закрытие спрашивает о несохранённом', async ({ page }) => {
  await open(page, { fail: ['PATCH profiles'] });
  await row(page, 'Ирина Запуск').click();
  const irina = panel(page, 'Ирина Запуск');
  await irina.getByLabel('Роль').selectOption('designer');
  await irina.getByRole('button', { name: 'Сохранить' }).click();
  await expect(page.getByText('Не удалось обновить пользователя')).toBeVisible();
  await expect(irina.getByLabel('Роль')).toHaveValue('designer');

  await irina.getByRole('button', { name: 'Отмена' }).click();
  const ask = panel(page, 'Сохранить изменения?');
  await ask.getByRole('button', { name: 'Вернуться' }).click();
  await expect(irina).toBeVisible();
  await irina.getByRole('button', { name: 'Отмена' }).click();
  await ask.getByRole('button', { name: 'Не сохранять' }).click();
  await expect(irina).toHaveCount(0);
});

test('заявка: отклонить с возвратом, открыть доступ', async ({ page }) => {
  const writes = await open(page);
  await page.getByRole('button', { name: 'Отклонить: Новенький Никита' }).click();
  await expect(page.getByRole('button', { name: 'Отклонить: Новенький Никита' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Вернуть', exact: true }).click();
  await page.getByRole('button', { name: 'Открыть доступ: Новенький Никита' }).click();
  const nikita = panel(page, 'Новенький Никита');
  await expect(nikita.getByRole('switch', { name: 'Ведёт заказы' })).toBeChecked();
  await nikita.getByRole('button', { name: 'Открыть доступ' }).click();
  await expect(row(page, 'Новенький Никита')).toContainText('Свои заказы');
  await expect(nikita).toHaveCount(0);
  await expect.poll(() => writes.map((w) => w.body)).toEqual([{ active: false, approved: false }, { active: true, approved: false }, { approved: true }]);
});

test('«Ещё»: новый пароль, отключить, удалить навсегда с проверкой почты', async ({ page }) => {
  const writes = await open(page);
  await row(page, 'Ирина Запуск').click();
  const irina = panel(page, 'Ирина Запуск');
  await irina.getByRole('button', { name: 'Ещё' }).click();
  await page.keyboard.press('Escape');
  await expect(irina).toBeVisible();
  await irina.getByRole('button', { name: 'Ещё' }).click();
  await page.getByRole('menuitem', { name: 'Задать новый пароль' }).click();
  const password = panel(page, 'Новый пароль');
  await password.getByRole('button', { name: 'Сохранить' }).click();
  await expect(password.getByLabel(/Пароль/)).toHaveAttribute('aria-invalid', 'true');
  await password.getByRole('button', { name: 'Придумать' }).click();
  await expect(password.getByLabel(/Пароль/)).toHaveValue(/^.{10}$/);
  await password.getByRole('button', { name: 'Сохранить' }).click();
  await expect(password).toHaveCount(0);

  await irina.getByRole('button', { name: 'Ещё' }).click();
  await page.getByRole('menuitem', { name: 'Удалить навсегда' }).click();
  const ask = panel(page, 'Удалить Ирина Запуск навсегда?');
  await ask.getByRole('textbox').fill('не та почта');
  await ask.getByRole('button', { name: 'Удалить навсегда' }).click();
  await expect(page.getByText(/Почта не.совпала/)).toBeVisible();
  await irina.getByRole('button', { name: 'Ещё' }).click();
  await page.getByRole('menuitem', { name: 'Удалить навсегда' }).click();
  await ask.getByRole('textbox').fill('irina@pinhead.ru');
  await ask.getByRole('button', { name: 'Удалить навсегда' }).click();
  await expect(row(page, 'Ирина Запуск')).toHaveCount(0);
  await expect.poll(() => writes.map((w) => w.body.action)).toEqual(['set_password', 'delete']);

  await row(page, 'Менеджер Олег').click();
  await panel(page, 'Менеджер Олег').getByRole('button', { name: 'Ещё' }).click();
  await page.getByRole('menuitem', { name: 'Отключить' }).click();
  await expect(row(page, 'Менеджер Олег')).toHaveCount(0);
  await page.getByRole('button', { name: /^Отключённые/ }).click();
  await row(page, 'Менеджер Олег').click();
  await panel(page, 'Менеджер Олег').getByRole('button', { name: 'Вернуть', exact: true }).click();
  await expect(panel(page, 'Менеджер Олег').getByRole('button', { name: 'Открыть доступ' })).toBeVisible();
});

test('добавить: ссылка, с паролем и без входа', async ({ page }) => {
  const writes = await open(page);
  const add = page.getByRole('button', { name: 'Добавить сотрудника' });
  await add.click();
  const form = panel(page, 'Новый сотрудник');
  await form.getByRole('button', { name: 'Создать ссылку' }).click();
  await expect(form.getByText('Укажите имя')).toBeVisible();
  await form.getByLabel('Имя', { exact: true }).fill('Лена');
  await form.getByLabel(/^Почта/).fill('oleg@pinhead.ru');
  await form.getByRole('button', { name: 'Создать ссылку' }).click();
  await expect(form.getByText(/такой почтой уже есть/)).toBeVisible();
  await form.getByLabel(/^Почта/).fill('');
  await form.getByRole('button', { name: 'Создать ссылку' }).click();
  await expect(panel(page, 'Ссылка готова').getByLabel('Ссылка')).toHaveValue(/\/join\?code=code-1$/);
  await panel(page, 'Ссылка готова').getByRole('button', { name: 'Готово' }).click();
  await expect(page.getByRole('button', { name: 'Скопировать ссылку: Лена' })).toBeVisible();
  await expect.poll(() => writes[0].body).toMatchObject({ note: 'Лена', email: null, profile_role: 'manager', employee_role: 'pending' });

  await add.click();
  await form.getByRole('button', { name: /паролем/ }).click();
  await form.getByLabel('Имя', { exact: true }).fill('Костя');
  await form.getByLabel(/^Почта/).fill('kostya@pinhead.ru');
  await form.getByRole('button', { name: 'Придумать' }).click();
  await form.getByRole('button', { name: 'Добавить' }).click();
  await expect(panel(page, 'Сотрудник добавлен')).toContainText('kostya@pinhead.ru');
  await expect(panel(page, 'Сотрудник добавлен').getByText(/заказам не.включился/)).toHaveCount(0);
  await panel(page, 'Сотрудник добавлен').getByRole('button', { name: 'Готово' }).click();
  await expect(row(page, 'Костя')).toContainText('Свои заказы');

  await add.click();
  await form.getByRole('button', { name: 'Без входа' }).click();
  await form.getByLabel('Имя', { exact: true }).fill('Швея Нина');
  await form.getByRole('button', { name: 'Отмена' }).click();
  await panel(page, 'Закрыть форму?').getByRole('button', { name: 'Продолжить' }).click();
  await form.getByRole('button', { name: 'Добавить' }).click();
  await expect(row(page, 'Швея Нина')).toBeVisible();
  await expect.poll(() => writes.at(-1)).toMatchObject({ table: 'erp_employees', body: { full_name: 'Швея Нина', role: 'worker' } });
});

test('приглашения: отозвать, показать прошлые', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Отозвать ссылку: Гость Глеб' }).click();
  await panel(page, 'Отозвать ссылку?').getByRole('button', { name: 'Отозвать' }).click();
  await expect(page.getByRole('button', { name: 'Отозвать ссылку: Гость Глеб' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Показать прошлые, 2' }).click();
  await expect(page.getByText('Срок вышел')).toBeVisible();
  await expect(page.getByText('Отозвана', { exact: true })).toBeVisible();
});

test('права: вопрос с именами, возврат, «Кому что можно»', async ({ page }) => {
  const writes = await open(page, { path: '/admin?tab=roles' });
  await expect(page.getByRole('tab', { name: 'Права' })).toHaveAttribute('aria-selected', 'true');
  // На телефоне вместо списка слева — выбор из поля
  const narrow = (page.viewportSize()?.width ?? 0) <= 760;
  if (narrow) await page.getByLabel('Должность').selectOption('manager');
  else await page.getByRole('navigation', { name: 'Должности' }).getByRole('button', { name: /^МС/ }).click();
  const tz = page.getByRole('tabpanel').getByRole('switch').nth(1);
  await expect(tz).toBeChecked();
  await tz.click();
  const ask = panel(page, 'Выключить право?');
  await expect(ask).toContainText('Ирина Запуск');
  await ask.getByRole('button', { name: 'Отмена' }).click();
  await expect(tz).toBeChecked();
  await tz.click();
  await ask.getByRole('button', { name: 'Выключить' }).click();
  await expect(tz).not.toBeChecked();
  await expect(page.getByText('Изменено')).toBeVisible();
  await page.getByRole('button', { name: 'Вернуть стандартные' }).click();
  await panel(page, 'Вернуть стандартные права?').getByRole('button', { name: 'Вернуть', exact: true }).click();
  await expect(tz).toBeChecked();
  await expect.poll(() => writes.map((w) => w.body)).toEqual([
    { role: 'manager', permission: 'tz.manage', allowed: false }, { role: 'manager', permission: 'tz.manage', allowed: true },
  ]);

  await page.getByRole('button', { name: 'Кому что можно' }).click();
  await expect(page.getByRole('tabpanel').getByText('Ирина Запуск')).toBeVisible();
});

test('права не загрузились — отказ с повтором, а не стандартный набор', async ({ page }) => {
  await open(page, { path: '/admin?tab=roles', fail: ['GET erp_role_permissions'] });
  await expect(page.getByText('Права не загрузились')).toBeVisible();
  await expect(page.getByRole('tabpanel').getByRole('switch')).toHaveCount(0);
});

test('директор включает заказы, остальное меняет администратор', async ({ page }) => {
  await open(page, { role: 'director', isSuper: false });
  await row(page, 'Менеджер Олег').click();
  const oleg = panel(page, 'Менеджер Олег');
  await expect(oleg.getByLabel('Роль')).toBeDisabled();
  await expect(oleg.getByRole('switch', { name: 'Ведёт заказы' })).toBeEnabled();
  await expect(oleg.getByRole('button', { name: 'Ещё' })).toHaveCount(0);
  await oleg.getByRole('button', { name: 'Отмена' }).click();
  await page.getByRole('tab', { name: 'Права' }).click();
  await expect(page.getByText('Права меняет администратор.')).toBeVisible();
  await expect(page.getByRole('tabpanel').getByRole('switch').first()).toBeDisabled();
});

test('вкладки и прежние экраны: стрелки, адрес, участки, журнал', async ({ page }) => {
  await open(page);
  await page.getByRole('tab', { name: 'Люди' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Права' })).toBeFocused();
  await page.getByRole('tab', { name: 'Производство' }).click();
  await expect(page).toHaveURL(/tab=depts/);
  await expect(page.getByRole('tabpanel').getByText('Швейный').first()).toBeVisible();
  for (const part of ['Мощность', 'Справочники', 'Проверки', 'Аналитика', 'Модели']) {
    await page.getByRole('group', { name: 'Производство' }).getByRole('button', { name: part }).click();
    await expect(page.getByRole('tabpanel').getByText(/Раздел «Производство» пока закрыт/)).toBeVisible();
    await expect(page.getByText('Что-то пошло не так')).toHaveCount(0);
  }
  await page.getByRole('tab', { name: 'Журнал' }).click();
  await page.getByRole('button', { name: 'Отметки продаж' }).click();
  await expect(page).toHaveURL(/tab=access/);
  await page.getByRole('button', { name: 'Старые заказы' }).click();
  await expect(page).toHaveURL(/tab=studio/);
});

test('меню профиля: тема, пароль, сообщение о проблеме, выход с вопросом', async ({ page }) => {
  await open(page);
  const card = page.getByRole('button', { name: 'Профиль: Dev Mode' });
  if ((page.viewportSize()?.width ?? 0) <= 1024) await page.getByRole('button', { name: 'Меню' }).click();
  await card.click();
  await page.getByRole('menuitemradio', { name: 'Тёмная' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('menuitem', { name: 'Сменить пароль' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(card).toBeFocused();
  await card.click();
  await page.getByRole('menuitem', { name: /Сообщить/ }).click();
  await expect(panel(page, 'Сообщить о проблеме')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(card).toBeFocused();
  await card.click();
  await page.getByRole('menuitem', { name: 'Выйти' }).click();
  await expect(panel(page, 'Выйти из системы?')).toBeVisible();
});

test.describe('доступность', () => {
  test.use({ hasTouch: true });
  test.beforeEach(() => test.skip(test.info().project.name !== 'desktop', 'Ширины задаются в тесте — один проект'));

  for (const theme of ['light', 'dark'] as const) {
    test(`axe, ширина страницы и цели ≥ 44 px, тема ${theme}`, async ({ page }) => {
      test.slow();
      if (theme === 'dark') await darkTheme(page);
      await open(page);
      const check = async (what: string) => {
        for (const width of [375, 768, 1280]) {
          await page.setViewportSize({ width, height: 900 });
          expect(await axeSerious(page), `${what}, ${width} px`).toEqual([]);
          expect(await smallTargets(page), `${what}, ${width} px`).toEqual([]);
          expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${what}, ${width} px`).toBeLessThanOrEqual(0);
        }
      };
      await expect(row(page, 'Менеджер Олег')).toBeVisible();
      await check('Люди');
      await row(page, 'Менеджер Олег').click();
      const oleg = panel(page, 'Менеджер Олег');
      await expect(oleg).toBeVisible();
      await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => null))));
      expect(await axeSerious(page, '[role="dialog"]')).toEqual([]);
      await page.keyboard.press('Escape');
      await expect(oleg).toHaveCount(0);
      await page.getByRole('tab', { name: 'Права' }).click();
      await expect(page.getByRole('switch').first()).toBeVisible();
      await check('Права');
    });
  }
});

test('удаление не прошло: причина на экране, человек остаётся; остановка на полпути видна в панели', async ({ page }) => {
  await open(page);
  const reason = 'За человеком числятся: сообщения в чате. Отключите доступ: история сохранится, войти он не сможет.';
  let reply = { status: 409, json: { error: reason } };
  await page.route('**/functions/v1/admin-users', (route) => route.fulfill(reply));
  const remove = async () => {
    await panel(page, 'Ирина Запуск').getByRole('button', { name: 'Ещё' }).click();
    await page.getByRole('menuitem', { name: 'Удалить навсегда' }).click();
    const ask = panel(page, 'Удалить Ирина Запуск навсегда?');
    await ask.getByRole('textbox').fill('irina@pinhead.ru');
    await ask.getByRole('button', { name: 'Удалить навсегда' }).click();
  };

  await row(page, 'Ирина Запуск').click();
  await remove();
  await expect(page.getByText(reason)).toBeVisible();
  await expect(panel(page, 'Ирина Запуск').getByRole('button', { name: 'Сохранить' })).toBeVisible();
  await expect(row(page, 'Ирина Запуск')).toHaveCount(1);

  // Сервер закрыл вход, но дальше не прошёл
  reply = { status: 500, json: { error: 'Не удалось удалить профиль. Удаление не закончено, но вход уже закрыт.' } };
  await page.route('**/rest/v1/profiles?*', (route) => route.fulfill({
    json: [{ id: 'p-ms', name: 'Ирина Запуск', email: 'irina@pinhead.ru', role: 'manager', approved: false, active: false, is_super: false }],
  }));
  await remove();
  await expect(page.getByText(/вход уже закрыт/)).toBeVisible();
  await expect(panel(page, 'Ирина Запуск').getByText('Сотрудник отключён')).toBeVisible();
});
