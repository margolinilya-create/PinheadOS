import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import ExtrasAccordion from './ExtrasAccordion';

const catalog = [
  { code: 'a', name: 'Кант', price: 1100.1 },
  { code: 'b', name: 'Молния', price: 45.79 },
  { code: 'c', name: 'Шнур', price: 0.2 },
];

describe('ExtrasAccordion', () => {
  it('сумма и цены обработок — целые рубли, без хвоста сложения дробей', () => {
    render(<ExtrasAccordion sku={null} extras={['a', 'b', 'c']} extrasCatalog={catalog} toggleExtra={() => {}} />);
    expect(screen.getByText(/Обработки:/).textContent.replace(/\s/g, ' ')).toBe('Обработки: +1 146 ₽ за штуку, выбрано 3');
    expect(screen.getByRole('checkbox', { name: 'Молния' }).textContent.replace(/\s/g, ' ')).toContain('+46 ₽');
  });
});
