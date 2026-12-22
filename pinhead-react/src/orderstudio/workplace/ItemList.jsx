import { useShallow } from 'zustand/react/shallow';
import { useStore } from '../../store/useStore';
import { Icon } from '../../ui/Icon';
import kit from '../../ui/kit.module.css';
import { itemPicture } from '../screens/orders/orderFacts';
import { itemTitle } from '../model/itemOps';
import { itemColor, itemQty, readySteps } from './itemSummary';
import { ADD_ITEM_ID, itemTileId } from './useItemOps';
import styles from './Order.module.css';

/** Лента изделий заказа плитками. Удалить с плитки можно, пока изделий больше одного */
export default function ItemList({ items, selectedKey, onSelect, onAdd, onRemove, readOnly = false }) {
  const catalogs = useStore(useShallow((s) => ({
    skuCatalog: s.skuCatalog ?? [], suppliers: s.suppliers ?? [], fabricsCatalog: s.fabricsCatalog ?? [],
  })));
  return (
    <div className={`${kit.card} ${styles.items}`}>
      {/* role явно: Safari снимает роль списка у `ul` без маркеров */}
      {/* eslint-disable-next-line jsx-a11y/no-redundant-roles */}
      <ul role="list" aria-label="Изделия заказа">
        {items.map((item) => {
          const title = itemTitle(item);
          const src = itemPicture(item, catalogs);
          const qty = itemQty(item);
          const started = readySteps(item).some((s) => s.done);
          const ready = readySteps(item).every((s) => s.done);
          return (
            <li key={item.key}>
              <button
                type="button"
                id={itemTileId(item.key)}
                className={styles.item}
                aria-current={item.key === selectedKey ? 'true' : undefined}
                aria-label={title}
                title={title}
                onClick={() => onSelect(item.key)}
              >
                <span className={styles.itemPic}>{src ? <img src={src} alt="" /> : <Icon name="shirt" />}</span>
                <b>{item.product_type.trim() || 'Новое изделие'}</b>
                <small>{qty > 0 ? `${qty.toLocaleString('ru-RU')}\u00a0шт` : itemColor(item) || 'не\u00a0заполнено'}</small>
                {started && !ready && <span className={styles.itemWarn} title="Не заполнены модель, ткань или тираж" />}
              </button>
              {!readOnly && items.length > 1 && (
                <button type="button" className={styles.itemDel} aria-label={`Удалить ${title}`} title="Удалить изделие" onClick={() => onRemove(item.key)}>
                  <Icon name="trash" />
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {!readOnly && (
        <button type="button" id={ADD_ITEM_ID} className={styles.itemAdd} aria-label="Добавить изделие" title="Добавить изделие" onClick={onAdd}>
          <Icon name="plus" />{items.length < 4 && <span>Добавить изделие</span>}
        </button>
      )}
    </div>
  );
}
