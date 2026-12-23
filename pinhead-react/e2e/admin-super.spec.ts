import { expect, test, type Page } from '@playwright/test';
import { DEV_PROFILES } from '../src/store/devProfiles';
import { installSupabaseMock } from './support/mockSupabase';

// Супер-администратор: кнопки админки повторяют `profiles_super_guard`; отказ сервера — supabase/probes/super_admin.sql

const LIVE = { approved: true, active: true };
const PEOPLE = [
  { id: 'p-super', name: 'Супер', email: 'super@pinhead.ru', role: 'admin', is_super: true, ...LIVE },
  { id: 'p-admin', name: 'Админ Анна', email: 'anna@pinhead.ru', role: 'admin', is_super: false, ...LIVE },
  { id: 'p-man', name: 'Менеджер Олег', email: 'oleg@pinhead.ru', role: 'manager', is_super: false, ...LIVE },
];

async function openUsers(page: Page, isSuper: boolean) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await installSupabaseMock(page, { profiles: PEOPLE });
  await page.goto('/admin');
  await expect(page.locator('main#main-content')).toBeAttached();
  await page.evaluate(async (user) => {
    const { useAuthStore } = await import('/src/store/useAuthStore.ts');
    useAuthStore.setState({ user, profileStatus: 'active' });
  }, { ...DEV_PROFILES.admin, is_super: isSuper });
  await expect(page.getByLabel('Роль Менеджер Олег', { exact: true })).toBeVisible();
}

test('обычный администратор ведёт сотрудников, но не администраторов', async ({ page }) => {
  await openUsers(page, false);

  await expect(page.getByLabel('Роль Менеджер Олег', { exact: true }).locator('option')).toHaveText(['Директор', 'РОП', 'Менеджер', 'Производство', 'Дизайнер']);
  await expect(page.getByRole('button', { name: 'Отключить Менеджер Олег' })).toBeVisible();

  await expect(page.getByLabel('Роль Админ Анна', { exact: true })).toBeDisabled();
  await expect(page.getByRole('button', { name: /Админ Анна/ })).toHaveCount(0);
  await expect(page.getByLabel('Роль Супер', { exact: true })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Отключить Супер' })).toHaveCount(0);
});

test('супер-администратор назначает и снимает администраторов, другого супера не трогает', async ({ page }) => {
  await openUsers(page, true);

  await expect(page.getByLabel('Роль Менеджер Олег', { exact: true }).locator('option').first()).toHaveText('Админ');
  await expect(page.getByLabel('Роль Админ Анна', { exact: true })).toBeEnabled();
  await expect(page.getByRole('button', { name: 'Отключить Админ Анна' })).toBeVisible();

  await expect(page.getByLabel('Роль Супер', { exact: true })).toBeDisabled();
  await expect(page.getByLabel('Роль Супер', { exact: true }).locator('option:checked')).toHaveText('Супер-админ');
  await expect(page.getByRole('button', { name: 'Отключить Супер' })).toHaveCount(0);
});
