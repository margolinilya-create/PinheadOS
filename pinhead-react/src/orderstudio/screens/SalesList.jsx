import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useShallow } from 'zustand/react/shallow';
import { useAuthStore } from '../../store/useAuthStore';
import { useStore } from '../../store/useStore';
import { Icon } from '../../ui/Icon';
import { ListMenu, OptionGroup } from '../../ui/ListMenu';
import { BoardSkeleton, HeadAction, PageHead, RowsSkeleton } from '../../ui/kit';
import { SearchField } from '../../ui/SearchField';
import ui from '../../ui/theme.module.css';
import { pluralize } from '../../utils/i18n';
import { LIST_LIMIT } from '../api/salesOrders';
import { canCreateOrders, canSeeLaunchQueue, isSalesLead, ordersLabel } from '../layout/orderNav';
import ReturnDialog from '../launch/ReturnDialog';
import { finishOrder } from '../launch/finishOrder';
import { returnOrder } from '../launch/returnOrder';
import { useSalesStore } from '../store/useSalesStore';
import { OrderBoard } from './orders/OrderBoard';
import { OrderTable } from './orders/OrderTable';
import styles from './orders/Orders.module.css';
import { useDraftReadiness } from './orders/useDraftReadiness';
import { DUE_LABELS, PAY_LABELS, STAGES, filterFromParams, filterSalesList, stageOf } from './salesListFilter';
import { readSalesView, saveSalesView } from './salesView';
import { openNewOrder } from './newOrder';

const VIEWS = [['board', 'Доска'], ['list', 'Список']];
const SORTS = [{ value: 'updated', label: 'Недавно изменённые' }, { value: 'due', label: 'По\u00a0сроку сдачи' }];
const optionsOf = (labels, count) => Object.entries(labels).map(([value, label]) => ({ value, label, count: count(value) }));

/**
 * Заказы раздела доской или списком. Видимость строк решает RLS (продавец —
 * свои, руководство — все); экран добавляет поиск, этап и фильтры. Они живут
 * в адресе: ссылка на отфильтрованные заказы открывает их же.
 */
