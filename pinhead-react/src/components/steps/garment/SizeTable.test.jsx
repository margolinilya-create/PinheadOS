import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import SizeTable from './SizeTable';
import { useStore } from '../../../store/useStore';

beforeEach(() => {
  useStore.getState().resetItemFields();
  useStore.setState({ type: 'tshirt', sizes: { M: 3 }, customSizes: [{ label: '5XL', qty: 2 }] });
});

describe('SizeTable — клетки размеров', () => {
  it('у своего размера — название, количество и крестик с именем размера', () => {
    render(<SizeTable />);
    expect(screen.getByRole('textbox', { name: 'Название размера' })).toHaveValue('5XL');
    expect(screen.getByRole('spinbutton', { name: 'Размер 5XL' })).toHaveValue(2);
    expect(screen.getAllByRole('button', { name: 'Удалить размер 5XL' })).toHaveLength(1);
  });

  it('«+» и «−» меняют количество, только чтение их закрывает', () => {
    const { unmount } = render(<SizeTable />);
    fireEvent.click(screen.getByRole('button', { name: 'Увеличить M' }));
    expect(useStore.getState().sizes.M).toBe(4);
    unmount();
    render(<SizeTable readOnly />);
    expect(screen.getByRole('button', { name: 'Увеличить M' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Удалить размер 5XL' })).toBeNull();
  });
});
