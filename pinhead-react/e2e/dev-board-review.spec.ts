import { test, expect, type Page } from '@playwright/test';
import { installSupabaseMock } from './support/mockSupabase';
import { installDevBoardMock, type MockTask } from './support/mock/devBoard';
import { axeSerious } from './support/orderCatalogFx';
import { smallTargets } from './support/orderFlowFx';
import { darkTheme } from './support/visualStudioFx';

const column = (page: Page, name: string) => page.getByRole('region', { name });
const titles = (page: Page, name: string) => column(page, name).locator('[data-open]');
const card = (page: Page, title: string) => page.getByRole('button', { name: title, exact: true });
const panel = (page: Page) => page.getByRole('dialog', { name: 'Задача' });

const task = (number: number, title: string, fields: Partial<MockTask> = {}): MockTask => ({
  id: `task-${number}`, number, title, description: '', status: 'review', priority: 'normal', kind: 'task', due_on: null,
  assignee_id: null, reviewer_id: 'dev', released_at: null, project: '', images: [], position: number, archived_at: null,
  created_by: 'dev', created_at: '2026-12-21T09:00:00Z', ...fields,
});

async function openBoard(page: Page, tasks: MockTask[], path = '/dev-board') {
  const state = await installDevBoardMock(page);
  state.tasks.push(...tasks);
  await page.goto(path);
  return state;
}

test.beforeEach(async ({ page }) => { await installSupabaseMock(page); });

test('исправление отмечают на сайте, затем принимают', async ({ page }) => {
  await openBoard(page, [task(124, 'Поля худи', { kind: 'bug' })]);
  const item = column(page, 'На проверке').locator('li');
  await expect(item).toContainText('OS-124');
  await expect(item).toContainText('Ошибка');
  await expect(item).toContainText('Ждёт выкладки');

  await card(page, 'Поля худи').click();
  await expect(panel(page).getByRole('button', { name: 'Принять' })).toHaveCount(0);
  await panel(page).getByRole('button', { name: 'Отметить: на сайте' }).click();
  await panel(page).getByRole('button', { name: 'Принять' }).click();
  await expect(panel(page).getByRole('status').filter({ hasText: 'Задача принята' })).toBeVisible();
  await expect(panel(page).getByLabel('Этап')).toHaveValue('done');
  await page.keyboard.press('Escape');
  await expect(titles(page, 'Готово')).toHaveText(['Поля худи']);
});

test('возврат требует причину, она остаётся в обсуждении и в истории', async ({ page }) => {
  await openBoard(page, [task(124, 'Поля худи', { released_at: '2026-12-22T08:00:00Z' })]);
  await card(page, 'Поля худи').click();
  const start = panel(page).getByRole('button', { name: 'Вернуть в работу' });
  await start.press('Enter');
  const reason = panel(page).getByLabel('Что ещё не так');
  await expect(reason).toBeFocused();

  await panel(page).getByRole('button', { name: 'Отмена' }).click();
  await expect(start).toBeFocused();
  await start.click();
  await panel(page).getByRole('button', { name: 'Вернуть', exact: true }).click();
  await expect(reason).toHaveAccessibleDescription('Напишите, что ещё не так.');
  await expect(reason).toBeFocused();

  await reason.fill('Поле всё ещё съезжает');
  await panel(page).getByRole('button', { name: 'Вернуть', exact: true }).click();
  await expect(panel(page).getByRole('status').filter({ hasText: 'Задача снова в работе' })).toBeVisible();
  await expect(panel(page).getByLabel('Этап')).toHaveValue('in_progress');
  await expect(panel(page).getByRole('region', { name: 'Обсуждение' })).toContainText('Вернули на доработку: Поле всё ещё съезжает');

  await panel(page).getByText('История', { exact: true }).click();
  const history = panel(page).getByRole('list', { name: 'История' });
  await expect(history).toContainText('Вернули на доработку: Поле всё ещё съезжает');
  await expect(history).toContainText('Этап: На проверке → В работе');
});

test('сбой не теряет причину возврата, закрытие о ней спрашивает', async ({ page }) => {
  const state = await openBoard(page, [task(124, 'Поля худи')]);
  await card(page, 'Поля худи').click();
  await panel(page).getByRole('button', { name: 'Вернуть в работу' }).click();
  const reason = panel(page).getByLabel('Что ещё не так');
  await reason.fill('Съезжает');
  state.offline = true;
  await panel(page).getByRole('button', { name: 'Вернуть', exact: true }).click();
  await expect(panel(page).getByRole('alert').filter({ hasText: 'Не удалось вернуть' })).toBeVisible();
  state.offline = false;
  await page.keyboard.press('Escape');
  await expect(panel(page).getByRole('button', { name: 'Закрыть без неё' })).toBeVisible();
  await expect(reason).toHaveValue('Съезжает');
});

