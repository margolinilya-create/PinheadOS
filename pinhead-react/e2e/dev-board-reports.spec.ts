import { test, expect, type Page } from '@playwright/test';
import { installSupabaseMock } from './support/mockSupabase';
import { installDevBoardMock, SHOT, type MockTask } from './support/mock/devBoard';
import { axeSerious, setProfile } from './support/orderCatalogFx';
import { smallTargets } from './support/orderFlowFx';
import { darkTheme } from './support/visualStudioFx';

const dialog = (page: Page) => page.getByRole('dialog', { name: 'Сообщить о проблеме' });

const report = (number: number, title: string, fields: Partial<MockTask> = {}): MockTask => ({
  id: `task-${number}`, number, title, description: '', status: 'backlog', priority: 'normal', kind: 'bug', due_on: null,
  assignee_id: null, reviewer_id: null, released_at: null, project: '', images: [], position: number, archived_at: null,
  created_by: 'dev', created_at: '2026-12-21T09:00:00Z', reported_screen: '/sales', reported_build: 'abc', ...fields,
});

/** Менеджер на «Всех заказах»: доски у него нет */
async function openSales(page: Page, tasks: MockTask[] = []) {
  await installSupabaseMock(page);
  const state = await installDevBoardMock(page);
  state.tasks.push(...tasks);
  await page.goto('/sales?studio=1');
  await expect(page.getByRole('heading', { name: 'Все заказы' })).toBeVisible();
  await setProfile(page, { role: 'manager', is_sales: true });
  return state;
}

async function openDialog(page: Page) {
  const profile = page.getByRole('button', { name: /^Профиль/ });
  if (!await profile.isVisible()) await page.getByRole('button', { name: 'Меню', exact: true }).click();
  await profile.click();
  await page.getByRole('menuitem', { name: 'Сообщить о проблеме' }).click();
  await expect(dialog(page).getByLabel('Что случилось')).toBeFocused();
}

const attach = (page: Page, count = 1) => dialog(page).locator('input[type="file"]').setInputFiles(
  Array.from({ length: count }, (_, i) => ({ name: `shot-${i}.png`, mimeType: 'image/png', buffer: SHOT })),
);

test('менеджер сообщает о проблеме со скриншотом и видит её номер', async ({ page }) => {
  const state = await openSales(page);
  await openDialog(page);
  await dialog(page).getByLabel('Что случилось').fill('Не открывается прайс');
  await dialog(page).getByLabel('Подробности').fill('Нажал «Цена», экран белый');
  await attach(page);
  await expect(dialog(page).getByRole('button', { name: 'Открыть скриншот 1' })).toBeVisible();
  await dialog(page).getByRole('button', { name: 'Отправить' }).click();
  await expect(page.getByText('Сообщение OS-1 отправлено')).toBeVisible();
  await expect(dialog(page)).toBeHidden();
  expect(state.tasks[0]).toMatchObject({
    title: 'Не открывается прайс', description: 'Нажал «Цена», экран белый', kind: 'bug', reported_screen: '/sales?studio=1',
  });
  expect(state.tasks[0].images).toHaveLength(1);
  expect(state.files.size).toBe(1);

  await openDialog(page);
  await dialog(page).getByRole('button', { name: 'Мои сообщения' }).click();
  await expect(dialog(page).getByRole('listitem')).toContainText(['OS-1']);
  await expect(dialog(page).getByRole('listitem')).toContainText(['Принято']);
});

test('у пожелания свой вопрос, пустое не уходит', async ({ page }) => {
  const state = await openSales(page);
  await openDialog(page);
  await dialog(page).getByRole('button', { name: 'Пожелание' }).click();
  const title = dialog(page).getByLabel('Что улучшить');
  await dialog(page).getByRole('button', { name: 'Отправить' }).click();
  await expect(title).toHaveAccessibleDescription('Напишите, что улучшить.');
  await expect(title).toBeFocused();
  await title.fill('Тёмный бланк');
  await title.press('Enter');
  await expect(page.getByText('Сообщение OS-1 отправлено')).toBeVisible();
  expect(state.tasks[0].kind).toBe('idea');
});

