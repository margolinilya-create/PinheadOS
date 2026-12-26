import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { newSalesItem, newSalesOrder } from '../model/factory';
import { useSalesStore } from '../store/useSalesStore';
import ClientPanel from './ClientPanel';

/**
 * Панель «Заказ и клиент» — «Комментарий к заказу и упаковке» (веха 8, К5). Поле есть, только
 * когда сервер знает `notes` (миграция K): иначе текст молча пропал бы после F5.
 */
function setup({ notes = '', readOnly = false } = {}) {
  const onChange = vi.fn();
  render(<ClientPanel order={newSalesOrder({ notes })} readOnly={readOnly} onChange={onChange} onClose={() => {}} />);
  return { onChange };
}

const field = () => screen.queryByRole('textbox', { name: 'Комментарий к заказу и упаковке' });

/** jsdom без matchMedia: панели (`Drawer`) читают его; «меньше движения» — без анимаций */
const stubMedia = (compact = false) => vi.stubGlobal('matchMedia', (q) => ({
  matches: q.includes('reduced-motion') || (compact && q.includes('760')), media: q, addEventListener() {}, removeEventListener() {},
}));

beforeEach(() => {
  stubMedia();
  useSalesStore.setState({ serverHasNotes: false });
});
afterEach(() => { vi.unstubAllGlobals(); });

describe('ClientPanel — комментарий для цехов', () => {
  it('сервер старше K (нет notes в ответе) — поля нет', () => {
    setup({ notes: 'было' });
    expect(field()).toBeNull();
  });

  it('сервер знает поле — есть, с подсказкой и счётчиком в описании', () => {
    useSalesStore.setState({ serverHasNotes: true });
    setup({ notes: 'Упаковать по 10' });
    const f = field();
    expect(f).toHaveValue('Упаковать по 10');
    expect(f).toHaveAttribute('maxLength', '2000');
    expect(f).toHaveAccessibleDescription(/Видят все цеха/);
    expect(f).toHaveAccessibleDescription(/15 из 2000/);
  });

  it('правка уходит в заказ полем notes', () => {
    useSalesStore.setState({ serverHasNotes: true });
    const { onChange } = setup();
    fireEvent.change(field(), { target: { value: 'Без бирок' } });
    expect(onChange).toHaveBeenCalledWith({ notes: 'Без бирок' });
  });

  it('счётчик — не живой регион; от 1900 знаков — живая строка «Осталось N знаков»', () => {
    useSalesStore.setState({ serverHasNotes: true });
    setup({ notes: 'а'.repeat(1899) });
    expect(screen.getByRole('status')).toHaveTextContent('');
    expect(screen.getByText('1899 из 2000').closest('[aria-live],[role="status"]')).toBeNull();
  });

  it('1998 знаков — «Осталось 2 знака»', () => {
    useSalesStore.setState({ serverHasNotes: true });
    setup({ notes: 'а'.repeat(1998) });
    expect(screen.getByRole('status')).toHaveTextContent('Осталось 2 знака');
  });

  it('не черновик — поле только для чтения (fieldset закрыт)', () => {
    useSalesStore.setState({ serverHasNotes: true });
    setup({ notes: 'текст', readOnly: true });
    expect(field()).toBeDisabled();
  });
});

describe('ClientPanel — основное на виду, остальное в «Дополнительно»', () => {
  const show = (patch = {}) => render(<ClientPanel order={newSalesOrder(patch)} readOnly={false} onChange={() => {}} onClose={() => {}} />);
  const more = () => screen.getByText('Дополнительно').closest('details');

  it('поля прототипа видны сразу, добавленные позже свернуты', () => {
    show({ manager: 'Анна' });
    expect(more()).not.toHaveAttribute('open');
    for (const label of ['Компания или имя', 'Контактное лицо', 'Телефон', 'Почта', 'ИНН', 'Срок сдачи', 'Адрес']) {
      expect(more()).not.toContainElement(screen.getByLabelText(label));
    }
    for (const label of ['Название заказа', 'Сделка Bitrix', 'Менеджер', 'Срочный пошив', 'Упаковка', 'Описание упаковки', 'Без «Честного знака»']) {
      expect(more()).toContainElement(screen.getByLabelText(label));
    }
    expect(more().querySelector('summary').textContent).toBe('Дополнительно');
  });

  it('заполненное внутри названо рядом с заголовком', () => {
    show({ title: 'Мерч', bitrix_id: '[1]', no_chestny_znak: true, discount: { mode: 'pct', value: 10 } });
    expect(more().querySelector('summary')).toHaveTextContent('Заполнено: название, сделка Bitrix, скидка 10 %, без «Честного знака»');
  });

  it('знак вне шрифта ТЗ в названии — поле раскрыто', () => {
    show({ title: 'Мерч ☕' });
    expect(more()).toHaveAttribute('open');
  });

  it('подсказка о сроке — по самой долгой технике заказа; без нанесений ее нет', () => {
    const { unmount } = show({ items: [newSalesItem()] });
    expect(screen.queryByText(/Ориентировочный срок/)).toBeNull();
    unmount();
    const item = newSalesItem();
    show({ items: [{ ...item, prints: [{ id: 'p1', method: 'embroidery' }, { id: 'p2', method: 'dtf' }] }] });
    expect(screen.getByLabelText('Срок сдачи')).toHaveAccessibleDescription(/^Ориентировочный срок по\sтехнике нанесения\s— до\s\d+\sрабочих дней$/);
  });
});
