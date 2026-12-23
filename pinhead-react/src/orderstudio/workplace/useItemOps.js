import { useEffect, useRef } from 'react';
import { useStore } from '../../store/useStore';
import { toast, useToastStore } from '../../store/useToastStore';
import { newSalesItem } from '../model/factory';
import { duplicateInColor, itemTitle, splitByColor } from '../model/itemOps';
import { useSalesStore } from '../store/useSalesStore';
import { confirmSplit } from './confirmSplit';

/** `id` плитки изделия в ленте — по нему возвращается фокус */
export const itemTileId = (key) => `order-item-${key}`;
export const ADD_ITEM_ID = 'order-item-add';

/**
 * Палитры и ткани на момент действия — подложка нанесений у копии и у разнесения.
 * Читаются в обработчике, а не подпиской: экрану перерисовка по ним не нужна.
 */
const textileCatalogs = () => {
  const { suppliers, fabricsCatalog } = useStore.getState();
  return { suppliers: suppliers ?? [], fabricsCatalog: fabricsCatalog ?? [] };
};

/**
 * Действия с изделиями заказа. Разнесение не отменить, поэтому оно сначала спрашивает; удаление —
 * сразу, с «Вернуть» на 15 секунд. После них фокус — на соседней плитке: кнопка, которую нажали,
 * исчезла вместе с изделием.
 */
export function useItemOps(items, select) {
  const edit = useSalesStore((s) => s.edit);
  const focusId = useRef(null);
  const offers = useRef([]);
  // Ушли с заказа: вернуть изделие уже некуда
  useEffect(() => () => offers.current.forEach((id) => useToastStore.getState().remove(id)), []);
  useEffect(() => {
    if (!focusId.current) return;
    document.getElementById(focusId.current)?.focus();
    focusId.current = null;
  }, [items]);

  const setItem = (key, patch) => edit((o) => ({
    ...o,
    items: o.items.map((it) => (it.key === key ? { ...it, ...patch } : it)),
  }));

  const add = () => {
    const item = newSalesItem();
    edit((o) => ({ ...o, items: [...o.items, item] }));
    select(item.key);
  };

  const copyColor = (key, color) => {
    const copy = duplicateInColor(items.find((it) => it.key === key), color, textileCatalogs());
    focusId.current = itemTileId(copy.key);
    edit((o) => ({ ...o, items: o.items.flatMap((it) => (it.key === key ? [it, copy] : [it])) }));
    select(copy.key);
  };

  const split = async (key) => {
    const item = items.find((it) => it.key === key);
    if (!(await confirmSplit(item))) return;
    const parts = splitByColor(item, textileCatalogs());
    focusId.current = itemTileId(parts[0].key);
    edit((o) => ({ ...o, items: o.items.flatMap((it) => (it.key === key ? parts : [it])) }));
    select(parts[0].key);
  };

  const restore = (item, index, nextKey, wasSelected) => {
    focusId.current = itemTileId(item.key);
    edit((o) => {
      if (o.items.some((it) => it.key === item.key)) return o;
      // Соседа после удаления могли убрать или передвинуть — тогда на прежний номер
      const next = o.items.findIndex((it) => it.key === nextKey);
      const to = next < 0 ? index : next;
      return { ...o, items: [...o.items.slice(0, to), item, ...o.items.slice(to)] };
    });
    if (!useSalesStore.getState().current?.items.some((it) => it.key === item.key)) {
      focusId.current = null;
      toast.error('Изделие не\u00a0вернулось: правки заказа закрыты');
      return;
    }
    if (wasSelected) select(item.key);
  };

  const remove = (key, selectedKey) => {
    const index = items.findIndex((it) => it.key === key);
    const item = items[index];
    if (!item) return;
    const neighbour = items[index + 1] ?? items[index - 1];
    const wasSelected = key === selectedKey;
    focusId.current = neighbour ? itemTileId(neighbour.key) : ADD_ITEM_ID;
    edit((o) => ({ ...o, items: o.items.filter((it) => it.key !== key) }));
    if (wasSelected) select(neighbour?.key ?? null);
    offers.current.push(useToastStore.getState().offer(`Изделие «${itemTitle(item)}» удалено`, {
      label: 'Вернуть',
      run: () => restore(item, index, items[index + 1]?.key, wasSelected),
    }));
  };

  return { setItem, add, copyColor, split, remove };
}