test('сбой, лимит и переключение не теряют введённое', async ({ page }) => {
  const state = await openSales(page);
  await openDialog(page);
  const title = dialog(page).getByLabel('Что случилось');
  await title.fill('Не открывается прайс');
  await attach(page);
  await expect(dialog(page).getByRole('button', { name: 'Открыть скриншот 1' })).toBeVisible();
  state.offline = true;
  await dialog(page).getByRole('button', { name: 'Отправить' }).click();
  await expect(dialog(page).getByRole('alert').filter({ hasText: 'Не удалось отправить' })).toBeVisible();
  state.offline = false;
  state.reportLimit = true;
  await dialog(page).getByRole('button', { name: 'Отправить' }).click();
  await expect(dialog(page).getByRole('alert').filter({ hasText: 'Слишком много сообщений' })).toBeVisible();
  await dialog(page).getByRole('button', { name: 'Мои сообщения' }).click();
  await expect(dialog(page).getByText('Вы пока ничего не сообщали.')).toBeVisible();
  await dialog(page).getByRole('button', { name: 'Новое' }).click();
  await expect(title).toHaveValue('Не открывается прайс');
  await expect(dialog(page).getByRole('button', { name: 'Открыть скриншот 1' })).toBeVisible();

  // Закрыли, не отправив: файл за собой убираем
  await dialog(page).getByRole('button', { name: 'Отмена' }).click();
  await page.getByRole('dialog', { name: 'Закрыть форму?' }).getByText('Закрыть', { exact: true }).click();
  await expect(dialog(page)).toBeHidden();
  await expect.poll(() => state.files.size).toBe(0);
});

test('Escape не стирает набранное без вопроса, пустое окно закрывается сразу', async ({ page }) => {
  await openSales(page);
  await openDialog(page);
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toBeHidden();
  await openDialog(page);
  const title = dialog(page).getByLabel('Что случилось');
  await title.fill('Не открывается прайс');
  await page.keyboard.press('Escape');
  await page.getByRole('dialog', { name: 'Закрыть форму?' }).getByRole('button', { name: 'Продолжить' }).click();
  await expect(title).toHaveValue('Не открывается прайс');
});

test('ответ потерялся, текст поправили: понятно, что делать со скриншотом', async ({ page }) => {
  const state = await openSales(page);
  await openDialog(page);
  await dialog(page).getByLabel('Что случилось').fill('Прайс');
  await attach(page);
  await expect(dialog(page).getByRole('button', { name: 'Открыть скриншот 1' })).toBeVisible();
  state.loseReportReply = true;
  await dialog(page).getByRole('button', { name: 'Отправить' }).click();
  await expect(dialog(page).getByRole('alert').filter({ hasText: 'Не удалось отправить' })).toBeVisible();
  state.loseReportReply = false;
  await dialog(page).getByLabel('Что случилось').fill('Не открывается прайс');
  await dialog(page).getByRole('button', { name: 'Отправить' }).click();
  await expect(dialog(page).getByRole('alert').filter({ hasText: 'Уберите скриншоты и приложите заново' })).toBeVisible();
  await dialog(page).getByRole('button', { name: 'Убрать скриншот 1' }).click();
  await dialog(page).getByRole('button', { name: 'Отправить' }).click();
  await expect(page.getByText('Сообщение OS-2 отправлено')).toBeVisible();
});

test('файл, брошенный мимо поля, не уводит со страницы', async ({ page }) => {
  await openSales(page);
  await openDialog(page);
  const kept = await dialog(page).getByRole('heading').evaluate((heading) => ['dragover', 'drop'].map((type) => {
    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(new File(['x'], 'shot.png', { type: 'image/png' }));
    return !heading.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer }));
  }));
  expect(kept).toEqual([true, true]);
});

