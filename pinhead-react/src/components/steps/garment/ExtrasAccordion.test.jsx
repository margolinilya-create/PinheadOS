import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import ExtrasAccordion from './ExtrasAccordion';

const catalog = [
  { code: 'a', name: 'Кант', price: 1100.1 },
  { code: 'b', name: 'Молния', price: 45.79 },
  { code: 'c', name: 'Шнур', price: 12, hardware: true },
];

describe('ExtrasAccordion', () => {
  it('цена — целыми рублями; фурнитура подписана закупкой без наценки', () => {
    render(<ExtrasAccordion sku={null} extras={['a', 'b', 'c']} extrasCatalog={catalog} toggleExtra={() => {}} />);
    const text = (name) => screen.getByRole('checkbox', { name }).textContent.replace(/\s/g, ' ');
    expect(text('Молния')).toContain('46 ₽ в себестоимость');
    expect(text('Шнур')).toContain('12 ₽ по закупке, без наценки');
  });
});
