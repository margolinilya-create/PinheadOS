import { test, expect, type Page } from '@playwright/test';
import { installSupabaseMock } from './support/mockSupabase';
import { SHOT, installDevBoardMock } from './support/mock/devBoard';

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
  await expect(page.getByRole('button', { name: 'Скопировать ссылку' })).toBeFocused();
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

const PNG = { name: 'Снимок экрана.png', mimeType: 'image/png', buffer: SHOT };

/** Вставка картинки из буфера обмена в поле */
const pasteShot = (page: Page, label: string) => page.getByLabel(label).evaluate((field, bytes) => {
  const data = new DataTransfer();
  data.items.add(new File([new Uint8Array(bytes)], 'image.png', { type: 'image/png' }));
  field.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
}, [...SHOT]);

test('комментарий со скриншотом и ссылкой остаётся в задаче, удалить можно только свой', async ({ page }) => {
  const state = await installDevBoardMock(page);
  await page.goto('/dev-board');
  await addTask(page, 'Первая');
  state.comments.push({
    id: 'c-anna', task_id: 'task-1', body: 'Макет: https://example.com/a?b=1.', images: [], author_id: 'u-anna', created_at: '2026-12-22T08:00:00Z',
  });
  await page.getByRole('button', { name: 'Первая', exact: true }).click();
  const talk = page.getByRole('dialog', { name: 'Задача' }).getByRole('region', { name: 'Обсуждение' });
  await expect(talk.getByRole('link', { name: 'https://example.com/a?b=1', exact: true })).toHaveAttribute('href', 'https://example.com/a?b=1');

  await page.getByLabel('Новый комментарий').fill('Готово, смотрите');
  await pasteShot(page, 'Новый комментарий');
  await expect(talk.getByRole('button', { name: 'Убрать скриншот 1' })).toBeVisible();
  // Пока комментарий уходит, его скриншот не убрать и окно не закрыть
  let release = () => {};
  state.commentGate = new Promise((resolve) => { release = resolve; });
  await talk.getByRole('button', { name: 'Отправить' }).click();
  await expect(talk.getByRole('button', { name: 'Убрать скриншот 1' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Отмена' })).toBeDisabled();
  release();
  await expect(talk.getByRole('listitem').filter({ hasText: 'Готово, смотрите' })).toContainText('Саша');
  await expect(page.getByLabel('Новый комментарий')).toHaveValue('');

  await page.reload();
  const mine = talk.getByRole('listitem').filter({ hasText: 'Готово, смотрите' });
  await expect(mine.getByRole('button', { name: 'Открыть скриншот 1' })).toBeVisible();
  await expect(talk.getByRole('listitem').filter({ hasText: 'Макет' }).getByRole('button', { name: 'Удалить' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Закрыть', exact: true }).click();
  await expect(column(page, 'Бэклог').getByText('Комментариев: 2')).toBeAttached();

  await page.getByRole('button', { name: 'Первая', exact: true }).click();
  await mine.getByRole('button', { name: 'Удалить' }).click();
  await mine.getByRole('button', { name: 'Точно удалить' }).click();
  await expect(mine).toHaveCount(0);
  expect(state.files.size).toBe(0);
});

test('при медленной сети свой скриншот виден сразу, а окно говорит, что отправлено и что нет', async ({ page }) => {
  const state = await installDevBoardMock(page);
  await page.goto('/dev-board');
  await addTask(page, 'Первая');
  let upload = () => {};
  state.uploadGate = new Promise((resolve) => { upload = resolve; });
  state.downloadGate = new Promise(() => {});
  await page.getByRole('button', { name: 'Первая', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Задача' });
  const talk = dialog.getByRole('region', { name: 'Обсуждение' });
  await expect(dialog.getByText('Все изменения сохранены.')).toBeVisible();

  await pasteShot(page, 'Новый комментарий');
  await expect(talk.getByRole('img', { name: 'Скриншот загружается' })).toBeVisible();
  upload();
  await expect(talk.getByRole('button', { name: 'Открыть скриншот 1' }).locator('img')).toBeVisible();
  // Сжат перед отправкой
  expect([...state.files.keys()]).toEqual([expect.stringMatching(/\.webp$/)]);
  await expect(talk.getByText('Комментарий ещё не отправлен.')).toBeVisible();
  await talk.getByRole('button', { name: 'Отправить' }).click();
  await expect(talk.getByText('Комментарий отправлен.')).toBeVisible();
  await expect(talk.getByRole('listitem').getByRole('button', { name: 'Открыть скриншот 1' }).locator('img')).toBeVisible();

  await dialog.getByLabel('Название').fill('Первая и вторая');
  await expect(dialog.getByText('Изменения ещё не сохранены.')).toBeVisible();
  await dialog.getByRole('button', { name: 'Сохранить' }).click();
  await expect(page.getByText('Задача сохранена')).toBeVisible();

  // Чужой или давний скриншот качается: вместо пустого места видно, что идёт загрузка
  await page.reload();
  await page.goto('/dev-board?task=task-1');
  await expect(talk.getByText('Загрузка…')).toBeVisible();
});

test('скриншот прикладывается к задаче и открывается крупно', async ({ page }) => {
  const state = await installDevBoardMock(page);
  await page.goto('/dev-board');
  await page.getByRole('button', { name: 'Добавить задачу' }).first().click();
  const created = page.getByRole('dialog', { name: 'Новая задача' });
  await created.getByLabel('Название').fill('С картинкой');
  await created.locator('input[type=file]').setInputFiles({ name: 'plan.png', mimeType: 'image/png', buffer: Buffer.from('%PDF') });
  await expect(created.getByRole('alert').filter({ hasText: 'PNG, JPG или WEBP' })).toBeVisible();
  await created.locator('input[type=file]').setInputFiles([PNG, PNG]);
  await created.getByRole('button', { name: 'Убрать скриншот 2' }).click();
  await expect(created.getByRole('button', { name: /^Открыть скриншот/ })).toHaveCount(1);
  await created.getByRole('button', { name: 'Сохранить' }).click();
  await expect(created).toBeHidden();
  expect(state.files.size).toBe(1);

  await page.reload();
  await page.getByRole('button', { name: 'С картинкой', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Задача' });
  await dialog.getByRole('button', { name: 'Открыть скриншот 1' }).click();
  const large = page.getByRole('dialog', { name: 'Скриншот 1' });
  await expect(large.getByRole('img', { name: 'Скриншот 1' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(large).toHaveCount(0);
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Открыть скриншот 1' })).toBeFocused();

  // Не картинка вместо скриншота не показывается, что бы ни сказал сервер о её типе
  const [key] = state.files.keys();
  state.files.set(key, Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'));
  await page.reload();
  await expect(dialog.getByRole('button', { name: 'Скриншот 1 не загрузился. Повторить' })).toBeVisible();
  state.files.set(key, SHOT);
  await dialog.getByRole('button', { name: 'Скриншот 1 не загрузился. Повторить' }).click();
  await expect(dialog.getByRole('button', { name: 'Открыть скриншот 1' })).toBeVisible();

  // «Отмена» возвращает убранный скриншот: файл не тронут. Escape окно не закрывает и дважды подряд
  await dialog.getByRole('button', { name: 'Убрать скриншот 1' }).click();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Отмена' }).click();
  await expect(dialog).toBeHidden();
  expect(state.files.size).toBe(1);
  await page.getByRole('button', { name: 'С картинкой', exact: true }).click();
  await expect(dialog.getByRole('button', { name: 'Открыть скриншот 1' })).toBeVisible();
});

test('файл, догрузившийся во время закрытия окна, не остаётся в хранилище', async ({ page }) => {
  const state = await installDevBoardMock(page);
  await page.goto('/dev-board');
  let release = () => {};
  state.uploadGate = new Promise((resolve) => { release = resolve; });
  await page.getByRole('button', { name: 'Добавить задачу' }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Новая задача' });
  await dialog.locator('input[type=file]').setInputFiles(PNG);
  await expect.poll(() => state.files.size).toBe(1);
  // Окно сжимается дольше обычного: ответ гарантированно приходит до его исчезновения
  await page.evaluate(() => {
    const { animate } = Element.prototype;
    Element.prototype.animate = function slow(frames, options) { return animate.call(this, frames, { ...(options as object), duration: 1500 }); };
  });
  await dialog.getByRole('button', { name: 'Отмена' }).click();
  release();
  await expect.poll(() => state.files.size).toBe(0);
  await expect(dialog).toBeHidden();
});

test('ссылка открывает задачу, в том числе из архива', async ({ page }) => {
  const state = await installDevBoardMock(page);
  await page.goto('/dev-board');
  await addTask(page, 'Первая');
  await page.getByRole('button', { name: 'Первая', exact: true }).click();
  await expect(page).toHaveURL(/task=task-1/);
  await page.reload();
  const dialog = page.getByRole('dialog', { name: 'Задача' });
  await expect(dialog.getByLabel('Название')).toHaveValue('Первая');
  await expect(dialog).toContainText('Саша');
  await dialog.getByRole('button', { name: 'Закрыть', exact: true }).click();
  await expect(page).not.toHaveURL(/task=/);

  state.tasks[0].archived_at = '2026-12-22T10:00:00Z';
  await page.goto('/dev-board?task=task-1');
  await dialog.getByRole('button', { name: 'Вернуть на доску' }).click();
  await expect(titles(page, 'Бэклог')).toHaveText(['Первая']);

  await page.goto('/dev-board?task=net-takoy');
  await expect(page.getByText('Задача по этой ссылке не найдена.')).toBeVisible();
});

test('сбой не теряет комментарий, неотправленный не пропадает при сохранении', async ({ page }) => {
  const state = await installDevBoardMock(page);
  await page.goto('/dev-board');
  await addTask(page, 'Первая');
  await page.getByRole('button', { name: 'Первая', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Задача' });
  const field = dialog.getByLabel('Новый комментарий');
  await expect(dialog.getByText('Комментариев пока нет.')).toBeVisible();
  await field.fill('Важное');
  state.offline = true;
  await dialog.getByRole('button', { name: 'Отправить' }).click();
  await expect(dialog.getByRole('alert').filter({ hasText: 'Не удалось отправить' })).toBeVisible();
  await expect(field).toHaveValue('Важное');
  await pasteShot(page, 'Новый комментарий');
  await expect(dialog.getByRole('alert').filter({ hasText: 'Не удалось загрузить скриншот' })).toBeVisible();
  state.offline = false;

  await dialog.getByRole('button', { name: 'Сохранить' }).click();
  await expect(dialog.getByRole('alert').filter({ hasText: 'Комментарий не отправлен' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(field).toHaveValue('Важное');
  await dialog.getByRole('button', { name: 'Отправить' }).click();
  await expect(dialog.getByRole('listitem').filter({ hasText: 'Важное' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Сохранить' }).click();
  await expect(dialog).toBeHidden();
});
