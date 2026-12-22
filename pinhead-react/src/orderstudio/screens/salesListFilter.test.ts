import { describe, it, expect } from 'vitest';
import { EMPTY_FILTER, filterFromParams, filterSalesList, isFiltered, sortSalesList } from './salesListFilter';
import type { SalesOrderListRow } from '../api/salesOrders';

const row = (id: string, due: string | null, updated: string, extra: Partial<SalesOrderListRow> = {}): SalesOrderListRow => ({
  id, order_number: `PH-${id}`, title: null, customer: `Клиент ${id}`, status: 'ready_to_launch', price_total: null,
  due_date: due, updated_at: updated, created_by: 'u-1', manager_name: null,
  paid_kind: null, paid_override_reason: null, sent_at: null, erp_order_id: null, order_items: [], ...extra,
});

describe('сортировка списка', () => {
  const rows = [
    row('1', null, '2026-10-18T10:00:00Z'),
    row('2', '2026-10-25', '2026-10-18T09:00:00Z'),
    row('3', '2026-10-20', '2026-10-17T09:00:00Z'),
    row('4', '2026-10-20', '2026-10-18T11:00:00Z'),
    row('5', null, '2026-10-18T12:00:00Z'),
  ];

  it('по сроку: ближний выше, без срока — в конце; при равном сроке — недавно изменённый выше', () => {
    expect(sortSalesList(rows, 'due').map((r) => r.id)).toEqual(['4', '3', '2', '5', '1']);
  });

  it('по изменению — новые выше; исходный массив не меняется', () => {
    const copy = [...rows];
    expect(sortSalesList(rows, 'updated').map((r) => r.id)).toEqual(['5', '4', '1', '2', '3']);
    expect(rows).toEqual(copy);
  });

  it('filterSalesList с sort=due сортирует найденное, с updated — порядок базы', () => {
    expect(filterSalesList(rows, { ...EMPTY_FILTER, sort: 'due' }, null).map((r) => r.id)).toEqual(['4', '3', '2', '5', '1']);
    expect(filterSalesList(rows, { ...EMPTY_FILTER, sort: 'updated' }, null).map((r) => r.id)).toEqual(['1', '2', '3', '4', '5']);
  });
});

describe('фильтр из адреса', () => {
  it('пресет «К запуску»: статус и сортировка по сроку', () => {
    const f = filterFromParams(new URLSearchParams('status=ready_to_launch&sort=due'), false);
    expect(f).toMatchObject({ query: '', status: 'ready_to_launch', mine: false, sort: 'due' });
    expect(isFiltered(f)).toBe(true);
  });

  it('неизвестный статус и сортировка — умолчания; «Мои» только у руководства', () => {
    expect(filterFromParams(new URLSearchParams('status=hack&sort=x&mine=1'), false))
      .toMatchObject({ query: '', status: '', mine: false, sort: 'updated' });
    expect(filterFromParams(new URLSearchParams('mine=1&q=Иван'), true))
      .toMatchObject({ query: 'Иван', status: '', mine: true, sort: 'updated' });
  });

  it('статус из адреса фильтрует строки', () => {
    const rows = [row('1', null, 'a', { status: 'draft' }), row('2', null, 'b')];
    const f = filterFromParams(new URLSearchParams('status=draft'), false);
    expect(filterSalesList(rows, f, null).map((r) => r.id)).toEqual(['1']);
  });

  it('этап берёт и статусы согласования, менеджер, оплата и срок сужают вместе', () => {
    const rows = [
      row('1', '2020-01-01', 'a', { status: 'quoted', manager_name: 'Анна' }),
      row('2', '2020-01-01', 'b', { status: 'draft', manager_name: 'Борис', paid_kind: 'full' }),
      row('3', null, 'c', { status: 'draft', manager_name: 'Анна', paid_override_reason: 'да' }),
      row('4', '2020-01-01', 'd', { status: 'done', manager_name: 'Анна' }),
    ];
    const ids = (query: string) => filterSalesList(rows, filterFromParams(new URLSearchParams(query), true), null).map((r) => r.id);
    expect(ids('status=draft')).toEqual(['1', '2', '3']);
    expect(ids('mgr=Анна&due=late')).toEqual(['1']);
    expect(ids('pay=override')).toEqual(['3']);
    expect(ids('pay=none&due=none')).toEqual([]);
    expect(ids('pay=constructor')).toEqual(['1', '2', '3', '4']);
  });

  it('сортировка сама по себе фильтром не считается', () => {
    expect(isFiltered({ ...EMPTY_FILTER, sort: 'due' })).toBe(false);
  });
});
