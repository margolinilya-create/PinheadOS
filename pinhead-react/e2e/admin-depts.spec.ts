import { expect, test, type Page } from '@playwright/test';
import { DEPARTMENTS } from '../src/erp/data/departments';
import { openAdmin, panel, row, settled } from './support/adminFx';
import { axeSerious } from './support/orderCatalogFx';
import { smallTargets } from './support/orderFlowFx';
import { darkTheme } from './support/visualStudioFx';

// «Сотрудники и доступ», «Производство», «Участки»

const QUEUE = ['cutting', 'silkscreen', 'dtf', 'embroidery', 'sewing', 'vto'];
const depts = () => DEPARTMENTS.map((d) => ({ id: `dep-${d.code}`, code: d.code, name: d.name, sort_order: d.order, is_production: QUEUE.includes(d.code), active: d.code !== 'qc' }));
const open = (page: Page, opts: Parameters<typeof openAdmin>[1] = {}) => openAdmin(page, { path: '/admin?tab=depts', ...opts, tables: { erp_departments: depts(), ...opts.tables } });
const names = (page: Page) => page.getByRole('tabpanel').locator('li b').allInnerTexts();
const patches = (writes: Awaited<ReturnType<typeof openAdmin>>) => writes.filter((w) => w.table === 'erp_departments').map((w) => w.body);

test('порядок: стрелка меняет номера соседей, фокус остаётся, сбой возвращает прежний', async ({ page }) => {
  const writes = await open(page);
  await expect(row(page, 'Закройный')).toBeVisible();
  const before = await names(page);
  const down = page.getByRole('button', { name: new RegExp(`^Опустить: ${before[0]}`) });
  await down.click();
  await expect.poll(() => names(page)).toEqual([before[1], before[0], ...before.slice(2)]);
  await expect.poll(() => patches(writes).length).toBe(2);
  await expect(down).toBeFocused();
  await expect(page.getByRole('button', { name: new RegExp(`^Поднять: ${before[1]}`) })).toHaveAttribute('aria-disabled', 'true');

  // Вторая из двух записей не прошла: первая откатывается, порядок прежний
  let calls = 0;
  const sent: unknown[] = [];
  await page.route('**/rest/v1/erp_departments*', async (route) => {
    calls += 1;
    sent.push(route.request().postDataJSON());
    return calls === 2 ? route.fulfill({ status: 500, json: { message: 'сбой', code: 'X' } }) : route.fulfill({ json: [] });
  });
  await down.click();
  // Сбой 500 стор повторяет сам, отказ виден не сразу
  await expect(page.getByText('Не удалось сохранить участок')).toBeVisible({ timeout: 15_000 });
  await expect.poll(() => calls).toBe(3);
  await expect.poll(() => names(page)).toEqual([before[1], before[0], ...before.slice(2)]);
  expect(sent[2]).not.toEqual(sent[0]);
});

test('панель: одна кнопка на все настройки, код поля придумывает система', async ({ page }) => {
  const writes = await open(page);
  await row(page, 'Швейный').click();
  const dept = panel(page, 'Швейный цех');
  const save = dept.getByRole('button', { name: 'Сохранить' });
  await expect(save).toHaveAttribute('aria-disabled', 'true');
  await dept.getByLabel('Обычный срок, дней').fill('1.5');
  await save.click();
  await expect(dept.getByLabel('Обычный срок, дней')).toBeFocused();
  await expect(dept.getByLabel('Обычный срок, дней')).toHaveAttribute('aria-invalid', 'true');
  await dept.getByLabel('Обычный срок, дней').fill('3');
  await dept.getByRole('switch', { name: 'Может сдать больше тиража' }).click();
  await dept.getByRole('button', { name: 'Упаковка' }).click();
  const had = await dept.getByRole('group', { name: /^Поле/ }).count();
  await dept.getByRole('button', { name: 'Добавить поле' }).click();
  const field = dept.getByRole('group', { name: `Поле ${had + 1}` });
  await expect(field.getByLabel('Подпись')).toBeFocused();
  await field.getByLabel('Подпись').fill('Пробное число');
  await save.click();
  await expect(field.getByLabel('Куда идёт число')).toBeFocused();
  await field.getByLabel('Куда идёт число').selectOption('extra');
  await save.click();
  await expect(dept).toHaveCount(0);
  const [body] = patches(writes);
  expect(body).toMatchObject({ norm_days: 3, allows_over_plan: true });
  expect(body.gate_material_kinds).toContain('packaging');
  expect((body.result_fields as unknown[]).at(-1)).toEqual({ code: 'probnoe_chislo', label: 'Пробное число', unit: 'шт', target: 'extra', required: false });
  expect(body).not.toHaveProperty('is_branding');
  expect(body).not.toHaveProperty('code');
});

