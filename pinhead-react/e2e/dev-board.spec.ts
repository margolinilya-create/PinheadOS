import { test, expect, type Page } from '@playwright/test';
import { installSupabaseMock } from './support/mockSupabase';
import { installDevBoardMock } from './support/mock/devBoard';

const column = (page: Page, name: string) => page.getByRole('region', { name });
const titles = (page: Page, name: string) => column(page, name).locator('[data-open]');

/** Тянем за название: в центре карточки — список колонок, за него карточка не тянется */
const GRAB = { x: 30, y: 20 };

async function addTask(page: Page, title: string, fields: { due?: string; assignee?: string; project?: string } = {}) {
  await page.getByRole('button', { name: 'Добавить задачу' }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Новая задача' });
  await dialog.getByLabel('Название').fill(title);
  if (fields.due) await dialog.getByLabel('Срок').fill(fields.due);
  if (fields.assignee) await dialog.getByLabel('Ответственный').selectOption({ label: fields.assignee });
  if (fields.project) await dialog.getByLabel('Проект').fill(fields.project);
  await dialog.getByRole('button', { name: 'Сохранить' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('button', { name: title, exact: true })).toBeVisible();
}

test.beforeEach(async ({ page }) => { await installSupabaseMock(page); });

test('задача создаётся, перетаскивается и остаётся на месте после перезагрузки', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === 'mobile', 'на 375 px соседняя колонка за краем: карточку переносит список колонок, его проверяет следующий тест');
  await installDevBoardMock(page);
  await page.goto('/dev-board');
  await expect(page.getByText('Задач пока нет', { exact: true })).toBeVisible();
  await addTask(page, 'Первая');
  await addTask(page, 'Вторая');

  await column(page, 'Бэклог').locator('li', { hasText: 'Первая' }).dragTo(column(page, 'В работе'), { sourcePosition: GRAB });
  await expect(titles(page, 'В работе')).toHaveText(['Первая']);
  await column(page, 'Бэклог').locator('li', { hasText: 'Вторая' })
    .dragTo(column(page, 'В работе').locator('li', { hasText: 'Первая' }), { sourcePosition: GRAB, targetPosition: { x: 40, y: 4 } });
  await expect(titles(page, 'В работе')).toHaveText(['Вторая', 'Первая']);

  await page.reload();
  await expect(titles(page, 'В работе')).toHaveText(['Вторая', 'Первая']);
  await expect(titles(page, 'Бэклог')).toHaveCount(0);
});

test('карточка перемещается с клавиатуры, фокус остаётся на ней', async ({ page }) => {
  await installDevBoardMock(page);
  await page.goto('/dev-board');
  await addTask(page, 'Первая');
  await addTask(page, 'Вторая');

  await page.getByRole('button', { name: 'Выше: «Вторая»' }).focus();
  await page.keyboard.press('Enter');
  await expect(titles(page, 'Бэклог')).toHaveText(['Вторая', 'Первая']);
  await expect(page.getByRole('button', { name: 'Выше: «Вторая»' })).toBeFocused();

  await page.getByLabel('Колонка задачи «Вторая»').selectOption('review');
  await expect(titles(page, 'На проверке')).toHaveText(['Вторая']);
  await expect(page.getByRole('button', { name: 'Вторая', exact: true })).toBeFocused();
  await page.reload();
  await expect(titles(page, 'На проверке')).toHaveText(['Вторая']);
});

test('фильтры живут в адресе, просроченное видно, архив возвращает задачу', async ({ page }) => {
  await installDevBoardMock(page);
  await page.goto('/dev-board');
  await addTask(page, 'Старая', { due: '2020-01-15', assignee: 'Анна', project: 'Studio' });
  await addTask(page, 'Другая', { assignee: 'Борис', project: 'OS' });
  await expect(page.getByText('Просрочено: 1', { exact: true })).toBeVisible();

  await page.getByLabel('Ответственный').selectOption({ label: 'Анна' });
  await page.reload();
  await expect(titles(page, 'Бэклог')).toHaveText(['Старая']);
  await page.getByRole('button', { name: 'Сбросить' }).click();
  await expect(titles(page, 'Бэклог')).toHaveText(['Старая', 'Другая']);
  await page.getByLabel('Проект').selectOption('OS');
  await expect(titles(page, 'Бэклог')).toHaveText(['Другая']);
  await page.getByRole('button', { name: 'Сбросить' }).click();
  await expect(titles(page, 'Бэклог')).toHaveText(['Старая', 'Другая']);

  await page.getByRole('button', { name: 'Старая', exact: true }).click();
  await page.getByRole('button', { name: 'В архив' }).click();
  await expect(titles(page, 'Бэклог')).toHaveText(['Другая']);
  await page.getByRole('button', { name: 'Архив', exact: true }).click();
  await page.getByRole('button', { name: 'Вернуть' }).click();
  await expect(page.getByText('Архив пуст', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'К доске' }).click();
  await expect(titles(page, 'Бэклог')).toHaveText(['Старая', 'Другая']);
});

test('сбой не теряет ввод и не двигает карточку, загрузку можно повторить', async ({ page }) => {
  const state = await installDevBoardMock(page);
  state.offline = true;
  await page.goto('/dev-board');
  await expect(page.getByRole('alert').filter({ hasText: 'Не удалось загрузить доску' })).toBeVisible({ timeout: 15_000 });
  state.offline = false;
  await page.getByRole('button', { name: 'Повторить' }).click();
  await addTask(page, 'Первая');

  await page.getByRole('button', { name: 'Первая', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Задача' });
  await dialog.getByLabel('Название').fill('Новое имя');
  state.offline = true;
  await dialog.getByRole('button', { name: 'Сохранить' }).click();
  await expect(dialog.getByRole('alert')).toContainText('Не удалось сохранить');
  await expect(dialog.getByLabel('Название')).toHaveValue('Новое имя');
  state.offline = false;
  await dialog.getByRole('button', { name: 'Сохранить' }).click();
  await expect(titles(page, 'Бэклог')).toHaveText(['Новое имя']);

  await page.route('**/rest/v1/rpc/dev_board_move', (route) => route.fulfill({ status: 500, json: {} }));
  await page.getByLabel('Колонка задачи «Новое имя»').selectOption('done');
  await expect(page.getByText('Не удалось переместить задачу')).toBeVisible();
  await expect(titles(page, 'Бэклог')).toHaveText(['Новое имя']);
});

test('закрытое окно и меню возвращают фокус туда, откуда их открыли', async ({ page }, testInfo) => {
  await installDevBoardMock(page);
  await page.goto('/dev-board');
  await addTask(page, 'Первая');
  await page.getByRole('button', { name: 'Первая', exact: true }).press('Enter');
  await expect(page.getByRole('dialog', { name: 'Задача' }).getByLabel('Название')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Первая', exact: true })).toBeFocused();

  if (testInfo.project.name !== 'mobile') return;
  const menu = page.getByRole('button', { name: 'Меню', exact: true });
  await menu.press('Enter');
  await expect(page.getByRole('switch', { name: 'Тёмная тема' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('switch', { name: 'Тёмная тема' })).toBeHidden();
  await expect(menu).toBeFocused();
});

test('без нужной роли виден отказ, а не пустую доску', async ({ page }) => {
  await installDevBoardMock(page, { members: [] });
  await page.goto('/dev-board');
  await expect(page.getByText('Нет доступа к доске', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Добавить задачу' })).toHaveCount(0);
});