test('этап сменил другой человек: причина не пропадает', async ({ page }) => {
  const state = await openBoard(page, [task(124, 'Поля худи')]);
  await card(page, 'Поля худи').click();
  await panel(page).getByRole('button', { name: 'Вернуть в работу' }).click();
  await panel(page).getByLabel('Что ещё не так').fill('Съезжает');
  state.tasks[0].status = 'done';
  await panel(page).getByRole('button', { name: 'Вернуть', exact: true }).click();
  await expect(panel(page).getByText('Этап уже изменили. Причину перенесли в комментарий.')).toBeVisible();
  await expect(panel(page).getByLabel('Новый комментарий')).toHaveValue('Съезжает');
  await expect(panel(page).getByLabel('Этап')).toHaveValue('done');
});

test('отметка не удалась: задачу уже увели с проверки', async ({ page }) => {
  const state = await openBoard(page, [task(124, 'Поля худи')]);
  await card(page, 'Поля худи').click();
  state.tasks[0].status = 'in_progress';
  await panel(page).getByRole('button', { name: 'Отметить: на сайте' }).click();
  await expect(panel(page).getByText('Этап уже изменили. Обновили задачу.')).toBeVisible();
  await expect(panel(page).getByText('Отмечено: на сайте.')).toHaveCount(0);
});

test('этап сменили в той же панели: начатая причина переходит в комментарий', async ({ page }) => {
  await openBoard(page, [task(124, 'Поля худи')]);
  await card(page, 'Поля худи').click();
  await panel(page).getByRole('button', { name: 'Вернуть в работу' }).click();
  await panel(page).getByLabel('Что ещё не так').fill('Съезжает');
  await panel(page).getByLabel('Этап').selectOption('in_progress');
  await expect(panel(page).getByLabel('Новый комментарий')).toHaveValue('Съезжает');
});

test('после выкладки все ждущие отмечаются одной кнопкой', async ({ page }) => {
  await openBoard(page, [task(1, 'Первая'), task(2, 'Вторая'), task(3, 'Третья', { released_at: '2026-12-22T08:00:00Z' })]);
  await column(page, 'На проверке').getByRole('button', { name: 'Все на сайте' }).click();
  const question = page.getByRole('dialog', { name: 'Отметить 2 задачи?' });
  await question.getByRole('button', { name: 'Отметить' }).click();
  await expect(column(page, 'На проверке').getByText('На сайте', { exact: true })).toHaveCount(3);
  await expect(column(page, 'На проверке').getByRole('button', { name: 'Все на сайте' })).toHaveCount(0);
  // Кнопка исчезла: фокус остаётся в колонке
  await expect(column(page, 'На проверке')).toBeFocused();
});

test('поиск, «Мои» и тип живут в адресе', async ({ page }) => {
  await openBoard(page, [
    task(7, 'Шрифты', { status: 'backlog', kind: 'idea', reviewer_id: 'u-anna' }),
    task(12, 'Бирки', { status: 'backlog', assignee_id: 'dev', reviewer_id: 'u-anna' }),
    task(124, 'Поля худи', { status: 'backlog', kind: 'bug', description: 'Съехал капюшон' }),
  ]);
  const queue = titles(page, 'Очередь');
  const search = page.getByRole('searchbox', { name: 'Найти задачу' });
  for (const [query, found] of [['OS-12', ['Бирки', 'Поля худи']], ['124', ['Поля худи']], ['КАПЮШОН', ['Поля худи']]] as const) {
    await search.fill(query);
    await expect(queue).toHaveText([...found]);
  }
  // Правка в начале строки: курсор не прыгает в конец
  await search.fill('шон');
  await search.press('Home');
  await search.pressSequentially('капю');
  await expect(search).toHaveValue('капюшон');
  await search.fill('КАПЮШОН');
  await page.reload();
  await expect(search).toHaveValue('КАПЮШОН');
  await expect(queue).toHaveText(['Поля худи']);
  await page.getByRole('button', { name: 'Сбросить' }).click();
  await expect(search).toHaveValue('');

  await page.getByRole('button', { name: 'Мои', exact: true }).click();
  await expect(queue).toHaveText(['Бирки', 'Поля худи']);
  await page.locator('summary[aria-label="Тип"]').click();
  await page.getByRole('group', { name: 'Тип' }).getByRole('button', { name: 'Ошибка' }).click();
  await expect(queue).toHaveText(['Поля худи']);
  await page.reload();
  await expect(queue).toHaveText(['Поля худи']);
});

