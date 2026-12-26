import { lazy, Suspense, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import ErrorBoundary from '../../components/shared/ErrorBoundary';
import { useStore } from '../../store/useStore';
import { Dialog } from '../../ui/Drawer';
import { Icon } from '../../ui/Icon';
import kit from '../../ui/kit.module.css';
import ui from '../../ui/theme.module.css';
import { pluralize } from '../../utils/i18n';
import { sectionId } from '../model/itemHref';
import { itemTitle } from '../model/itemOps';
import { unplacedCount } from '../design/model/layoutMark';
import { itemColor, itemQty } from './itemSummary';
import styles from './Order.module.css';

/** Виды флэта с макетами — ленивым чанком: очистка SVG и кэши картинок не нужны первому показу */
const FlatViews = lazy(() => import('../design/preview/FlatViews'));
const ColorCopyDialog = lazy(() => import('./ColorCopyDialog'));

const printsText = (n) => (n ? `${n}\u00a0${pluralize(n, 'нанесение', 'нанесения', 'нанесений')}` : '');

/** Кадр вида — кнопка в панель «Нанесения»: править, а где правки нет — посмотреть */
function ViewTile({ name, count, src, alt, empty = null, viewOnly, onOpen }) {
  const action = count > 0 ? 'править' : 'поставить нанесение';
  return (
    <button
      type="button"
      className={styles.view}
      aria-label={`${name}: ${[viewOnly ? 'посмотреть' : action, printsText(count)].filter(Boolean).join(', ')}`}
      onClick={onOpen}
    >
      <span className={styles.stage}>{src ? <img src={src} alt={alt} /> : empty}</span>
      <span className={styles.viewName}><b>{name}</b>{count > 0 && <small>{printsText(count)}</small>}</span>
    </button>
  );
}

/**
 * Превью выбранного изделия: перед и спина с макетами, действия изделия.
 * Пока силуэты грузятся или модель не выбрана — пустые кадры; силуэта у модели нет — так и написано.
 * `compact` — телефон: нанесения там только смотрят.
 */
export default function ItemPreview({ order, item, catalogs, catalogsFailed = false, readOnly, compact = false, onOpenDesign, onOpenTz, onCopyColor, onSplit, onRemove }) {
  const [menu, setMenu] = useState(false);
  const menuBtn = useRef(null);
  const [copying, setCopying] = useState(false);
  const pictures = useStore(useShallow((s) => ({
    skuCatalog: s.skuCatalog ?? [], suppliers: s.suppliers ?? [], fabricsCatalog: s.fabricsCatalog ?? [],
  })));
  const name = item.product_type.trim() || 'Новое изделие';
  const color = itemColor(item);
  const qty = itemQty(item);
  const title = itemTitle(item);
  const unplaced = item.flat_id ? unplacedCount([item]) : 0;
  const tile = (view, label, src, count, empty) => (
    <ViewTile
      key={view}
      name={label}
      src={src}
      count={count}
      empty={empty}
      alt={`${name}${color ? `, ${color}` : ''}: ${label.toLowerCase()}`}
      viewOnly={readOnly || compact}
      onOpen={() => onOpenDesign({ view })}
    />
  );
  const frames = (empty) => <div className={styles.views}>{tile('front', 'Перед', '', 0, empty)}{tile('back', 'Спина', '', 0, empty)}</div>;
  const plain = item.sku_code
    ? <div className={styles.views}>{tile('front', 'Изделие', '', item.prints.length, 'Нет силуэта')}</div>
    : frames(<Icon name="shirt" />);
  // Нажатый пункт исчезает вместе с меню, а окно по закрытии возвращает фокус туда, где он был
  const act = (run) => { menuBtn.current.focus(); setMenu(false); run(); };

  return (
    <section id={sectionId('item')} className={`${kit.card} ${styles.preview}`} aria-label={`Превью: ${name}`}>
      <div className={styles.previewHead}>
        <h2 tabIndex={-1}>
          <span>{name}</span>
          <small>{[color, qty > 0 && `${qty.toLocaleString('ru-RU')}\u00a0шт`].filter(Boolean).join(', ') || 'не\u00a0заполнено'}</small>
        </h2>
        <button type="button" className={`${ui.btn} ${ui.sm}`} onClick={onOpenTz}><Icon name="file" />Открыть ТЗ</button>
        {!readOnly && order.items.length > 1 && (
          <button type="button" className={kit.iconBtn} aria-label="Удалить изделие" title="Удалить изделие" onClick={onRemove}><Icon name="trash" /></button>
        )}
        {!readOnly && (
          // Escape из любой кнопки меню закрывает его
          // eslint-disable-next-line jsx-a11y/no-static-element-interactions
          <div
            className={styles.menuBox}
            onKeyDown={(e) => { if (e.key === 'Escape') { setMenu(false); e.currentTarget.querySelector('button').focus(); } }}
            onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setMenu(false); }}
          >
            <button
              ref={menuBtn}
              type="button"
              className={kit.iconBtn}
              aria-label={`Действия с изделием «${title}»`}
              aria-expanded={menu}
              onClick={() => setMenu(!menu)}
            >
              <Icon name="more" />
            </button>
            {menu && (
              <div className={styles.menu}>
                <button type="button" onClick={() => act(() => setCopying(true))}><Icon name="copy" />Копия в&nbsp;другом цвете…</button>
                {item.size_grid.rows.length > 1 && (
                  <button type="button" onClick={() => act(onSplit)}><Icon name="swatch" />Разнести по&nbsp;цветам</button>
                )}
                {order.items.length < 2 && (
                  <button type="button" className={styles.menuDanger} onClick={() => act(onRemove)}><Icon name="trash" />Удалить изделие</button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
      <ErrorBoundary key={item.key} wrap={(notice) => notice} fallback={plain}>
        <Suspense fallback={frames(null)}>
          {catalogs
            ? <FlatViews orderId={order.id} item={item} catalogs={catalogs} skuCatalog={pictures.skuCatalog} className={styles.views} fallback={plain} renderView={tile} />
            : catalogsFailed ? plain : frames(null)}
        </Suspense>
      </ErrorBoundary>
      {unplaced > 0 && <p className={`${kit.note} ${kit.noteWarn}`}>Не&nbsp;размещено на&nbsp;изделии: {unplaced}</p>}
      {copying && (
        <ErrorBoundary
          onLater={() => setCopying(false)}
          wrap={(notice) => <Dialog title="Копия в другом цвете" onClose={() => setCopying(false)}>{notice}</Dialog>}
          fallback={(
            <Dialog title="Копия в другом цвете" onClose={() => setCopying(false)}>
              <p className={`${kit.note} ${kit.noteErr}`} role="alert">Окно не&nbsp;открылось. Обновите страницу</p>
            </Dialog>
          )}
        >
          <Suspense fallback={null}>
            <ColorCopyDialog
              itemName={title}
              onClose={() => setCopying(false)}
              onSubmit={(next) => { setCopying(false); onCopyColor(next); }}
            />
          </Suspense>
        </ErrorBoundary>
      )}
    </section>
  );
}
