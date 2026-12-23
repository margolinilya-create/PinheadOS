import { test, expect } from '@playwright/test';
import { installSupabaseMock } from '../support/mockSupabase';
import { asProfile, ORDER_NAV, walkLog } from './walkFx';

/**
 * Смена ДИЗАЙНЕРА / ЦЕХА: профиль без доступа к заказам. Пока «Производство» скрыто
 * (`config/sections.ts`), любая ссылка — на заказы или в прежний раздел — показывает «Разделы закрыты».
 */
for (const link of ['/sales', '/sales?studio=1', '/board', '/queue/cutting?studio=0']) {
  test(`@walk дизайнер: ссылка ${link} — «Разделы закрыты», меню пустое`, async ({ page }) => {
    await asProfile(page, 'designer');
    await installSupabaseMock(page);
    await page.goto(link);
    await expect(page.getByRole('heading', { level: 1, name: 'Разделы закрыты' })).toBeVisible({ timeout: 15_000 });
    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: 'Разделы закрыты' })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('navigation', { name: ORDER_NAV }).getByRole('link')).toHaveCount(0);
    await walkLog(page, 'designer')(link.replace(/\W+/g, '-'));
  });
}
