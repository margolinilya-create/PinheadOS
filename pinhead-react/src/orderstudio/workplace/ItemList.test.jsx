import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { useState } from 'react';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import * as confirmStore from '../../store/useConfirmStore';
import ItemList from './ItemList';
import ItemPreview from './ItemPreview';
import { useItemOps } from './useItemOps';
import { useSalesStore, __resetSalesStoreForTests } from '../store/useSalesStore';
import { newSalesItem, newSalesOrder } from '../model/factory';

/**
 * Лента изделий и действия с изделием: плитки (`ItemList`), меню превью
 * (`ItemPreview`) и сами действия с подтверждениями и фокусом (`useItemOps`).
 */
vi.mock('../api/salesOrders', async (orig) => ({ ...(await orig()), saveSalesOrder: vi.fn(async () => ({ ok: false })) }));

const HOODIE = 'Худи, Чёрный, 45 шт';
const TEE = 'Футболка, Белый, 10 шт';
const SWEAT = 'Свитшот, Серый, Синий, 7 шт';

const grid = (color, qty) => ({ sizes: ['M'], rows: [{ color, sizes: { M: qty } }] });

function makeItems() {
  return [
    newSalesItem({ key: 'a', product_type: 'Худи', size_grid: grid('Чёрный', 45) }),
    newSalesItem({ key: 'b', product_type: 'Футболка', size_grid: grid('Белый', 10) }),
    newSalesItem({
      key: 'c',
      product_type: 'Свитшот',
      size_grid: { sizes: ['M'], rows: [{ color: 'Серый', sizes: { M: 3 } }, { color: 'Синий', sizes: { M: 4 } }] },
    }),
  ];
}

/** Лента и превью так, как их связывает рабочее место */
function Harness({ first, readOnly, onSelect }) {
  const order = useSalesStore((s) => s.current);
  const [selectedKey, setSelected] = useState(first);
  const select = (key) => { onSelect(key); setSelected(key); };
  const ops = useItemOps(order.items, select);
  const item = order.items.find((it) => it.key === selectedKey) ?? order.items[0];
  return (
    <>
      <ItemList items={order.items} selectedKey={item.key} onSelect={select} onAdd={ops.add} onRemove={(key) => ops.remove(key, item.key)} readOnly={readOnly} />
      <ItemPreview
        key={item.key}
        order={order}
        item={item}
        catalogs={null}
        readOnly={readOnly}
        onOpenDesign={() => {}}
        onOpenTz={() => {}}
        onCopyColor={(color) => ops.copyColor(item.key, color)}
        onSplit={() => ops.split(item.key)}
        onRemove={() => ops.remove(item.key, item.key)}
      />
    </>
  );
}

function setup({ items = makeItems(), first = 'a', readOnly = false } = {}) {
  useSalesStore.setState({ current: newSalesOrder({ id: 'o-1', items }), currentLoading: false, saveState: 'clean' });
  const onSelect = vi.fn();
  const utils = render(<Harness first={first} readOnly={readOnly} onSelect={onSelect} />);
  return { ...utils, onSelect };
}

const items = () => useSalesStore.getState().current.items;
const list = () => screen.getByRole('list', { name: 'Изделия заказа' });
const tile = (title) => within(list()).getByRole('button', { name: title });
const queryTile = (title) => within(list()).queryByRole('button', { name: title });
const openActions = (title) => fireEvent.click(screen.getByRole('button', { name: `Действия с изделием «${title}»` }));
const menuItem = (name) => screen.getByRole('button', { name });
/** Пункты меню и подписи с неразрывными пробелами */
const COPY = /^Копия в\s+другом цвете…$/;
const plain = (text) => text.replace(/\u00a0/g, ' ');

beforeEach(() => { __resetSalesStoreForTests(); });
afterEach(() => { vi.restoreAllMocks(); });

