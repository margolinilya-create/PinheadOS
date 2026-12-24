import { expect, test, type Page } from '@playwright/test';
import { installSupabaseMock } from './support/mockSupabase';

/**
 * Две вкладки, а обновление сессии в первой уснуло вместе с сетью. Вторая через пять секунд
 * забирает лок сессии силой — и первая раньше не работала до перезагрузки.
 */

const PERSON = { id: 'p-anna', name: 'Анна Проверка', email: 'anna@pinhead.ru', role: 'admin', approved: true, active: true, is_sales: true, is_ms: false, is_super: false };
const token = (exp: number) => `e30.${Buffer.from(JSON.stringify({ sub: PERSON.id, exp })).toString('base64url')}.c2ln`;
const session = (expiresIn: number) => {
  const expiresAt = Math.round(Date.now() / 1000) + expiresIn;
  return {
    access_token: token(expiresAt), refresh_token: 'refresh', token_type: 'bearer', expires_in: expiresIn, expires_at: expiresAt,
    user: { id: PERSON.id, email: PERSON.email, aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '2026-12-01T00:00:00Z' },
  };
};

/** Вкладка с просроченной сессией; `hang` — сколько первых обновлений токена остаются без ответа */
async function prepare(page: Page, hang: number) {
  let left = hang;
  await installSupabaseMock(page);
  await page.route('**/rest/v1/profiles?*', (route) => route.fulfill({ json: route.request().headers().accept?.includes('object') ? PERSON : [PERSON] }));
  await page.route('**/auth/v1/token?grant_type=refresh_token*', async (route) => {
    left -= 1;
    if (left >= 0) return;
    await route.fulfill({ json: session(3600) });
  });
}

const sessionOf = (page: Page) => page.evaluate(async () => {
  const { supabase } = await import('/src/lib/supabase.ts');
  return supabase.auth.getSession().then(({ data }) => data.session?.user.id ?? 'нет сессии', (e: Error) => e.message);
});

test('уснувшее обновление сессии: обе вкладки работают без перезагрузки', async ({ context }) => {
  test.setTimeout(90_000);
  const [first, second] = [await context.newPage(), await context.newPage()];
  await prepare(first, 1);
  await prepare(second, 0);
  await context.addInitScript((stored) => {
    if (!localStorage.getItem('sb-e2e-auth-token')) localStorage.setItem('sb-e2e-auth-token', stored);
  }, JSON.stringify(session(-60)));

  const asleep = first.waitForRequest('**/auth/v1/token?grant_type=refresh_token*');
  await first.goto('/sales');
  await asleep;
  await second.goto('/sales');

  for (const page of [second, first]) {
    // На телефоне имя в свёрнутом меню: важно, что профиль загрузился
    await expect(page.getByText(PERSON.name).first()).toBeAttached({ timeout: 30_000 });
    expect(await sessionOf(page)).toBe(PERSON.id);
    await expect(page.getByText(/Lock broken|Ошибка авторизации|Не удалось загрузить профиль/)).toHaveCount(0);
  }
});
