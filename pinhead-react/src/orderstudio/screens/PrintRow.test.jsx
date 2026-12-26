import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { newSalesPrint } from '../model/factory';
import { useStore } from '../../store/useStore';
import PrintRow from './PrintRow';

const base = { index: 0, itemSizes: [], zones: ['Грудь'], unitPrice: null, qty: 0 };

function setup(over = {}) {
  const props = {
    ...base,
    print: newSalesPrint({ zone: 'Грудь', width_mm: 120, height_mm: 80, offset_mm: 75, offset_from: 'neck_seam', offset_dir: 'down' }),
    onChange: vi.fn(),
    onRemove: vi.fn(),
    ...over,
  };
  const view = render(<PrintRow {...props} />);
  return { ...props, container: view.container };
}

describe('PrintRow — нанесение на холсте (веха 5а)', () => {
  it('placed: зона и мм только для чтения, отступ с холста текстом, «Изменить на холсте»', () => {
    const onOpenDesign = vi.fn();
    setup({ placed: true, onOpenDesign });
    expect(screen.getByLabelText('Зона')).toHaveAttribute('readonly');
    expect(screen.getByLabelText('Ширина, мм')).toHaveAttribute('readonly');
    expect(screen.getByLabelText('Высота, мм')).toHaveAttribute('readonly');
    expect(screen.getByText(/отступ 75 мм от шва горловины/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Изменить на холсте' }));
    expect(onOpenDesign).toHaveBeenCalledTimes(1);
  });

  it('не на холсте: поля правятся, ссылка «Поставить на изделие →»', () => {
    const props = setup({ onOpenDesign: vi.fn() });
    expect(screen.getByLabelText('Ширина, мм')).not.toHaveAttribute('readonly');
    fireEvent.change(screen.getByLabelText('Ширина, мм'), { target: { value: '90' } });
    expect(props.onChange).toHaveBeenCalledWith({ width_mm: 90 });
    expect(screen.getByRole('button', { name: 'Поставить на изделие →' })).toBeInTheDocument();
  });

  it('без onOpenDesign ссылки нет (как до вехи 5а)', () => {
    setup();
    expect(screen.queryByRole('button', { name: /холсте|на изделие/ })).toBeNull();
    expect(screen.getByRole('button', { name: 'Удалить' })).toBeInTheDocument();
  });

  it('холст только для просмотра (≤ 760): на холсте — «Открыть на холсте», без холста — ссылки нет', () => {
    const onOpenDesign = vi.fn();
    setup({ placed: true, onOpenDesign, designViewOnly: true });
    fireEvent.click(screen.getByRole('button', { name: 'Открыть на холсте' }));
    expect(onOpenDesign).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: /Изменить на холсте|Поставить на изделие/ })).toBeNull();
  });

  it('холст только для просмотра: у строки без холста «Поставить на изделие →» нет — действия не будет', () => {
    setup({ onOpenDesign: vi.fn(), designViewOnly: true });
    expect(screen.queryByRole('button', { name: /холсте|на изделие/ })).toBeNull();
  });

  it('embedded: только редкие поля — техника с ее полями, зона, мм, комментарий и «Удалить» в самом окне', () => {
    setup({ placed: true, embedded: true });
    expect(screen.queryByLabelText('Техника')).toBeNull();
    expect(screen.queryByLabelText('Зона')).toBeNull();
    expect(screen.queryByLabelText('Ширина, мм')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Удалить' })).toBeNull();
    expect(screen.queryByLabelText('Pantone (через запятую)')).toBeNull();
    expect(screen.queryByLabelText('Комментарий')).toBeNull();
    expect(screen.getByLabelText('Где наносим')).toBeInTheDocument();
  });
});

describe('PrintRow — снятая зона (веха 5б, задача 4)', () => {
  const ZONES = [
    { id: 'front', name: 'Грудь', forCategories: null, sortOrder: 1 },
    { id: 'hood', name: 'Капюшон', forCategories: null, sortOrder: 5, active: false },
  ];
  beforeEach(() => useStore.setState({ zonesCatalog: ZONES }));

  it('выбранная снятая зона — в списке с пометкой «снята» и подписью у поля', () => {
    const { container } = setup({ print: newSalesPrint({ zone: 'капюшон ' }) });
    const options = [...container.querySelectorAll('datalist option')];
    expect(options.map((o) => [o.value, o.label])).toContainEqual(['Капюшон', 'Капюшон (снята)']);
    const note = screen.getByText('Зона «Капюшон» снята — новым изделиям не предлагается, в этом заказе остаётся');
    expect(screen.getByLabelText('Зона')).toHaveAttribute('aria-describedby', note.id);
  });

  it('живая зона — без пометки; снятая, но не выбранная, в список не попадает', () => {
    const { container } = setup();
    expect(screen.queryByText(/снята/)).toBeNull();
    expect([...container.querySelectorAll('datalist option')].map((o) => o.value)).toEqual(['Грудь']);
    expect(screen.getByLabelText('Зона')).not.toHaveAttribute('aria-describedby');
  });
});

describe('PrintRow — код зоны (веха 8, К5)', () => {
  const ZONES = [
    { id: 'front', name: 'Грудь', forCategories: null, sortOrder: 1 },
    { id: 'pocket', name: 'Карман', forCategories: null, sortOrder: 2 },
  ];
  beforeEach(() => useStore.setState({ zonesCatalog: ZONES }));

  it('зона из справочника — вместе с названием уходит её код', () => {
    const props = setup();
    fireEvent.change(screen.getByLabelText('Зона'), { target: { value: 'карман' } });
    expect(props.onChange).toHaveBeenCalledWith({ zone: 'карман', zone_id: 'pocket' });
  });

  it('свободный текст — код снимается (null), а не остаётся от прежней зоны', () => {
    const props = setup({ print: newSalesPrint({ zone: 'Грудь', zone_id: 'front' }) });
    fireEvent.change(screen.getByLabelText('Зона'), { target: { value: 'Над карманом слева' } });
    expect(props.onChange).toHaveBeenCalledWith({ zone: 'Над карманом слева', zone_id: null });
  });
});

describe('PrintRow — пределы техники (веха 5в)', () => {
  it('живой регион есть заранее, пустой; размер меньше минимума — текст правила, поля связаны с ним', () => {
    const { container } = setup({ print: newSalesPrint({ method: 'dtf', zone: 'Грудь', width_mm: 120, height_mm: 80 }) });
    const status = container.querySelector('[role="status"][data-size-hint]');
    expect(status).not.toBeNull();
    expect(status.textContent).toBe('');
  });
  it('2 × 1 мм у DTF — подсказка', () => {
    setup({ print: newSalesPrint({ method: 'dtf', zone: 'Грудь', width_mm: 2, height_mm: 1 }) });
    const width = screen.getByLabelText('Ширина, мм');
    expect(width).toHaveAccessibleDescription('Техника «DTF»: меньшая сторона — от 5 мм, сейчас 2 × 1 мм');
  });
});