test('снятие очереди спрашивает, сбой оставляет введённое, закрытие спрашивает о несохранённом', async ({ page }) => {
  const fail = ['PATCH erp_departments'];
  const writes = await open(page, { fail });
  await row(page, 'Швейный').click();
  const dept = panel(page, 'Швейный цех');
  await dept.getByRole('switch', { name: 'Своя очередь заданий' }).click();
  await dept.getByRole('button', { name: 'Сохранить' }).click();
  const ask = panel(page, 'Убрать очередь заданий?');
  await expect(ask).toContainText(/незакрыт/);
  await ask.getByRole('button', { name: 'Убрать' }).click();
  // Сбой 500 стор повторяет сам, отказ виден не сразу
  await expect(page.getByText('Не удалось сохранить участок')).toBeVisible({ timeout: 15_000 });
  await expect(dept.getByRole('switch', { name: 'Своя очередь заданий' })).not.toBeChecked();
  fail.length = 0;
  // Сообщение появляется раньше, чем панель снова принимает клавиши: она готова, когда фокус вернулся на кнопку
  await expect(dept.getByRole('button', { name: 'Сохранить' })).toBeFocused();
  await page.keyboard.press('Escape');
  await panel(page, 'Сохранить изменения?').getByRole('button', { name: 'Сохранить', exact: true }).click();
  await ask.getByRole('button', { name: 'Убрать' }).click();
  await expect(dept).toHaveCount(0);
  expect(patches(writes)).toHaveLength(1);
  expect(patches(writes)[0]).toMatchObject({ is_production: false });
});

test('новый участок, повтор названия, отключить и вернуть', async ({ page }) => {
  const writes = await open(page);
  await page.getByRole('button', { name: 'Добавить участок' }).click();
  const form = panel(page, 'Новый участок');
  await form.getByLabel('Название').fill(' швейный цех ');
  await form.getByRole('button', { name: 'Добавить', exact: true }).click();
  await expect(form.getByText(/Такой участок уже есть/)).toBeVisible();
  await form.getByLabel('Название').fill('Цех термопереноса');
  await form.getByRole('button', { name: 'Добавить', exact: true }).click();
  await expect(form).toHaveCount(0);
  await expect(row(page, 'Цех термопереноса')).toBeFocused();
  expect(patches(writes)[0]).toMatchObject({ code: 'ceh_termoperenosa', name: 'Цех термопереноса', is_production: true });
  expect((await names(page)).at(-1)).toBe('Цех термопереноса');

  await row(page, 'Цех термопереноса').click();
  const dept = panel(page, 'Цех термопереноса');
  await dept.getByRole('button', { name: 'Ещё' }).click();
  await dept.getByRole('menuitem', { name: 'Отключить участок' }).click();
  await panel(page, 'Отключить участок?').getByRole('button', { name: 'Отключить' }).click();
  await expect(row(page, 'Цех термопереноса')).toHaveCount(0);
  const off = page.getByRole('tabpanel').getByRole('button', { name: /^Отключённые/ });
  await expect(off).toBeFocused();
  await off.click();
  await page.getByRole('button', { name: 'Вернуть: Цех термопереноса' }).click();
  await expect(row(page, 'Цех термопереноса')).toBeFocused();
});

test('участки не загрузились: отказ с повтором', async ({ page }) => {
  const fail = ['GET erp_orders'];
  await open(page, { fail, tables: { erp_orders: [] } });
  await expect(page.getByText('Не удалось загрузить участки')).toBeVisible();
  await settled(page);
  fail.length = 0;
  await page.getByRole('button', { name: 'Повторить' }).click();
  await expect(row(page, 'Закройный')).toBeVisible();
});

test.describe('доступность', () => {
  test.use({ hasTouch: true });
  test.beforeEach(() => test.skip(test.info().project.name !== 'desktop', 'Ширины задаются в тесте — один проект'));
  for (const theme of ['light', 'dark'] as const) {
    test(`axe, ширина и цели ≥ 44 px, тема ${theme}`, async ({ page }) => {
      test.slow();
      if (theme === 'dark') await darkTheme(page);
      await open(page);
      await expect(row(page, 'Закройный')).toBeVisible();
      for (const opened of [false, true]) {
        if (opened) {
          await row(page, 'Закройный').click();
          await expect(page.getByRole('dialog')).toBeVisible();
          await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => null))));
        }
        for (const width of [375, 1280]) {
          await page.setViewportSize({ width, height: 900 });
          expect(await axeSerious(page, opened ? '[role="dialog"]' : undefined), `${width}`).toEqual([]);
          expect(await smallTargets(page), `${width}`).toEqual([]);
          expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${width}`).toBeLessThanOrEqual(0);
          if (process.env.SHOTS_DIR) await page.screenshot({ path: `${process.env.SHOTS_DIR}/depts-${opened ? 'panel' : 'list'}-${width}-${theme}.png` });
        }
      }
    });
  }
});
