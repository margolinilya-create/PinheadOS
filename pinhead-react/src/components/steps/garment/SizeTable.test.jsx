import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import SizeTable from './SizeTable';
import { useStore } from '../../../store/useStore';

beforeEach(() => {
  useStore.getState().resetItemFields();
  useStore.setState({ type: 'tshirt', sizes: { M: 3 }, customSizes: [{ label: '7XL', qty: 2 }] });
});

describe('SizeTable — клетки размеров', () => {
  it('у своего размера — название, количество и крестик с именем размера', () => {
    render(<SizeTable />);
    expect(screen.getByRole('textbox', { name: 'Название размера' })).toHaveValue('7XL');
    expect(screen.getByRole('spinbutton', { name: 'Размер 7XL' })).toHaveValue(2);
    expect(screen.getAllByRole('button', { name: 'Удалить размер 7XL' })).toHaveLength(1);
  });

  it('«+» и «−» меняют количество, только чтение их закрывает', () => {
    const { unmount } = render(<SizeTable />);
    fireEvent.click(screen.getByRole('button', { name: 'Увеличить M' }));
    expect(useStore.getState().sizes.M).toBe(4);
    unmount();
    render(<SizeTable readOnly />);
    expect(screen.getByRole('button', { name: 'Увеличить M' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Удалить размер 7XL' })).toBeNull();
  });
});

describe('SizeTable — большие размеры и изделие без размеров', () => {
  it('4XL, 5XL и 6XL — обычные клетки, без «Добавить размер»', () => {
    useStore.setState({ customSizes: [] });
    render(<SizeTable />);
    for (const size of ['4XL', '5XL', '6XL']) {
      fireEvent.click(screen.getByRole('button', { name: `Увеличить ${size}` }));
      expect(useStore.getState().sizes[size]).toBe(1);
    }
  });

  it('тираж шопера не заполнен — поле пустое, а не «1»', () => {
    useStore.setState({ type: 'shopper', sizes: {}, customSizes: [] });
    render(<SizeTable />);
    const field = screen.getByRole('spinbutton', { name: 'Тираж' });
    expect(field).toHaveValue(null);
    fireEvent.change(field, { target: { value: '50' } });
    expect(field).toHaveValue(50);
    fireEvent.change(field, { target: { value: '' } });
    expect(field).toHaveValue(null);
  });
});
