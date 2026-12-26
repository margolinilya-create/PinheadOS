import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, within, act } from '@testing-library/react';
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom';
import ExpressCalc from './ExpressCalc';
import { useStore } from '../../store/useStore';
import { SKU_CATALOG_DEFAULT } from '../../data';

const router = {};
function Probe() {
  Object.assign(router, { location: useLocation(), navigate: useNavigate() });
  return null;
}
const open = (url) => render(<MemoryRouter initialEntries={[url]}><ExpressCalc /><Probe /></MemoryRouter>);
const modes = () => screen.getByRole('group', { name: 'Что считаем' });
const mode = (name) => within(modes()).getByRole('button', { name });
const pressed = () => within(modes()).getByRole('button', { pressed: true }).textContent;

beforeEach(() => {
  useStore.setState({ usdRate: 90, skuCatalog: SKU_CATALOG_DEFAULT });
});

describe('ExpressCalc: режимы', () => {
  it('прямая ссылка открывает режим; неизвестное значение и пустой адрес открывают «Нанесение»', async () => {
    const first = open('/express?t=print');
    expect(pressed()).toBe('Нанесение');
    expect(await screen.findByRole('radiogroup', { name: 'Техника' })).toBeInTheDocument();
    first.unmount();
    const wrong = open('/express?t=zzz');
    expect(pressed()).toBe('Нанесение');
    wrong.unmount();
    open('/express');
    expect(within(modes()).getAllByRole('button').map((b) => b.textContent)).toEqual(['Нанесение', 'Обработки', 'Ткань на тираж', 'Изделие']);
    // Цена видна сразу, без выбора модели
    expect(screen.getByRole('status')).toHaveTextContent('11 500 ₽');
  });

  it('режим пишется в адрес, «назад» возвращает, ввод не теряется', async () => {
    open('/express?studio=1&t=item');
    fireEvent.change(await screen.findByLabelText('Изделие'), { target: { value: 'T-003' } });
    fireEvent.click(mode('Обработки'));
    expect(router.location.search).toBe('?studio=1&t=works');
    fireEvent.change(await screen.findByLabelText('Модель'), { target: { value: 'H-002' } });
    fireEvent.click(mode('Изделие'));
    expect(router.location.search).toBe('?studio=1&t=item');
    expect(screen.getByLabelText('Изделие')).toHaveValue('T-003');
    act(() => { router.navigate(-1); });
    expect(await screen.findByLabelText('Модель')).toHaveValue('H-002');
  });

  it('нанесение: цена за штуку и за тираж', async () => {
    open('/express?t=print');
    expect(await screen.findByRole('status')).toHaveTextContent('11 500 ₽');
    fireEvent.change(screen.getByLabelText('Тираж, шт'), { target: { value: '' } });
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('обработки: модель, выбор, прибавка за тираж', async () => {
    open('/express?t=works');
    fireEvent.change(await screen.findByLabelText('Модель'), { target: { value: 'T-003' } });
    fireEvent.click(screen.getByRole('button', { name: /Петля для\sвешалки/ }));
    fireEvent.click(screen.getByRole('button', { name: /Двойная отстрочка/ }));
    expect(screen.getByRole('status')).toHaveTextContent('13 005 ₽');
  });

  it('ткань на тираж: таблица расхода', async () => {
    open('/express?t=fabric');
    fireEvent.change(await screen.findByLabelText('Модель'), { target: { value: 'T-003' } });
    fireEvent.change(screen.getByLabelText('Поставщик'), { target: { value: 'Медас' } });
    fireEvent.change(screen.getByLabelText('Ткань'), { target: { value: 'medas-kulirnaya-100-160' } });
    const row = screen.getAllByRole('row')[1];
    expect(row).toHaveTextContent('84 м');
    expect(row).toHaveTextContent('25,5 кг');
    expect(row).toHaveTextContent('25 798 ₽');
  });
});