test('код окна не загрузился: экран под ним остаётся', async ({ page }) => {
  await openSales(page);
  await page.route('**/src/profile/IssueDialog.jsx*', (route) => route.abort());
  const profile = page.getByRole('button', { name: /^Профиль/ });
  if (!await profile.isVisible()) await page.getByRole('button', { name: 'Меню', exact: true }).click();
  await profile.click();
  await page.getByRole('menuitem', { name: 'Сообщить о проблеме' }).click();
  await expect(dialog(page)).toContainText('Вышло обновление');
  await dialog(page).getByRole('button', { name: 'Позже' }).click();
  await expect(dialog(page)).toBeHidden();
  await expect(page.getByRole('heading', { name: 'Мои заказы' })).toBeVisible();
});

test('не больше пяти скриншотов, Escape закрывает сначала снимок', async ({ page }) => {
  await openSales(page);
  await openDialog(page);
  await attach(page, 6);
  await expect(dialog(page).getByText('К одной записи — не больше 5 скриншотов.')).toBeVisible();
  await expect(dialog(page).getByRole('button', { name: /^Открыть скриншот/ })).toHaveCount(5);
  await dialog(page).getByRole('button', { name: 'Открыть скриншот 1' }).click();
  const shot = page.getByRole('dialog', { name: 'Скриншот 1' });
  await expect(shot).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(shot).toBeHidden();
  await expect(dialog(page)).toBeVisible();
});

test('мои сообщения: состояния словами, сбой можно повторить', async ({ page }) => {
  const state = await openSales(page, [
    report(1, 'Первое', { status: 'done' }), report(2, 'Второе', { status: 'done', kind: 'idea' }), report(3, 'Третье', { status: 'in_progress' }),
    report(4, 'Четвёртое', { status: 'review' }), report(5, 'Пятое', { archived_at: '2026-12-22T09:00:00Z' }), report(6, 'Чужое', { created_by: 'u-oleg' }),
  ]);
  await openDialog(page);
  state.offline = true;
  await dialog(page).getByRole('button', { name: 'Мои сообщения' }).click();
  await expect(dialog(page).getByText('Не удалось загрузить сообщения.')).toBeVisible({ timeout: 15_000 });
  state.offline = false;
  await dialog(page).getByRole('button', { name: 'Повторить' }).click();
  await expect(dialog(page).getByRole('listitem')).toContainText([/Пятое.*Закрыто/, /Четвёртое.*Проверяем/, /Третье.*В\sработе/, /Второе.*Сделано/, /Первое.*Исправлено/]);
});

test('на доске у сообщения видны экран и версия', async ({ page }) => {
  await installSupabaseMock(page);
  const state = await installDevBoardMock(page);
  state.tasks.push(report(7, 'Не открывается прайс', { created_by: 'u-oleg', reported_screen: '/sales/1?tab=price' }));
  await page.goto('/dev-board?task=OS-7');
  await expect(page.getByRole('dialog', { name: 'Задача' })).toContainText('Экран: /sales/1?tab=price, версия abc');
});

test.describe('доступность', () => {
  test.use({ hasTouch: true });
  for (const theme of ['light', 'dark'] as const) {
    test(`axe, ширина и цели ≥ 44 px, тема ${theme}`, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== 'desktop', 'Ширины задаются в тесте — один проект');
      test.slow();
      if (theme === 'dark') await darkTheme(page);
      await openSales(page, [report(1, 'Первое', { status: 'done' }), report(2, 'Второе')]);
      await openDialog(page);
      await attach(page);
      await expect(dialog(page).getByRole('button', { name: 'Открыть скриншот 1' })).toBeVisible();
      const check = async (what: string) => {
        for (const width of [375, 1280]) {
          await page.setViewportSize({ width, height: 900 });
          expect(await axeSerious(page, '[role="dialog"]'), `${what}, ${width} px`).toEqual([]);
          expect(await smallTargets(page, '[role="dialog"]'), `${what}, ${width} px`).toEqual([]);
          expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${what}, ${width} px`).toBeLessThanOrEqual(0);
        }
      };
      await check('форма');
      await dialog(page).getByRole('button', { name: 'Мои сообщения' }).click();
      await expect(dialog(page).getByRole('listitem')).toHaveCount(2);
      await check('мои сообщения');
    });
  }
});