export default function SalesList() {
  const [params, setParams] = useSearchParams();
  const [view, setView] = useState(readSalesView);
  const user = useAuthStore((s) => s.user);
  const { list, listLoading, listFailed, loadList } = useSalesStore(useShallow((s) => ({
    list: s.list,
    listLoading: s.listLoading,
    listFailed: s.listFailed,
    loadList: s.loadList,
  })));
  const catalogs = useStore(useShallow((s) => ({
    skuCatalog: s.skuCatalog, suppliers: s.suppliers ?? [], fabricsCatalog: s.fabricsCatalog,
  })));

  useEffect(() => { loadList(); }, [loadList]);

  const readiness = useDraftReadiness(list);
  /** Заказ, которому пишут причину возврата */
  const [returning, setReturning] = useState(null);
  const orderOf = (row) => ({ id: row.id, number: row.order_number || 'без номера' });
  /** Карточка переехала в другую колонку — фокус за ней */
  const reloadAndFocus = async (row) => {
    await loadList();
    requestAnimationFrame(() => document.querySelector(`[data-order="${row.order_number}"]`)?.focus());
  };
  const moveOrder = async (row, run) => {
    if (run === 'return') setReturning(row);
    else if (await finishOrder(orderOf(row))) await reloadAndFocus(row);
  };
  const submitReturn = async (reason) => {
    if (!await returnOrder(orderOf(returning), reason)) return false;
    setReturning(null);
    void reloadAndFocus(returning);
    return true;
  };

  const lead = isSalesLead(user);
  const launcher = canSeeLaunchQueue(user);
  // МС без признака продавца своих заказов не заводит (`orders_insert`)
  const canCreate = canCreateOrders(user);
  const filter = filterFromParams(params, lead);
  const uid = user?.id ?? null;
  // Строк не больше LIST_LIMIT — фильтры и счётчики на каждом рендере дёшевы
  const countWith = (patch) => filterSalesList(list, { ...filter, ...patch }, uid).length;
  const rows = filterSalesList(list, filter, uid);
  const stage = filter.status ? stageOf(filter.status) : '';
  // Пресет «К запуску» (К22): ждут запуска у МС и руководства производства
  const queue = launcher && filter.status === 'ready_to_launch';
  /** Заказ, ждущий запуска, у МС открывается на экране запуска, прочие — в карточке */
  const rowPath = (o) => (launcher && o.status === 'ready_to_launch' ? `/sales/${o.id}/launch` : `/sales/${o.id}`);

  const withParams = (patch) => {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(patch)) {
      if (value) next.set(key, value); else next.delete(key);
    }
    return next;
  };
  const patchParams = (patch) => setParams(withParams(patch), { replace: true });
  const toggle = (key) => (value) => patchParams({ [key]: params.get(key) === value ? '' : value });
  const pathWith = (patch) => `/sales?${withParams(patch)}`;
  const changeView = (next) => { setView(next); saveSalesView(next); };

  const chosen = [
    filter.pay && ['pay', PAY_LABELS[filter.pay]],
    filter.due && ['due', DUE_LABELS[filter.due]],
  ].filter(Boolean);
  const narrowed = !!filter.query.trim() || chosen.length > 0 || filter.mine || !!filter.manager;
  const resetFilters = () => patchParams({ q: '', pay: '', due: '', mine: '', mgr: '' });

  const managers = [...new Set(list.map((o) => o.manager_name).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ru'));
  const managerOptions = [
    { value: '', label: 'Все менеджеры', count: countWith({ mine: false, manager: '' }) },
    { value: 'mine', label: 'Мои заказы', count: countWith({ mine: true, manager: '' }) },
    ...managers.map((m) => ({ value: `mgr:${m}`, label: m, count: countWith({ mine: false, manager: m }) })),
  ];
  const managerValue = filter.mine ? 'mine' : filter.manager && `mgr:${filter.manager}`;
  const pickManager = (value) => patchParams({ mine: value === 'mine' ? '1' : '', mgr: value.startsWith('mgr:') ? value.slice(4) : '' });

  const waiting = rows.filter((o) => o.status === 'ready_to_launch').length;
  const total = `${rows.length}\u00a0${pluralize(rows.length, 'заказ', 'заказа', 'заказов')}`;
  const waitingText = waiting > 0 && !stage ? `, ${waiting}\u00a0${pluralize(waiting, 'ждёт', 'ждут', 'ждут')} запуска` : '';
  const firstLoad = listLoading && list.length === 0;
  const isBoard = view === 'board';

  return (
    <>
      <PageHead
        live
        title={queue ? 'К запуску' : ordersLabel(user)}
        text={firstLoad ? 'Загружаем заказы' : listFailed && !list.length ? 'Заказы не\u00a0загрузились' : `${total}${waitingText}`}
        actions={(
          <>
            <HeadAction icon="calculator" label="Экспресс-расчёт" to="/express" />
            <HeadAction icon="swatch" label={'Ткани и\u00a0поставщики'} to="/fabrics" />
            {canCreate && <HeadAction primary icon="plus" label="Новый заказ" onClick={openNewOrder} />}
          </>
        )}
      >
        <SearchField label="Поиск по клиенту и номеру" placeholder="Клиент или номер" value={filter.query} onChange={(q) => patchParams({ q })} />
        {lead && (
          <ListMenu
            name="Менеджеры"
            label={filter.mine ? 'Мои заказы' : filter.manager || 'Менеджеры'}
            active={!!managerValue}
          >
            <OptionGroup title="Менеджеры" options={managerOptions} value={managerValue} onPick={pickManager} />
          </ListMenu>
        )}
        <ListMenu name="Фильтры" label="Фильтры" icon="filter" active={chosen.length > 0} count={chosen.length} wide>
          <OptionGroup chips title="Оплата" options={optionsOf(PAY_LABELS, (pay) => countWith({ pay }))} value={filter.pay} onPick={toggle('pay')} />
          <OptionGroup chips title="Срок сдачи" options={optionsOf(DUE_LABELS, (due) => countWith({ due }))} value={filter.due} onPick={toggle('due')} />
          {!isBoard && <OptionGroup chips title="Порядок" options={SORTS} value={filter.sort} onPick={(v) => patchParams({ sort: v === 'due' ? 'due' : '' })} />}
        </ListMenu>
        <div className={styles.views} role="group" aria-label="Вид">
          {VIEWS.map(([key, label]) => (
            <button key={key} type="button" aria-pressed={view === key} aria-label={label} title={label} onClick={() => changeView(key)}>
              <Icon name={key} />
            </button>
          ))}
        </div>
      </PageHead>
      {(!isBoard || stage) && (
        <nav className={`${ui.surface} ${styles.stages}`} aria-label="Этап">
          {[{ key: '', label: 'Все' }, ...STAGES].map((s) => (
            <Link key={s.key} to={pathWith({ status: s.key })} replace aria-current={s.key === stage ? 'true' : undefined}>
              {s.key && <span className={styles.dot} data-stage={s.key} />}{s.label}<small>{countWith({ status: s.key })}</small>
            </Link>
          ))}
        </nav>
      )}
      {chosen.length > 0 && (
        <div className={styles.chosen} role="group" aria-label="Выбранные фильтры">
          {chosen.map(([key, label]) => (
            <button key={key} type="button" aria-label={`Убрать фильтр: ${label}`} onClick={() => patchParams({ [key]: '' })}>{label}<Icon name="x" /></button>
          ))}
        </div>
      )}

      {firstLoad ? (isBoard ? <BoardSkeleton /> : <RowsSkeleton />)
        : listFailed && list.length === 0 ? (
          <div className={`${ui.surface} ${styles.empty}`} role="alert">
            <b>Заказы не&nbsp;загрузились</b>
            <p>Проверьте связь и&nbsp;попробуйте ещё раз.</p>
            <button type="button" className={ui.btn} onClick={loadList}><Icon name="refresh" />Повторить</button>
          </div>
        ) : rows.length === 0 && narrowed ? (
          <div className={`${ui.surface} ${styles.empty}`}>
            <b>Ничего не&nbsp;нашлось</b>
            <p>Проверьте номер или&nbsp;название клиента либо снимите фильтры.</p>
            <button type="button" className={ui.btn} onClick={resetFilters}>Сбросить фильтры</button>
          </div>
        ) : rows.length === 0 && queue ? (
          <div className={`${ui.surface} ${styles.empty}`}>
            <b>Заказов к&nbsp;запуску нет&nbsp;— менеджеры ещё не&nbsp;отправили</b>
            <p>Отправленные заказы появятся здесь по&nbsp;сроку сдачи.</p>
          </div>
        ) : list.length === 0 ? (
          <div className={`${ui.surface} ${styles.empty}`}>
            <b>{canCreate ? 'Заказов пока нет' : 'Заказов в работе пока нет'}</b>
            <p>{canCreate ? 'Начните с\u00a0нового заказа: изделие, клиент и\u00a0доставка, ТЗ и\u00a0цена\u00a0— на\u00a0одном экране.' : 'Здесь появятся заказы, отправленные в\u00a0работу.'}</p>
          </div>
        ) : isBoard ? (
          <OrderBoard
            rows={rows}
            stage={stage}
            filtered={narrowed}
            allDonePath={pathWith({ status: 'done' })}
            onNewOrder={canCreate ? openNewOrder : undefined}
            catalogs={catalogs}
            showManager={lead}
            rowPath={rowPath}
            user={user}
            readiness={readiness}
            onMove={moveOrder}
          />
        ) : rows.length === 0 ? (
          <div className={`${ui.surface} ${styles.empty}`}><b>На&nbsp;этом этапе заказов нет</b></div>
        ) : <OrderTable rows={rows} catalogs={catalogs} showManager={lead} rowPath={rowPath} readiness={readiness} />}
      {returning && <ReturnDialog onSubmit={submitReturn} onClose={() => setReturning(null)} />}

      {list.length >= LIST_LIMIT && (
        <p className={styles.limit}>Показаны {LIST_LIMIT} последних изменённых заказов.</p>
      )}
    </>
  );
}
