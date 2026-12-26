import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import PackFields from './PackFields';
import TzFields from './TzFields';
import { newSalesItem, newSalesOrder } from '../model/factory';
import { useSalesStore, __resetSalesStoreForTests } from '../store/useSalesStore';

/** Поля по надобности: лишнего на виду нет, но заполненное всегда названо */
const pack = (patch, orderPack = 'none') => {
  const item = newSalesItem({ key: 'a', ...patch });
  useSalesStore.setState({ current: newSalesOrder({ id: 'o-1', packaging: orderPack, items: [item] }) });
  render(<PackFields item={item} onChange={vi.fn()} />);
};
const visible = (name) => {
  const el = screen.queryByLabelText(name);
  return !!el && !el.closest('details:not([open])');
};

describe('PackFields', () => {
  beforeEach(() => __resetSalesStoreForTests());

  it('без упаковки дополнительных полей нет', () => {
    pack({ packaging: 'none' });
    expect(screen.queryByLabelText('Ширина, мм')).toBeNull();
    expect(screen.queryByText('Размер, стикер и описание')).toBeNull();
  });

  it('без упаковки, но поля уже заполнены — видно, что внутри', () => {
    pack({ packaging: 'none', sticker_place: 'Справа сверху' });
    expect(screen.getByText('Заполнено: место стикера')).toBeInTheDocument();
  });

  it('пакет заказа — поля под раскрытием; печать на пакете — размер на виду', () => {
    pack({ packaging: 'inherit' }, 'zip');
    expect(visible('Ширина, мм')).toBe(false);
    expect(screen.getByText('Размер, стикер и описание')).toBeInTheDocument();
  });

  it('печать на пакете просит размер, другая упаковка — описание', () => {
    pack({ packaging: 'zip', spec: { pack_print: true } });
    expect(visible('Ширина, мм')).toBe(true);
    expect(visible('Описание упаковки')).toBe(false);
  });

  it('другая упаковка — описание на виду', () => {
    pack({ packaging: 'other' });
    expect(visible('Описание упаковки')).toBe(true);
    expect(visible('Ширина, мм')).toBe(false);
  });
});

describe('TzFields', () => {
  const show = (patch, asked) => render(<TzFields item={newSalesItem({ key: 'a', ...patch })} asked={asked} onChange={vi.fn()} />);

  it('на виду одно поле, заполненное под раскрытием перечислено', () => {
    show({ sewing_note: 'Двойная строчка', client_pattern: '№ 12' });
    expect(visible(/^Особенности кроя и пошива/)).toBe(true);
    expect(visible('Заметки пошива')).toBe(false);
    expect(screen.getByText('Заполнено: лекало клиента, заметки пошива')).toBeInTheDocument();
  });

  it('пришли по ссылке на раздел — поля раскрыты', () => {
    show({}, true);
    expect(visible('Заметки пошива')).toBe(true);
  });
});
