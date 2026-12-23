import { expect, test, type Page } from '@playwright/test';
import { DEV_PROFILES } from '../src/store/devProfiles';
import { installSupabaseMock } from './support/mockSupabase';
import { axeSerious } from './support/orderCatalogFx';
import { smallTargets } from './support/orderFlowFx';
import { darkTheme } from './support/visualStudioFx';

// «Сотрудники и доступ» (`/admin`). Кто кого меняет, повторяет `profiles_super_guard`; отказ сервера — supabase/probes/super_admin.sql

type Row = Record<string, unknown>;
const LIVE = { approved: true, active: true, is_super: false };
const db = () => ({
  profiles: [
    { id: 'p-super', name: 'Супер Сергей', email: 'super@pinhead.ru', role: 'admin', ...LIVE, is_super: true },
    { id: 'p-admin', name: 'Админ Анна', email: 'anna@pinhead.ru', role: 'admin', ...LIVE },
    { id: 'p-man', name: 'Менеджер Олег', email: 'oleg@pinhead.ru', role: 'manager', ...LIVE },
    { id: 'p-ms', name: 'Ирина Запуск', email: 'irina@pinhead.ru', role: 'manager', ...LIVE },
    { id: 'p-new', name: 'Новенький Никита', email: 'nikita@pinhead.ru', role: 'manager', approved: false, active: true, is_super: false },
    { id: 'p-off', name: 'Бывший Борис', email: 'boris@pinhead.ru', role: 'designer', approved: false, active: false, is_super: false },
  ] as Row[],
  erp_employees: [
    { id: 'e-man', full_name: 'Менеджер Олег', role: 'pending', department_id: null, extra_department_ids: [], profile_id: 'p-man', notes: null, active: true },
    { id: 'e-ms', full_name: 'Ирина Запуск', role: 'manager', department_id: null, extra_department_ids: [], profile_id: 'p-ms', notes: null, active: true },
    { id: 'e-sew', full_name: 'Швея Вера', role: 'worker', department_id: 'dep-sewing', extra_department_ids: [], profile_id: null, notes: 'Вторая смена', active: true },
  ] as Row[],
  erp_invites: [
    { code: 'live-code', note: 'Гость Глеб', email: null, profile_role: 'manager', employee_role: 'pending', department_id: null, expires_at: '2099-12-27T10:00:00Z', used_at: null, revoked_at: null, created_at: '2026-12-24T10:00:00Z' },
    { code: 'old-code', note: 'Прошлая Полина', email: null, profile_role: 'designer', employee_role: 'pending', department_id: null, expires_at: '2020-01-01T10:00:00Z', used_at: null, revoked_at: null, created_at: '2019-12-24T10:00:00Z' },
  ] as Row[],
  erp_role_permissions: [] as Row[],
});

/** Таблицы админки с памятью: записанное видно и после перечитывания */
async function open(page: Page, { isSuper = true, role = 'admin', path = '/admin', fail = [] as string[] } = {}) {
  const data = db();
  const writes: { table: string; method: string; body: Row }[] = [];
  const marks = data.profiles.map((p) => ({ ...p, is_sales: p.id === 'p-man', is_ms: p.id === 'p-ms' }));
  await installSupabaseMock(page, { salesStaff: marks });
  await page.route(/\/rest\/v1\/(profiles|erp_employees|erp_invites|erp_role_permissions)\b/, async (route) => {
    const url = new URL(route.request().url());
    const table = url.pathname.split('/').pop() as keyof typeof data;
    const method = route.request().method();
    if (fail.includes(`${method} ${table}`)) return route.fulfill({ status: 500, json: { message: 'сбой', code: 'X' } });
    if (method === 'GET') return route.fulfill({ json: data[table] });
    const body = route.request().postDataJSON() as Row;
    writes.push({ table, method, body });
    if (method === 'POST') {
      const row = { id: `new-${writes.length}`, code: `code-${writes.length}`, active: true, used_at: null, revoked_at: null, ...body };
      data[table].push(row);
      return route.fulfill({ status: 201, json: [row] });
    }
    const [key, value] = [...url.searchParams].find(([, v]) => v.startsWith('eq.')) ?? [];
    const rows = data[table].filter((r) => key && r[key] === value?.slice(3));
    for (const r of rows) Object.assign(r, body);
    return route.fulfill({ json: rows });
  });
  await page.route('**/functions/v1/admin-users', async (route) => {
    const body = route.request().postDataJSON() as Row;
    writes.push({ table: 'admin-users', method: 'POST', body });
    if (body.action === 'create') {
      const row = { id: 'p-created', name: body.name, email: body.email, role: body.profile_role, ...LIVE };
      data.profiles.push(row);
      marks.push({ ...row, is_sales: false, is_ms: false });
    }
    if (body.action === 'delete') data.profiles = data.profiles.filter((p) => p.id !== body.user_id);
    return route.fulfill({ json: { id: 'p-created', ok: true } });
  });
  // Профиль подменяется до первого экрана: по нему решают, что показать
  await page.goto('/sales');
  await expect(page.locator('main#main-content')).toBeAttached();
  await page.evaluate(async ({ user, to }) => {
    const { useAuthStore } = await import('/src/store/useAuthStore.ts');
    useAuthStore.setState({ user, profileStatus: 'active' });
    history.pushState({}, '', to);
    dispatchEvent(new PopStateEvent('popstate'));
  }, { user: { ...DEV_PROFILES.admin, id: 'me', role, is_super: isSuper }, to: path });
  return writes;
}

const row = (page: Page, name: string) => page.getByRole('tabpanel').getByRole('button', { name: new RegExp(`^${name}`) });
const panel = (page: Page, name: string) => page.getByRole('dialog', { name });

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
  await page.getByRole('button', { name: 'Кто менял доступ' }).click();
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
  await page.keyboard.press('Escape');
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
