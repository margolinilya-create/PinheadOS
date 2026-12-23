import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { attachDomainSlices } from '../erp/store/domainSlices';
import { useErpStore } from '../erp/store/useErpStore';
import { addDays, factoryToday } from '../utils/date';
import Overview from './Overview';

attachDomainSlices();

const DEPTS = [{ id: 'd1', code: 'cutting', name: 'Закройный цех' }];
const order = (n, due, over = {}) => ({
  id: `o${n}`, status: 'active', title: `Заказ ${n}`, bitrix_id: String(1000 + n), manager: 'Анна', due_date: due,
  items: [{ id: `i${n}`, product_type: 'Худи', qty: 10, stages: [{ id: `s${n}`, department_id: 'd1', status: 'in_progress', depends_on: [] }] }],
  materials: [], attachments: [], procurement_tasks: [], warehouse_tasks: [], ...over,
});
const loadAll = vi.fn();

function show(state) {
  useErpStore.setState({
    orders: [], departments: DEPTS, bypasses: [], bypassesLoaded: true, loaded: true, loadError: false, loadAll,
    capacity: { monthly_units: 1000, work_days_per_week: 5 }, capacityLoaded: true, ...state,
  });
  render(<Overview />);
}
const kpi = (label) => screen.getByText(label, { selector: 'dt' }).parentElement.querySelector('dd').textContent;

describe('Overview — новый «Обзор»', () => {
  beforeEach(() => loadAll.mockClear());

  it('показатели, просрочка по ступеням и ни одной ссылки в скрытые разделы', () => {
    show({ orders: [order(1, addDays(factoryToday(), -3)), order(2, addDays(factoryToday(), -40)), order(3, addDays(factoryToday(), 2))] });
    expect(kpi(/^Заказов в\sработе$/)).toBe('3');
    expect(kpi('Просрочено')).toBe('2');
    expect(kpi(/^Срок до\s3\sдней$/)).toBe('1');
    expect(screen.getByText('1–7 дн.: 1')).toBeInTheDocument();
    expect(screen.queryAllByRole('link')).toEqual([]);
  });

  it('«Ближайшие сроки» — только предстоящие', () => {
    show({ orders: [order(1, addDays(factoryToday(), -3)), order(3, addDays(factoryToday(), 1))] });
    const due = within(screen.getByRole('region', { name: /Ближайшие сроки/ }));
    expect(due.getAllByRole('listitem')).toHaveLength(1);
    expect(due.getByText('завтра')).toBeInTheDocument();
  });

  it('длинный список раскрывается целиком', () => {
    show({ orders: Array.from({ length: 12 }, (_, i) => order(i, addDays(factoryToday(), 10))) });
    const table = screen.getByRole('table');
    expect(within(table).getAllByRole('row')).toHaveLength(9);
    fireEvent.click(screen.getByRole('button', { name: 'Показать все: 12' }));
    expect(within(table).getAllByRole('row')).toHaveLength(13);
  });

  it('заказов нет — пустые состояния', () => {
    show({});
    expect(screen.getByText('Всё спокойно')).toBeInTheDocument();
    expect(screen.getByText('Активных заказов нет')).toBeInTheDocument();
  });

  it('сбой первой загрузки — «Повторить» зовёт загрузку снова', () => {
    show({ loaded: false, loadError: true });
    loadAll.mockClear();
    fireEvent.click(screen.getByRole('button', { name: 'Повторить' }));
    expect(loadAll).toHaveBeenCalledTimes(1);
  });
});
