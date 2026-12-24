import { expect, test, type Page } from '@playwright/test';
import { openAdmin, settled, type Row } from './support/adminFx';
import { axeSerious } from './support/orderCatalogFx';
import { smallTargets } from './support/orderFlowFx';
import { darkTheme } from './support/visualStudioFx';

// «Производство» → «Справочники» (`/admin?tab=dicts`)

const value = (id: string, name: string, sort_order: number, active = true, kind = 'block_reason') => ({ id, kind, code: id, name, sort_order, active, meta: {} });
const VALUES = () => [
  value('a', 'Нет материала', 10), value('b', 'Ждём макет', 20), value('c', 'Сломался станок', 30),
  value('off', 'Старая причина', 40, false), value('u', 'кг', 10, true, 'unit'),
];

async function open(page: Page, { fail = [] as string[], values = VALUES() as Row[] } = {}) {
  const writes = await openAdmin(page, { path: '/admin?tab=dicts', fail, tables: { erp_dictionaries: values }, mock: { dictionaries: values } });
  await expect(page.getByRole('tabpanel')).toBeVisible();
  return writes;
}
const names = (page: Page) => page.locator('[data-row] > span:first-child');
const field = (page: Page) => page.getByLabel('Новое значение: Причины блокировок');
const more = async (page: Page, name: string, item: string) => {
  await page.getByRole('button', { name: `Ещё: ${name}` }).click();
  // Клавишей: на телефоне стопка сообщений может лежать поверх низа меню
  await page.getByRole('menuitem', { name: item }).press('Enter');
};

test('добавить: Enter, пустое и повтор, у отключённого — «Вернуть»', async ({ page }) => {
  const writes = await open(page);
  await expect(names(page)).toHaveText(['Нет материала', 'Ждём макет', 'Сломался станок']);
  await field(page).press('Enter');
  await expect(page.getByText('Введите значение')).toBeVisible();
  await expect(field(page)).toHaveAttribute('aria-invalid', 'true');
  await field(page).fill('  нет МАТЕРИАЛА ');
  await field(page).press('Enter');
  await expect(page.getByText('Такое значение уже есть')).toBeVisible();
  await expect(field(page)).toBeFocused();
  expect(writes).toEqual([]);

  await field(page).fill('Брак ткани');
  await field(page).press('Enter');
  await expect(names(page).last()).toHaveText('Брак ткани');
  await expect(field(page)).toHaveValue('');
  await expect(page.getByText('«Брак ткани»: добавлено')).toBeVisible();

  await field(page).fill('старая причина');
  await field(page).press('Enter');
  await expect(page.getByText('Такое значение отключено.')).toBeVisible();
  await page.getByRole('button', { name: 'Вернуть', exact: true }).click();
  await expect(names(page)).toContainText(['Старая причина']);
  await expect(page.getByRole('button', { name: 'Ещё: Старая причина' })).toBeFocused();
  await expect.poll(() => writes.map((w) => [w.method, w.body])).toEqual([
    ['POST', { kind: 'block_reason', code: 'brak_tkani', name: 'Брак ткани', sort_order: 50 }],
    ['PATCH', { active: true }],
  ]);
});

test('порядок: стрелка меняет соседей, фокус остаётся на ней', async ({ page }) => {
  const writes = await open(page);
  const down = page.getByRole('button', { name: 'Опустить: Нет материала' });
  await down.click();
  await expect(names(page)).toHaveText(['Ждём макет', 'Нет материала', 'Сломался станок']);
  await expect(down).toBeFocused();
  await expect.poll(() => writes.map((w) => w.body)).toEqual([{ sort_order: 20 }, { sort_order: 10 }]);
  await expect(page.getByRole('button', { name: 'Поднять: Ждём макет' })).toHaveAttribute('aria-disabled', 'true');
});

test('переименовать на месте: повтор, Escape, Enter и «Вернуть»', async ({ page }) => {
  const writes = await open(page);
  await more(page, 'Ждём макет', 'Переименовать');
  const input = page.getByLabel('Новое название: Ждём макет');
  await expect(input).toBeFocused();
  await input.fill('сломался станок');
  await input.press('Enter');
  await expect(page.getByText('Такое значение уже есть')).toBeVisible();
  await input.fill('Старая причина');
  await input.press('Enter');
  await expect(page.getByText('Такое значение есть среди отключённых')).toBeVisible();
  await input.press('Escape');
  await expect(page.getByRole('button', { name: 'Ещё: Ждём макет' })).toBeFocused();
  expect(writes).toEqual([]);

  await more(page, 'Ждём макет', 'Переименовать');
  await input.fill('Нет макета');
  await input.press('Enter');
  await expect(names(page)).toContainText(['Нет макета']);
  await expect(page.getByRole('button', { name: 'Ещё: Нет макета' })).toBeFocused();
  await page.getByRole('button', { name: 'Вернуть', exact: true }).click();
  await expect(names(page)).toContainText(['Ждём макет']);
  await expect.poll(() => writes.map((w) => w.body)).toEqual([{ name: 'Нет макета' }, { name: 'Ждём макет' }]);
});

