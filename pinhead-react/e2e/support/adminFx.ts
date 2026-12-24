import { expect, type Page } from '@playwright/test';
import { DEV_PROFILES } from '../../src/store/devProfiles';
import { installSupabaseMock } from './mockSupabase';

export type Row = Record<string, unknown>;
const lastRead = new WeakMap<Page, number>();
/**
 * Экран закончил загрузку: секунду нет запросов к базе. В dev-режиме StrictMode грузит дважды, и второй запрос
 * бывает позже отказа на первый. Убрать сбой между ними — экран восстановится сам, и «Повторить» исчезнет до нажатия
 */
export const settled = (page: Page) => expect.poll(() => Date.now() - (lastRead.get(page) ?? 0)).toBeGreaterThan(1000);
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
export async function openAdmin(page: Page, { isSuper = true, role = 'admin', path = '/admin', fail = [] as string[], tables = {} as Record<string, Row[]>, mock = {} as Parameters<typeof installSupabaseMock>[1] } = {}) {
  const data: Record<string, Row[]> = { ...db(), ...tables };
  const writes: { table: string; method: string; body: Row }[] = [];
  const marks = data.profiles.map((p) => ({ ...p, is_sales: p.id === 'p-man', is_ms: p.id === 'p-ms' }));
  page.on('request', (r) => { if (r.url().includes('/rest/v1/')) lastRead.set(page, Date.now()); });
  await installSupabaseMock(page, { salesStaff: marks, ...mock });
  // `tables` — ещё таблицы с памятью; `fail` — `'GET erp_x'`, список живой: убрали строку — запрос снова проходит
  await page.route(new RegExp(`/rest/v1/(${Object.keys(data).join('|')})(\\?|$)`), async (route) => {
    const url = new URL(route.request().url());
    const table = url.pathname.split('/').pop() ?? '';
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
  // Без ожидания внутри: ответ асинхронного вызова браузер иногда теряет («Execution context was destroyed»)
  await page.evaluate(({ user, to }) => {
    void import('/src/store/useAuthStore.ts').then(({ useAuthStore }) => {
      useAuthStore.setState({ user, profileStatus: 'active' });
      history.pushState({}, '', to);
      dispatchEvent(new PopStateEvent('popstate'));
    });
  }, { user: { ...DEV_PROFILES.admin, id: 'me', role, is_super: isSuper }, to: path });
  await page.waitForURL((url) => url.pathname === path.split('?')[0]);
  return writes;
}

export const row = (page: Page, name: string) => page.getByRole('tabpanel').getByRole('button', { name: new RegExp(`^${name}`) });
export const panel = (page: Page, name: string) => page.getByRole('dialog', { name });

