import { test, expect, type Page } from '@playwright/test';
import { installSupabaseMock } from './support/mockSupabase';
import { SHOT, installDevBoardMock } from './support/mock/devBoard';
import { draftOrder, hoodieItem, orderCatalogs } from './support/orderCatalogFx';
import { openSection } from './support/orderFlowUi';

const column = (page: Page, name: string) => page.getByRole('region', { name });
const titles = (page: Page, name: string) => column(page, name).locator('[data-open]');

/** Тянем за верх карточки: в центре — список колонок, за него карточка не тянется */
const GRAB = { x: 30, y: 20 };

/** Раздел меню; до 1024 px меню сначала открывают */
async function goTo(page: Page, name: string) {
  const menu = page.getByRole('button', { name: 'Меню', exact: true });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole('navigation', { name: 'Разделы' }).getByRole('link', { name }).click();
}

/** Доска или архив: переключатель в шапке */
const showTab = (page: Page, name: 'Задачи' | 'Архив') => page
  .getByRole('navigation', { name: 'Задачи и архив' }).getByRole('link', { name, exact: true }).click();

/** Выбор в меню фильтра; меню после выбора остаётся открытым */
async function pickFilter(page: Page, menu: 'Ответственный' | 'Проект', option: string) {
  await page.locator(`summary[aria-label="${menu}"]`).click();
  await page.getByRole('group', { name: menu }).getByRole('button', { name: option }).click();
  await page.keyboard.press('Escape');
}

async function addTask(page: Page, title: string, fields: { due?: string; assignee?: string; project?: string } = {}) {
  await page.getByRole('button', { name: 'Добавить задачу' }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Новая задача' });
  await dialog.getByLabel('Название').fill(title);
  if (fields.due) await dialog.getByLabel('Срок').fill(fields.due);
  if (fields.assignee) await dialog.getByLabel('Ответственный').selectOption({ label: fields.assignee });
  if (fields.project) await dialog.getByLabel('Проект').fill(fields.project);
  await dialog.getByRole('button', { name: 'Добавить' }).click();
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

  await column(page, 'Очередь').locator('li', { hasText: 'Первая' }).dragTo(column(page, 'В работе'), { sourcePosition: GRAB });
  await expect(titles(page, 'В работе')).toHaveText(['Первая']);
  await column(page, 'Очередь').locator('li', { hasText: 'Вторая' })
    .dragTo(column(page, 'В работе').locator('li', { hasText: 'Первая' }), { sourcePosition: GRAB, targetPosition: { x: 40, y: 4 } });
  await expect(titles(page, 'В работе')).toHaveText(['Вторая', 'Первая']);

  await page.reload();
  await expect(titles(page, 'В работе')).toHaveText(['Вторая', 'Первая']);
  await expect(titles(page, 'Очередь')).toHaveCount(0);
});

test('этапы стоят колонками в ряд, как на доске заказов', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === 'mobile', 'на телефоне колонки листаются вбок');
  await installDevBoardMock(page);
  await page.goto('/dev-board');
  await addTask(page, 'Первая');
  const names = ['Очередь', 'В работе', 'На проверке', 'Готово'];
  const boxes = await Promise.all(names.map((name) => column(page, name).boundingBox()));
  expect(new Set(boxes.map((b) => Math.round(b?.y ?? -1))).size).toBe(1);
  const xs = boxes.map((b) => b?.x ?? 0);
  expect(xs).toEqual([...xs].sort((a, b) => a - b));
});

