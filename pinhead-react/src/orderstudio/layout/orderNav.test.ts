import { describe, it, expect } from 'vitest';
import {
  canCreateOrders, canManageOrderCatalogs, canManageSalesStaff, canUseSales, isSalesLead, legacyRedirect, navFor, ordersLabel,
  OPEN_NAV, ORDER_NAV, NEW_ORDER,
} from './orderNav';
import { readSource, SRC_DIR } from '../../testutil/sourceFiles';
import { join } from 'node:path';

type P = { role: string; is_sales?: boolean; is_ms?: boolean; active?: boolean; approved?: boolean };
const prof = (role: string, is_sales = false, extra: Partial<P> = {}): P =>
  ({ role, is_sales, active: true, approved: true, ...extra });

/** МС без признака продавца (миграция F) */
const ms = (role = 'manager', extra: Partial<P> = {}): P => prof(role, false, { is_ms: true, ...extra });

/**
 * Зеркало `sales_is_seller() or sales_is_lead() or sales_is_ms()` (миграции
 * 20261017062110, 20261017093841, 20261017142210): продавец — признак `is_sales`,
 * МС — признак `is_ms`, руководство — роль admin/director/rop; всё только
 * у активного и одобренного профиля.
 */
describe('canUseSales — зеркало sales_is_seller() or sales_is_lead() or sales_is_ms()', () => {
  it.each([
    ['admin', false, true],
    ['director', false, true],
    ['rop', false, true],
    ['manager', true, true],
    ['designer', true, true],
    ['production', true, true],
    ['manager', false, false],
    ['designer', false, false],
    ['production', false, false],
  ])('%s, is_sales=%s → %s', (role, isSales, expected) => {
    expect(canUseSales(prof(role, isSales))).toBe(expected);
  });

  it.each(['manager', 'designer', 'production'])('МС (%s, is_ms) без признака продавца — входит', (role) => {
    expect(canUseSales(ms(role))).toBe(true);
  });

  it('МС отключён или не одобрен — нет', () => {
    expect(canUseSales(ms('manager', { active: false }))).toBe(false);
    expect(canUseSales(ms('manager', { approved: false }))).toBe(false);
  });

  it('неактивный или неодобренный профиль — нет, даже с признаком и ролью руководства', () => {
    expect(canUseSales(prof('manager', true, { active: false }))).toBe(false);
    expect(canUseSales(prof('admin', false, { approved: false }))).toBe(false);
  });

  it('нет профиля — нет', () => {
    expect(canUseSales(null)).toBe(false);
    expect(canUseSales(undefined)).toBe(false);
  });

  it('руководство продаж — admin, director, rop; продавец руководством не становится', () => {
    expect(['admin', 'director', 'rop'].every((r) => isSalesLead(prof(r)))).toBe(true);
    expect(isSalesLead(prof('manager', true))).toBe(false);
  });
});

describe('navFor — меню сейчас: заказы, доска задач, сотрудники', () => {
  const items = (p: P | null) => navFor(p).flatMap((g) => g.items.map((i) => [i.label, i.to]));
  const ORDER = ['Оформление заказа', '/sales'];

  it.each(['admin', 'director'])('%s: «Оформление заказа», «Задачи разработки», «Сотрудники и доступ»', (role) => {
    expect(items(prof(role))).toEqual([ORDER, ['Задачи разработки', '/dev-board'], ['Сотрудники и доступ', '/admin']]);
  });
  it('rop, продавец, МС — без доски задач и без «Сотрудники и доступ»', () => {
    for (const p of [prof('rop'), prof('manager', true), ms()]) expect(items(p)).toEqual([ORDER]);
  });
  it('сотрудник без продаж и неодобренный — ничего', () => {
    expect(items(prof('designer'))).toEqual([]);
    expect(items(prof('admin', false, { approved: false }))).toEqual([]);
    expect(items(null)).toEqual([]);
  });
});

