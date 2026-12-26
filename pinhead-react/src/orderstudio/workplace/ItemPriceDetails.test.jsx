import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import ItemPriceDetails from './ItemPriceDetails';

const price = {
  qty: 10, unit: 1000, total: 10000, manual: false, labels_unit: 20, pack_unit: 0, hardware_unit: 30,
  prints: [{ key: 'p1', unit: 100, qty: 10 }, { key: 'p2', unit: 200, qty: 5 }],
};
const value = (name) => screen.getByText(name).nextElementSibling.textContent.replace(/\s/g, ' ');

describe('ItemPriceDetails', () => {
  it('строки складываются в цену за штуку; нанесение на часть тиража — в пересчёте на штуку', () => {
    render(<ItemPriceDetails price={price} />);
    expect(value(/^Изделие/)).toBe('750 ₽');
    expect(value(/^Фурнитура/)).toBe('+30 ₽');
    expect(value('Нанесения')).toBe('+200 ₽');
    expect(value('Бирки')).toBe('+20 ₽');
    expect(screen.queryByText('Упаковка')).toBeNull();
    expect(value(/^Итого/)).toBe('10 000 ₽');
  });

  it('своя цена — без разбора по частям', () => {
    render(<ItemPriceDetails price={{ ...price, manual: true }} />);
    expect(screen.getByText('Поставлена вручную')).toBeInTheDocument();
    expect(screen.queryByText('Нанесения')).toBeNull();
  });
});