test('карточка перемещается с клавиатуры, фокус остаётся на ней', async ({ page }) => {
  await installDevBoardMock(page);
  await page.goto('/dev-board');
  await addTask(page, 'Первая');
  await addTask(page, 'Вторая');

  await page.getByRole('button', { name: 'Выше: «Вторая»' }).focus();
  await page.keyboard.press('Enter');
  await expect(titles(page, 'Очередь')).toHaveText(['Вторая', 'Первая']);
  await expect(page.getByRole('button', { name: 'Выше: «Вторая»' })).toBeFocused();

  await page.getByLabel('Этап задачи «Вторая»').selectOption('review');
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

  await pickFilter(page, 'Ответственный', 'Анна');
  await page.reload();
  await expect(titles(page, 'Очередь')).toHaveText(['Старая']);
  await page.getByRole('button', { name: 'Сбросить' }).click();
  await expect(titles(page, 'Очередь')).toHaveText(['Старая', 'Другая']);
  await pickFilter(page, 'Проект', 'OS');
  await expect(titles(page, 'Очередь')).toHaveText(['Другая']);
  await page.getByRole('button', { name: 'Сбросить' }).click();
  await expect(titles(page, 'Очередь')).toHaveText(['Старая', 'Другая']);

  await page.getByRole('button', { name: 'Старая', exact: true }).click();
  await page.getByRole('button', { name: 'В архив' }).click();
  await expect(titles(page, 'Очередь')).toHaveText(['Другая']);
  await showTab(page, 'Архив');
  await page.getByRole('button', { name: 'Вернуть', exact: true }).click();
  await expect(page.getByText('Архив пуст', { exact: true })).toBeVisible();
  await showTab(page, 'Задачи');
  await expect(titles(page, 'Очередь')).toHaveText(['Старая', 'Другая']);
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
  await expect(dialog.getByText('Не удалось сохранить')).toBeVisible();
  // Несохранённое не пропадает молча: закрытие спрашивает
  await dialog.getByRole('button', { name: 'Закрыть', exact: true }).click();
  await expect(dialog.getByRole('button', { name: 'Закрыть без них' })).toBeVisible();
  await expect(dialog.getByLabel('Название')).toHaveValue('Новое имя');
  await dialog.getByLabel('Этап').selectOption('done');
  await expect(dialog.getByText('Не удалось сменить этап')).toBeVisible();
  state.offline = false;
  await dialog.getByRole('button', { name: 'Повторить' }).click();
  await expect(dialog.getByText('Сохранено')).toBeVisible();
  await dialog.getByRole('button', { name: 'Закрыть', exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(titles(page, 'Очередь')).toHaveText(['Новое имя']);

  await page.route('**/rest/v1/rpc/dev_board_move', (route) => route.fulfill({ status: 500, json: {} }));
  await page.getByLabel('Этап задачи «Новое имя»').selectOption('done');
  await expect(page.getByText('Не удалось переместить задачу')).toBeVisible();
  await expect(titles(page, 'Очередь')).toHaveText(['Новое имя']);
});

test('закрытое окно и меню возвращают фокус туда, откуда их открыли', async ({ page }, testInfo) => {
  await installDevBoardMock(page);
  await page.goto('/dev-board');
  await addTask(page, 'Первая');
  await page.getByRole('button', { name: 'Первая', exact: true }).press('Enter');
  await expect(page.getByRole('dialog', { name: 'Задача' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Первая', exact: true })).toBeFocused();

  if (testInfo.project.name !== 'mobile') return;
  const menu = page.getByRole('button', { name: 'Меню', exact: true });
  await menu.press('Enter');
  await expect(page.getByRole('button', { name: /^Профиль/ })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: /^Профиль/ })).toBeHidden();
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
  const dialog = page.getByRole('dialog', { name: 'Задача' });
  const talk = dialog.getByRole('region', { name: 'Обсуждение' });
  await expect(talk.getByRole('link', { name: 'https://example.com/a?b=1', exact: true })).toHaveAttribute('href', 'https://example.com/a?b=1');

  await page.getByLabel('Новый комментарий').fill('Готово, смотрите');
  await pasteShot(page, 'Новый комментарий');
  await expect(dialog.getByRole('button', { name: 'Убрать скриншот 1' })).toBeVisible();
  // Пока комментарий уходит, его скриншот не убрать и окно не закрыть
  let release = () => {};
  state.commentGate = new Promise((resolve) => { release = resolve; });
  await dialog.getByRole('button', { name: 'Отправить' }).click();
  await expect(dialog.getByRole('button', { name: 'Убрать скриншот 1' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Закрыть', exact: true })).toBeDisabled();
  release();
  await expect(talk.getByRole('listitem').filter({ hasText: 'Готово, смотрите' })).toContainText('Саша');
  await expect(page.getByLabel('Новый комментарий')).toHaveValue('');

  await page.reload();
  const mine = talk.getByRole('listitem').filter({ hasText: 'Готово, смотрите' });
  await expect(mine.getByRole('button', { name: 'Открыть скриншот 1' })).toBeVisible();
  await expect(talk.getByRole('listitem').filter({ hasText: 'Макет' }).getByRole('button', { name: 'Удалить' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Закрыть', exact: true }).click();
  await expect(column(page, 'Очередь').getByText('Комментариев: 2')).toBeAttached();

  await page.getByRole('button', { name: 'Первая', exact: true }).click();
  await mine.getByRole('button', { name: 'Удалить' }).click();
  await mine.getByRole('button', { name: 'Точно удалить' }).click();
  await expect(mine).toHaveCount(0);
  // Файл удаляется после строки, своим запросом
  await expect.poll(() => state.files.size).toBe(0);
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
  await expect(dialog.getByText('Сохранено')).toBeVisible();

  await pasteShot(page, 'Новый комментарий');
  await expect(dialog.getByRole('img', { name: 'Скриншот загружается' })).toBeVisible();
  upload();
  await expect(dialog.getByRole('button', { name: 'Открыть скриншот 1' }).locator('img')).toBeVisible();
  // Сжат перед отправкой
  expect([...state.files.keys()]).toEqual([expect.stringMatching(/\.webp$/)]);
  await expect(dialog.getByText('Комментарий ещё не отправлен.')).toBeVisible();
  await dialog.getByRole('button', { name: 'Отправить' }).click();
  await expect(dialog.getByText('Комментарий отправлен.')).toBeVisible();
  await expect(talk.getByRole('listitem').getByRole('button', { name: 'Открыть скриншот 1' }).locator('img')).toBeVisible();

  await dialog.getByLabel('Название').fill('Первая и вторая');
  await expect(dialog.getByText('Сохраняем…')).toBeVisible();
  await expect(dialog.getByText('Сохранено')).toBeVisible();
  expect(state.tasks[0].title).toBe('Первая и вторая');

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
  await created.getByRole('button', { name: 'Добавить' }).click();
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

  // Убранный скриншот можно вернуть, пока панель открыта; файл удаляется при закрытии
  await dialog.getByRole('button', { name: 'Убрать скриншот 1' }).click();
  await expect.poll(() => state.tasks[0].images).toEqual([]);
  await dialog.getByRole('button', { name: 'Вернуть', exact: true }).click();
  await expect(dialog.getByRole('button', { name: 'Открыть скриншот 1' }).locator('img')).toBeVisible();
  await expect.poll(() => state.tasks[0].images).toEqual([key]);
  await dialog.getByRole('button', { name: 'Убрать скриншот 1' }).click();
  await dialog.getByRole('button', { name: 'Закрыть', exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect.poll(() => state.files.size).toBe(0);
  expect(state.tasks[0].images).toEqual([]);
});

test('правки сохраняются сами, даже если панель закрыть сразу', async ({ page }, testInfo) => {
  const state = await installDevBoardMock(page);
  await page.goto('/dev-board');
  await addTask(page, 'Первая');
  await page.getByRole('button', { name: 'Первая', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Задача' });
  await dialog.getByLabel('Этап').selectOption('review');
  await expect.poll(() => state.tasks[0].status).toBe('review');
  await dialog.getByLabel('Ответственный').selectOption({ label: 'Анна' });
  await dialog.getByLabel('Приоритет').selectOption('high');
  await dialog.getByLabel('Срок').fill('2027-01-15');
  await dialog.getByLabel('Проект').fill('Pinhead OS');
  // Пустое название не сохраняется: возвращается прежнее
  await dialog.getByLabel('Название').fill('');
  await dialog.getByLabel('Название').blur();
  await expect(dialog.getByLabel('Название')).toHaveValue('Первая');
  await dialog.getByRole('button', { name: 'Добавить описание' }).click();
  await dialog.getByLabel('Описание').fill('Смотри https://example.com/a');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  expect(state.tasks[0]).toMatchObject({
    title: 'Первая', description: 'Смотри https://example.com/a', status: 'review', assignee_id: 'u-anna', priority: 'high', due_on: '2027-01-15', project: 'Pinhead OS',
  });
  await expect(titles(page, 'На проверке')).toHaveText(['Первая']);

  await page.getByRole('button', { name: 'Первая', exact: true }).click();
  await dialog.getByText('Смотри').click({ position: { x: 5, y: 8 } });
  await expect(dialog.getByLabel('Описание')).toBeFocused();
  // Нажатие мимо панели закрывает её; на телефоне над листом остаётся узкая полоса
  await page.mouse.click(testInfo.project.name === 'mobile' ? 180 : 60, testInfo.project.name === 'mobile' ? 4 : 400);
  await expect(dialog).toBeHidden();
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
  await expect(titles(page, 'Очередь')).toHaveText(['Первая']);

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
  await expect(dialog.getByText('Комментариев пока нет.')).toBeAttached();
  await field.fill('Важное');
  state.offline = true;
  await dialog.getByRole('button', { name: 'Отправить' }).click();
  await expect(dialog.getByRole('alert').filter({ hasText: 'Не удалось отправить' })).toBeVisible();
  await expect(field).toHaveValue('Важное');
  await pasteShot(page, 'Новый комментарий');
  await expect(dialog.getByRole('alert').filter({ hasText: 'Не удалось загрузить скриншот' })).toBeVisible();
  state.offline = false;

  await page.keyboard.press('Escape');
  await expect(dialog.getByRole('alert').filter({ hasText: 'Комментарий не отправлен' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog.getByRole('button', { name: 'Закрыть без него' })).toBeVisible();
  await expect(field).toHaveValue('Важное');
  await dialog.getByRole('button', { name: 'Отправить' }).click();
  await expect(dialog.getByRole('listitem').filter({ hasText: 'Важное' })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Закрыть без него' })).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Закрыть', exact: true }).click();
  await expect(dialog).toBeHidden();
});

for (const [section, start] of [['Производство', '/?studio=0'], ['Оформление заказа', '/sales?studio=1']]) {
  test(`доска открывается из меню: ${section}`, async ({ page }, testInfo) => {
    await installDevBoardMock(page);
    await page.goto(start);
    if (testInfo.project.name === 'mobile') await page.getByRole('button', { name: 'Меню', exact: true }).click();
    await page.getByRole('link', { name: 'Задачи разработки' }).click();
    await expect(page).toHaveURL(/\/dev-board$/);
    await expect(page.getByRole('heading', { name: 'Задачи разработки' })).toBeVisible();
  });
}

test('заказы, доска и сотрудники — одна страница с одним меню', async ({ page }) => {
  await installDevBoardMock(page);
  await page.goto('/sales');
  await expect(page.getByRole('heading', { name: 'Все заказы' })).toBeVisible();
  // Перезагрузка стёрла бы метку
  await page.evaluate(() => { document.documentElement.dataset.sameRun = 'yes'; });
  const marks = () => page.evaluate(() => document.documentElement.dataset.sameRun);
  const items = () => page.locator('#order-menu nav a').evaluateAll((links) => links.map((a) => a.getAttribute('href')));
  const menu = await items();

  await goTo(page, 'Задачи разработки');
  await expect(page).toHaveURL(/\/dev-board$/);
  await expect(page.getByRole('heading', { name: 'Задачи разработки' })).toBeVisible();
  expect(await items()).toEqual(menu);
  await expect(page.locator('#order-menu a[aria-current="page"]')).toHaveAttribute('href', '/dev-board');

  await goTo(page, 'Сотрудники и доступ');
  await expect(page.getByRole('heading', { name: 'Сотрудники и доступ' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Задачи разработки' })).toBeVisible();
  await goTo(page, 'Оформление заказа');
  await expect(page.getByRole('heading', { name: 'Все заказы' })).toBeVisible();
  expect(await marks()).toBe('yes');
});

test('правка заказа сохраняется до перехода на доску', async ({ page }, testInfo) => {
  const id = '6f1c2d3e-0000-4000-8000-0000000000ee';
  await installSupabaseMock(page, {
    catalogs: orderCatalogs(),
    salesOrders: [{ ...draftOrder(id, [hoodieItem('6f1c2d3e-0000-4000-8000-0000000000e1', 'Чёрный (40-01)')]), order_number: 'PH-9100', customer: 'ООО Тест' }],
  });
  await installDevBoardMock(page);
  const asked: string[] = [];
  page.on('dialog', (d) => { asked.push(d.type()); void d.accept(); });
  const saved: string[] = [];
  page.on('requestfinished', (r) => { if (r.url().includes('/rpc/order_v4_save_full')) saved.push(r.postData() ?? ''); });

  await page.goto(`/sales/${id}?studio=1`);
  await openSection(page, 'Размеры и тираж');
  await page.getByRole('spinbutton', { name: 'Размер M', exact: true }).fill('77');
  if (testInfo.project.name === 'mobile') await page.getByRole('button', { name: 'Меню', exact: true }).click();
  await page.getByRole('link', { name: 'Задачи разработки' }).click();

  await expect(page).toHaveURL(/\/dev-board$/);
  expect(asked).toEqual([]);
  await expect.poll(() => saved.some((body) => body.includes('"M":77'))).toBe(true);
});

test('при прокрутке доски меню остаётся на экране', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === 'mobile', 'на телефоне меню выезжает поверх страницы');
  await installDevBoardMock(page);
  await page.goto('/dev-board');
  for (const title of ['Первая', 'Вторая', 'Третья']) await addTask(page, title);
  // Низкое окно: доска длиннее экрана
  await page.setViewportSize({ width: 1280, height: 320 });
  const menu = page.getByRole('complementary', { name: 'Меню' });
  const before = await menu.boundingBox();

  await page.mouse.move(700, 200);
  await expect.poll(async () => {
    await page.mouse.wheel(0, 300);
    return page.locator('#main-content').evaluate((main) => main.scrollTop);
  }).toBeGreaterThan(100);

  expect((await menu.boundingBox())?.y).toBe(before?.y);
});

test('карточка открывается нажатием на любое место, а перетаскивание её не открывает', async ({ page }, testInfo) => {
  await installDevBoardMock(page);
  await page.goto('/dev-board');
  await addTask(page, 'Первая', { assignee: 'Анна', project: 'Studio' });
  const card = column(page, 'Очередь').locator('li', { hasText: 'Первая' });
  const panel = page.getByRole('dialog', { name: 'Задача' });

  for (const place of ['Studio', 'Анна']) {
    const spot = await card.locator('div').getByText(place).boundingBox();
    await page.mouse.click((spot?.x ?? 0) + 5, (spot?.y ?? 0) + 5);
    await expect(panel).toBeVisible();
    await panel.getByRole('button', { name: 'Закрыть' }).click();
    await expect(panel).toBeHidden();
  }

  await page.getByLabel('Этап задачи «Первая»').selectOption('in_progress');
  await expect(titles(page, 'В работе')).toHaveText(['Первая']);
  await expect(panel).toBeHidden();

  if (testInfo.project.name === 'mobile') return;
  await column(page, 'В работе').locator('li', { hasText: 'Первая' }).dragTo(column(page, 'На проверке'), { sourcePosition: { x: 30, y: 50 } });
  await expect(titles(page, 'На проверке')).toHaveText(['Первая']);
  await expect(panel).toBeHidden();
});

test('панель задачи выезжает от правого края и туда же уходит', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === 'mobile', 'на телефоне панель — лист снизу');
  await installDevBoardMock(page);
  await page.goto('/dev-board');
  await addTask(page, 'Первая');
  await page.getByRole('button', { name: 'Первая', exact: true }).click();
  const panel = page.getByRole('dialog', { name: 'Задача' });
  // Первый кадр движения: панель целиком за правым краем и на своей высоте
  const start = await panel.evaluate((el) => {
    const motion = el.getAnimations().find((a) => (a.effect as KeyframeEffect).getKeyframes().some((k) => 'transform' in k));
    motion?.pause();
    if (motion) motion.currentTime = 0;
    const { left, top } = el.getBoundingClientRect();
    motion?.finish();
    return { moved: Boolean(motion), offscreen: left >= innerWidth, top, restTop: el.getBoundingClientRect().top };
  });
  expect(start.moved).toBe(true);
  expect(start.offscreen).toBe(true);
  expect(start.top).toBe(start.restTop);
});
