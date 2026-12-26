import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ChecklistView from './ChecklistView';

const it_ = (id, blocking, text, href = null) => ({ id, ok: false, blocking, text, href });

describe('ChecklistView', () => {
  const show = (items, ref) => render(<MemoryRouter><ChecklistView order={{ items: [] }} items={items} firstRef={ref} /></MemoryRouter>);

  it('только незакрытые, обязательные сверху; пункт со ссылкой ведёт на место правки, первый принимает фокус', () => {
    const ref = { current: null };
    show([
      it_('margin', false, 'Маржа 10 % ниже порога 25 %'),
      it_('client', true, 'Укажите клиента', '?tab=client'),
      { ...it_('ok', true, 'Готово'), ok: true },
    ], ref);
    const rows = screen.getAllByRole('listitem');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent('Нужно заполнить: Укажите клиента');
    expect(rows[1]).toHaveTextContent('Обратите внимание: Маржа 10 % ниже порога 25 %');
    const link = screen.getByRole('link', { name: /Укажите клиента/ });
    expect(link).toHaveAttribute('href', '/?tab=client');
    expect(ref.current).toBe(link);
    link.focus();
    expect(link).toHaveFocus();
  });

  it('первый обязательный без ссылки (МС) тоже принимает фокус', () => {
    const ref = { current: null };
    show([it_('client', true, 'Не указан клиент — верните менеджеру')], ref);
    expect(screen.queryByRole('link')).toBeNull();
    ref.current.focus();
    expect(document.activeElement).toHaveTextContent('Не указан клиент — верните менеджеру');
  });

  it('пусто — «Чек-лист пройден»', () => {
    show([{ ...it_('ok', true, 'Готово'), ok: true }]);
    expect(screen.getByText('Чек-лист пройден. ТЗ соберётся в PDF при отправке.')).toBeInTheDocument();
    expect(screen.queryByRole('list')).toBeNull();
  });
});
