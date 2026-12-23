import { test, expect } from '@playwright/test';
import { installSupabaseMock } from '../support/mockSupabase';
import { openOrderMenu } from '../support/orderMenu';
import { asProfile, inOverview, ORDER_NAV, walkLog } from './walkFx';

/**
 * Смена ДИЗАЙНЕРА / ЦЕХА: профиль без доступа к заказам. Пока «Производство» скрыто
 * (`config/sections.ts`), любая ссылка — на заказы или в прежний раздел — ведёт на «Обзор».
 */
for (const link of ['/sales', '/sales?studio=1', '/board', '/queue/cutting?studio=0']) {
  test(`@walk дизайнер: ссылка ${link} — «Обзор», в меню один раздел`, async ({ page }) => {
    await asProfile(page, 'designer');
    await installSupabaseMock(page);
    await page.goto(link);
    await inOverview(page);
    await page.reload();
    await inOverview(page);
    await openOrderMenu(page);
    await expect(page.getByRole('navigation', { name: ORDER_NAV }).getByRole('link')).toHaveText(['Обзор']);
    await walkLog(page, 'designer')(link.replace(/\W+/g, '-'));
  });
}