test('отключить без вопроса, вернуть из сообщения и из списка; пусто — два разных текста', async ({ page }) => {
  await open(page);
  await more(page, 'Ждём макет', 'Отключить');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(names(page)).toHaveText(['Нет материала', 'Сломался станок']);
  await expect(page.getByRole('button', { name: 'Ещё: Сломался станок' })).toBeFocused();
  await page.getByRole('button', { name: 'Вернуть', exact: true }).click();
  await expect(names(page)).toHaveText(['Нет материала', 'Ждём макет', 'Сломался станок']);

  for (const name of ['Нет материала', 'Ждём макет', 'Сломался станок']) await more(page, name, 'Отключить');
  await expect(page.getByText('Все значения отключены')).toBeVisible();
  await page.getByRole('button', { name: 'Отключённые, 4' }).click();
  await page.getByRole('button', { name: 'Вернуть: Старая причина' }).click();
  await expect(names(page)).toHaveText(['Старая причина']);

  const narrow = (page.viewportSize()?.width ?? 0) <= 760;
  if (narrow) await page.getByRole('combobox', { name: 'Справочник' }).selectOption('supplier');
  else await page.getByRole('navigation', { name: 'Справочники' }).getByRole('button', { name: 'Поставщики' }).click();
  await expect(page.getByText('Пока пусто')).toBeVisible();
});

const slowWrites = (page: Page) => page.route('**/rest/v1/erp_dictionaries*', async (route) => {
  if (route.request().method() === 'PATCH') await new Promise((done) => setTimeout(done, 1000));
  return route.fallback();
});

test('медленная сеть: второе отключение ждёт первого, а не теряется', async ({ page }) => {
  const writes = await open(page);
  await slowWrites(page);
  await more(page, 'Нет материала', 'Отключить');
  await more(page, 'Ждём макет', 'Отключить');
  await expect(names(page)).toHaveText(['Сломался станок']);
  await expect.poll(() => writes.map((w) => w.body)).toEqual([{ active: false }, { active: false }]);
});

test('медленная сеть: три быстрых нажатия «выше» поднимают на три строки', async ({ page }) => {
  const writes = await open(page, { values: [value('a', 'Первая', 10), value('b', 'Вторая', 20), value('c', 'Третья', 30), value('d', 'Четвёртая', 40)] });
  await slowWrites(page);
  const up = page.getByRole('button', { name: 'Поднять: Четвёртая' });
  for (let i = 0; i < 3; i++) await up.press('Enter');
  await expect.poll(() => writes.length).toBe(6);
  await expect(names(page)).toHaveText(['Четвёртая', 'Первая', 'Вторая', 'Третья']);
});

test('сбой записи оставляет введённое и возвращает список', async ({ page }) => {
  await open(page, { fail: ['POST erp_dictionaries', 'PATCH erp_dictionaries'] });
  await field(page).fill('Брак ткани');
  await field(page).press('Enter');
  await expect(page.getByText('Не удалось добавить значение справочника')).toBeVisible();
  await expect(field(page)).toHaveValue('Брак ткани');

  await more(page, 'Ждём макет', 'Переименовать');
  const input = page.getByLabel('Новое название: Ждём макет');
  await input.fill('Нет макета');
  await input.press('Enter');
  await expect(page.getByText('Не удалось сохранить значение справочника')).toBeVisible();
  await expect(input).toHaveValue('Нет макета');
  await input.press('Escape');

  await more(page, 'Ждём макет', 'Отключить');
  await expect(names(page)).toHaveText(['Нет материала', 'Ждём макет', 'Сломался станок']);
  await expect(page.getByText(/: отключено/)).toHaveCount(0);
  await page.getByRole('button', { name: 'Опустить: Нет материала' }).click();
  await expect(page.getByText(/Порядок не.изменён/).first()).toBeVisible();
  await expect(names(page)).toHaveText(['Нет материала', 'Ждём макет', 'Сломался станок']);
  await expect(page.getByRole('button', { name: 'Опустить: Нет материала' })).toBeFocused();
});

test('сбой чтения — ошибка с повтором, а не пустой список', async ({ page }) => {
  const fail = ['GET erp_dictionaries'];
  await open(page, { fail });
  await expect(page.getByText(/Не.удалось загрузить справочники/).first()).toBeVisible();
  await expect(page.getByText('Пока пусто')).toHaveCount(0);
  await expect(field(page)).toHaveCount(0);
  await settled(page);
  fail.length = 0;
  await page.getByRole('button', { name: 'Повторить' }).click();
  await expect(names(page)).toHaveText(['Нет материала', 'Ждём макет', 'Сломался станок']);
});

test.describe('доступность', () => {
  test.use({ hasTouch: true });
  test.beforeEach(() => test.skip(test.info().project.name !== 'desktop', 'Ширины задаются в тесте — один проект'));

  for (const theme of ['light', 'dark'] as const) {
    test(`axe, ширина страницы и цели ≥ 44 px, тема ${theme}`, async ({ page }) => {
      test.slow();
      if (theme === 'dark') await darkTheme(page);
      await open(page);
      await expect(names(page).first()).toBeVisible();
      const check = async (what: string) => {
        for (const width of [375, 1280]) {
          await page.setViewportSize({ width, height: 900 });
          expect(await axeSerious(page), `${what}, ${width} px`).toEqual([]);
          expect(await smallTargets(page), `${what}, ${width} px`).toEqual([]);
          expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${what}, ${width} px`).toBeLessThanOrEqual(0);
        }
      };
      await page.getByRole('button', { name: 'Отключённые, 1' }).click();
      await check('Значения');
      await page.getByRole('navigation', { name: 'Справочники' }).getByRole('button', { name: 'Статусы' }).click();
      await check('Статусы');
    });
  }
});