describe('ItemList — изделия заказа', () => {
  it('список с названиями изделий, у выбранного aria-current', () => {
    setup();
    expect(within(list()).getAllByRole('listitem')).toHaveLength(3);
    expect(tile(HOODIE)).toHaveAttribute('aria-current', 'true');
    expect(tile(TEE)).not.toHaveAttribute('aria-current');
  });

  it('клик по плитке выбирает изделие, «Добавить изделие» добавляет и выбирает новое', () => {
    const { onSelect } = setup();
    fireEvent.click(tile(TEE));
    expect(onSelect).toHaveBeenCalledWith('b');
    fireEvent.click(screen.getByRole('button', { name: 'Добавить изделие' }));
    expect(items()).toHaveLength(4);
    expect(onSelect).toHaveBeenLastCalledWith(items()[3].key);
  });

  it('меню действий названо по изделию; «Разнести» только у многоцветного', () => {
    setup();
    openActions(HOODIE);
    expect(menuItem(COPY)).toBeInTheDocument();
    expect(menuItem('Удалить изделие')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Разнести по/ })).toBeNull();
    fireEvent.click(tile(SWEAT));
    openActions(SWEAT);
    expect(menuItem(/^Разнести по\s+цветам$/)).toBeInTheDocument();
  });

  it('Escape закрывает меню и возвращает фокус на кнопку меню', () => {
    setup();
    openActions(HOODIE);
    fireEvent.keyDown(menuItem(COPY), { key: 'Escape' });
    expect(screen.queryByRole('button', { name: COPY })).toBeNull();
    expect(screen.getByRole('button', { name: `Действия с изделием «${HOODIE}»` })).toHaveFocus();
  });

  it('копия в другом цвете: окно «Цвет нового изделия», копия встаёт следом и получает фокус', async () => {
    setup();
    openActions(HOODIE);
    fireEvent.click(menuItem(COPY));
    const dialog = await screen.findByRole('dialog');
    const input = within(dialog).getByLabelText('Цвет нового изделия');
    expect(input).toHaveFocus();
    const create = within(dialog).getByRole('button', { name: 'Создать изделие' });
    expect(create).toBeDisabled();
    fireEvent.change(input, { target: { value: '  Красный ' } });
    fireEvent.click(create);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(items()).toHaveLength(4);
    expect(items()[1].size_grid.rows.map((r) => r.color)).toEqual(['Красный']);
    await waitFor(() => expect(tile('Худи, Красный, 0 шт')).toHaveFocus());
    expect(tile('Худи, Красный, 0 шт')).toHaveAttribute('aria-current', 'true');
  });

  it('удаление из меню спрашивает подтверждение с названием; отказ — изделие на месте', async () => {
    const confirm = vi.spyOn(confirmStore, 'confirm').mockResolvedValue(false);
    setup();
    openActions(HOODIE);
    fireEvent.click(menuItem('Удалить изделие'));
    await waitFor(() => expect(confirm).toHaveBeenCalled());
    const opts = confirm.mock.calls[0][0];
    expect(plain(`${opts.title} ${opts.message}`)).toBe('Удалить «Худи, Чёрный, 45 шт»? Нанесения и бирки удалятся вместе с изделием');
    expect(opts.confirmLabel).toBe('Удалить изделие');
    expect(items()).toHaveLength(3);
  });

  it('удаление с плитки: confirm, изделие уходит, фокус на соседней плитке, выбор не меняется', async () => {
    const confirm = vi.spyOn(confirmStore, 'confirm').mockResolvedValue(true);
    const { onSelect } = setup();
    fireEvent.click(within(list()).getByRole('button', { name: `Удалить ${TEE}` }));
    await waitFor(() => expect(tile(SWEAT)).toHaveFocus());
    expect(confirm.mock.calls[0][0]).toMatchObject({ title: `Удалить «${TEE}»?`, confirmLabel: 'Удалить изделие', variant: 'danger' });
    expect(queryTile(TEE)).toBeNull();
    expect(items().map((it) => it.key)).toEqual(['a', 'c']);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('удаление выбранного последним — выбор и фокус на предыдущем', async () => {
    vi.spyOn(confirmStore, 'confirm').mockResolvedValue(true);
    const { onSelect } = setup({ first: 'c' });
    openActions(SWEAT);
    fireEvent.click(menuItem('Удалить изделие'));
    await waitFor(() => expect(tile(TEE)).toHaveFocus());
    expect(onSelect).toHaveBeenCalledWith('b');
  });

  it('единственное изделие с плитки не удалить', () => {
    setup({ items: makeItems().slice(0, 1) });
    expect(screen.queryByRole('button', { name: `Удалить ${HOODIE}` })).toBeNull();
  });

  it('разнесение спрашивает подтверждение со списком цветов; фокус на первом новом', async () => {
    const confirm = vi.spyOn(confirmStore, 'confirm').mockResolvedValue(true);
    setup({ first: 'c' });
    openActions(SWEAT);
    fireEvent.click(menuItem(/^Разнести по\s+цветам$/));
    await waitFor(() => expect(items()).toHaveLength(4));
    const opts = confirm.mock.calls[0][0];
    expect(opts.message).toContain('Изделий станет 2: Серый, Синий. Нанесения скопируются');
    expect(opts.confirmLabel).toBe('Разнести на 2 изделия');
    await waitFor(() => expect(tile('Свитшот, Серый, 3 шт')).toHaveFocus());
    expect(tile('Свитшот, Синий, 4 шт')).toBeInTheDocument();
  });

  it('readOnly: только выбор изделия, без добавления, удаления и действий', () => {
    const { onSelect } = setup({ readOnly: true });
    expect(screen.queryByRole('button', { name: 'Добавить изделие' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Удалить/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Действия с изделием/ })).toBeNull();
    fireEvent.click(tile(TEE));
    expect(onSelect).toHaveBeenCalledWith('b');
  });

  it('XSS: название из разметки выводится текстом', () => {
    const evil = '<img src=x onerror=alert(1)>';
    const { container } = setup({ items: [newSalesItem({ key: 'x', product_type: evil, size_grid: grid(evil, 1) })], first: 'x' });
    expect(container.querySelector('img[src="x"]')).toBeNull();
    expect(container.querySelector('[onerror]')).toBeNull();
    expect(tile(`${evil}, ${evil}, 1 шт`)).toBeInTheDocument();
  });
});