test('поиск заказов: правка в начале строки не перемешивает буквы', async ({ page }) => {
  await page.goto('/sales?studio=1');
  const search = page.getByRole('searchbox', { name: 'Поиск по клиенту и номеру' });
  await search.fill('шка');
  await search.press('Home');
  await search.pressSequentially('рома');
  await expect(search).toHaveValue('ромашка');
  await expect(page).toHaveURL(/q=%D1%80%D0%BE%D0%BC%D0%B0%D1%88%D0%BA%D0%B0/);
  await page.goto('/sales?studio=1&q=лес');
  await expect(search).toHaveValue('лес');
});

test('отказ от выбора файла не закрывает панель', async ({ page }) => {
  await openBoard(page, []);
  await page.getByRole('button', { name: 'Добавить задачу' }).first().click();
  const form = page.getByRole('dialog', { name: 'Новая задача' });
  await form.locator('input[type="file"]').evaluate((input) => { input.dispatchEvent(new Event('cancel', { bubbles: true })); });
  // Закрытие длится четверть секунды: ждём дольше
  await page.waitForTimeout(800);
  await expect(form).toBeVisible();
});

test('ссылка с номером и прежняя ссылка открывают задачу, автор без доступа к доске назван', async ({ page }) => {
  await openBoard(page, [task(124, 'Поля худи', { created_by: 'u-oleg', reviewer_id: null })]);
  await card(page, 'Поля худи').click();
  await expect(page).toHaveURL(/task=OS-124/);
  await expect(panel(page)).toContainText('Автор: Менеджер Олег');
  await expect(panel(page).getByLabel('Проверяющий')).toHaveValue('');
  await expect(panel(page).getByLabel('Проверяющий').getByRole('option', { name: 'Менеджер Олег' })).toHaveCount(0);
  for (const link of ['os-124', 'task-124']) {
    await page.goto(`/dev-board?task=${link}`);
    await expect(panel(page).getByLabel('Название')).toHaveValue('Поля худи');
  }
});

test('у новой задачи проверяющий — автор, тип и проверяющий меняются', async ({ page }) => {
  const state = await openBoard(page, []);
  await page.getByRole('button', { name: 'Добавить задачу' }).first().click();
  const form = page.getByRole('dialog', { name: 'Новая задача' });
  await expect(form.getByLabel('Проверяющий')).toHaveValue('dev');
  await form.getByLabel('Название').fill('Бот');
  await form.getByLabel('Тип').selectOption('idea');
  await form.getByRole('button', { name: 'Добавить' }).click();
  await card(page, 'Бот').click();
  await panel(page).getByLabel('Проверяющий').selectOption({ label: 'Анна' });
  await expect.poll(() => state.tasks[0]).toMatchObject({ kind: 'idea', reviewer_id: 'u-anna' });
});

test('история не загрузилась — можно повторить', async ({ page }) => {
  const state = await openBoard(page, [task(124, 'Поля худи')]);
  await card(page, 'Поля худи').click();
  await expect(panel(page).getByText('Комментариев пока нет.')).toBeAttached();
  state.offline = true;
  await panel(page).getByText('История', { exact: true }).click();
  await expect(panel(page).getByText('Не удалось загрузить историю.')).toBeVisible({ timeout: 15_000 });
  state.offline = false;
  await panel(page).getByRole('button', { name: 'Повторить' }).click();
  await expect(panel(page).getByText('Изменений пока нет.')).toBeVisible();
});

test.describe('доступность', () => {
  test.use({ hasTouch: true });
  for (const theme of ['light', 'dark'] as const) {
    test(`axe, ширина страницы и цели ≥ 44 px, тема ${theme}`, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== 'desktop', 'Ширины задаются в тесте — один проект');
      test.slow();
      if (theme === 'dark') await darkTheme(page);
      await openBoard(page, [task(1, 'Ждёт', { kind: 'bug' }), task(2, 'На месте', { kind: 'idea', released_at: '2026-12-22T08:00:00Z' })]);
      const check = async (what: string, scope: string) => {
        for (const width of [375, 1280]) {
          await page.setViewportSize({ width, height: 900 });
          expect(await axeSerious(page, scope), `${what}, ${width} px`).toEqual([]);
          expect(await smallTargets(page, scope), `${what}, ${width} px`).toEqual([]);
          expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${what}, ${width} px`).toBeLessThanOrEqual(0);
        }
      };
      await expect(card(page, 'Ждёт')).toBeVisible();
      await check('доска', 'main');
      await card(page, 'Ждёт').click();
      await panel(page).getByRole('button', { name: 'Вернуть в работу' }).click();
      await panel(page).getByText('История', { exact: true }).click();
      await expect(panel(page).getByText('Изменений пока нет.')).toBeVisible();
      await check('панель', 'dialog[open]');
    });
  }
});