describe('navFor — полное меню, скрытое сейчас', () => {
  const labels = (p: P) => navFor(p, ORDER_NAV).flatMap((g) => g.items.map((i) => i.label));

  it('продавец: «Новый заказ», «Мои заказы», «Экспресс»', () => {
    expect(labels(prof('manager', true))).toEqual(['Обзор', 'Новый заказ', 'Мои заказы', 'Экспресс-расчёт']);
  });

  it('rop: «Новый заказ», «Заказы отдела», «Экспресс», «Справочники заказа», «Сотрудники продаж»', () => {
    expect(labels(prof('rop'))).toEqual([
      'Обзор', 'Новый заказ', 'Заказы отдела', 'Экспресс-расчёт', 'Справочники заказа', 'Сотрудники продаж',
    ]);
  });

  it.each(['admin', 'director'])('%s: десять пунктов, с «К запуску» и «Задачами разработки»', (role) => {
    expect(labels(prof(role))).toEqual([
      'Обзор', 'Новый заказ', 'Все заказы', 'К запуску', 'Экспресс-расчёт', 'Задачи разработки', 'Каталог моделей', 'Справочники заказа',
      'Сотрудники продаж', 'Сотрудники и доступ',
    ]);
  });

  it('«Справочники заказа» ведут на /order-settings; продавцу и МС пункта нет', () => {
    const item = navFor(prof('rop'), ORDER_NAV).flatMap((g) => g.items).find((i) => i.label === 'Справочники заказа');
    expect(item?.to).toBe('/order-settings');
    expect(labels(prof('manager', true))).not.toContain('Справочники заказа');
    expect(labels(ms())).not.toContain('Справочники заказа');
  });

  it('МС без признака продавца: «Заказы в работе», «К запуску» и «Экспресс», без «Нового заказа»', () => {
    expect(labels(ms())).toEqual(['Обзор', 'Заказы в работе', 'К запуску', 'Экспресс-расчёт']);
  });

  it('МС с признаком продавца — меню продавца и «К запуску»', () => {
    expect(labels(prof('manager', true, { is_ms: true }))).toEqual(['Обзор', 'Новый заказ', 'Мои заказы', 'К запуску', 'Экспресс-расчёт']);
  });

  it('«К запуску» — пресет списка; продавцу и rop пункта нет (К22)', () => {
    const item = navFor(ms(), ORDER_NAV).flatMap((g) => g.items).find((i) => i.label === 'К запуску');
    expect(item?.to).toBe('/sales?status=ready_to_launch&sort=due');
    expect(labels(prof('manager', true))).not.toContain('К запуску');
    expect(labels(prof('rop'))).not.toContain('К запуску');
  });

  it('руководство с признаком продавца видит меню руководства', () => {
    expect(labels(prof('rop', true))).toContain('Заказы отдела');
  });

  it('роль без продаж — только «Обзор»', () => {
    expect(labels(prof('manager'))).toEqual(['Обзор']);
    expect(navFor(null, ORDER_NAV)).toEqual([]);
  });

  it('«Новый заказ» — действие (кнопка), а не ссылка; заказы ведут в /sales', () => {
    const items = navFor(prof('admin'), ORDER_NAV).flatMap((g) => g.items);
    const fresh = items.find((i) => i.label === 'Новый заказ');
    expect(fresh?.action).toBe(NEW_ORDER);
    expect(fresh?.to).toBeUndefined();
    expect(items.find((i) => i.label === 'Все заказы')?.to).toBe('/sales');
  });

  it('пустые группы выкинуты', () => {
    expect(navFor(prof('manager', true), ORDER_NAV).every((g) => g.items.length > 0)).toBe(true);
  });

  it('иконка каждого пункта есть в наборе нового дизайна', () => {
    const icons = readSource(join(SRC_DIR, 'ui', 'Icon.jsx'));
    for (const g of [...OPEN_NAV, ...ORDER_NAV]) for (const i of g.items) expect(icons).toMatch(new RegExp(`\\b${i.icon}:`));
  });
});

describe('кто заводит заказы и отмечает сотрудников', () => {
  it('canCreateOrders — продавец и руководство; МС без признака продавца — нет', () => {
    expect(canCreateOrders(prof('manager', true))).toBe(true);
    expect(canCreateOrders(prof('rop'))).toBe(true);
    expect(canCreateOrders(ms())).toBe(false);
    expect(canCreateOrders(prof('manager', true, { active: false }))).toBe(false);
    expect(canCreateOrders(null)).toBe(false);
  });

  it('canManageSalesStaff — admin, director, rop (как sales_set_staff); продавец и МС — нет', () => {
    expect(['admin', 'director', 'rop'].every((r) => canManageSalesStaff(prof(r)))).toBe(true);
    expect(canManageSalesStaff(prof('manager', true))).toBe(false);
    expect(canManageSalesStaff(ms())).toBe(false);
    expect(canManageSalesStaff(prof('rop', false, { approved: false }))).toBe(false);
  });

  it('ordersLabel: продавец — «Мои заказы», МС — «Заказы в работе»', () => {
    expect(ordersLabel(prof('manager', true))).toBe('Мои заказы');
    expect(ordersLabel(ms())).toBe('Заказы в работе');
  });
});

describe('legacyRedirect — старые адреса ведут в список заказов', () => {
  it.each(['/orders', '/print', '/analytics', '/что-то'])('%s → /sales', (path) => {
    expect(legacyRedirect(path)).toBe('/sales');
  });
});

describe('canManageOrderCatalogs — справочники заказа', () => {
  it('admin, director, rop — да; продавец, МС, отключённый — нет', () => {
    expect(['admin', 'director', 'rop'].every((r) => canManageOrderCatalogs(prof(r)))).toBe(true);
    expect(canManageOrderCatalogs(prof('manager', true))).toBe(false);
    expect(canManageOrderCatalogs(ms())).toBe(false);
    expect(canManageOrderCatalogs(prof('rop', false, { active: false }))).toBe(false);
    expect(canManageOrderCatalogs(null)).toBe(false);
  });
});
