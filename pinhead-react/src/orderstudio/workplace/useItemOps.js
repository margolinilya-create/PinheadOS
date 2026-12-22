import { useEffect, useRef } from 'react';
import { confirm } from '../../store/useConfirmStore';
import { useStore } from '../../store/useStore';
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
 * Действия с изделиями заказа. Удаление и разнесение уходят в базу
 * автосохранением без отмены, поэтому сначала спрашивают. После них фокус —
 * на соседней плитке: кнопка, которую нажали, исчезла вместе с изделием.
 */
export function useItemOps(items, select) {
  const edit = useSalesStore((s) => s.edit);
  const focusId = useRef(null);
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

  const remove = async (key, selectedKey) => {
    const index = items.findIndex((it) => it.key === key);
    const ok = await confirm({
      title: `Удалить «${itemTitle(items[index])}»?`,
      message: 'Нанесения и\u00a0бирки удалятся вместе с\u00a0изделием',
      confirmLabel: 'Удалить изделие',
      variant: 'danger',
    });
    if (!ok) return;
    const neighbour = items[index + 1] ?? items[index - 1];
    focusId.current = neighbour ? itemTileId(neighbour.key) : ADD_ITEM_ID;
    edit((o) => ({ ...o, items: o.items.filter((it) => it.key !== key) }));
    if (key === selectedKey) select(neighbour?.key ?? null);
  };

  return { setItem, add, copyColor, split, remove };
}
