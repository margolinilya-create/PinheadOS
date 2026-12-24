import { useSearchParams } from 'react-router-dom';
import { TYPE_NAMES } from '../../data';
import { STATUS_LABELS } from '../../store/useOrdersStore';
import { Icon } from '../../ui/Icon';
import { Empty, Select } from '../../ui/kit';
import kit from '../../ui/kit.module.css';
import ui from '../../ui/theme.module.css';
import { pluralize } from '../../utils/i18n';
import { typograph } from '../../utils/typograph';
import admin from '../Admin.module.css';
import { dateOf, findOrders, nextSort, sortOrders } from './journalModel';
import styles from './Journal.module.css';

const COLUMNS = [['number', 'Номер'], ['client', 'Клиент'], [null, 'Изделие'], ['qty', 'Кол-во'], ['sum', 'Сумма'], [null, 'Статус'], ['date', 'Дата']];
const SORTS = [
  ['', 'Сначала новые'], ['date-asc', 'Сначала старые'], ['date-desc', 'Дата: по\u00a0убыванию'], ['sum-desc', 'Сумма: больше'], ['sum-asc', 'Сумма: меньше'], ['qty-desc', 'Количество: больше'], ['qty-asc', 'Количество: меньше'],
  ['client-asc', 'Клиент: от\u00a0А\u00a0до\u00a0Я'], ['client-desc', 'Клиент: от\u00a0Я\u00a0до\u00a0А'], ['number-asc', 'Номер: по\u00a0возрастанию'], ['number-desc', 'Номер: по\u00a0убыванию'],
];
const rub = (n) => `${n.toLocaleString('ru-RU')}\u00a0₽`;
const productOf = (type) => TYPE_NAMES[type] || TYPE_NAMES[type?.toLowerCase()] || type || '—';

/** Заказы прежней версии: загружены все, количество и сумма — по найденным */
export function OldOrders({ orders }) {
  const [params, setParams] = useSearchParams();
  if (!orders.length) return <div className={kit.card}><Empty title="Старых заказов нет" text="Новые заказы — в разделе «Оформление заказа»." /></div>;

  const setParam = (key, value) => setParams((prev) => {
    const next = new URLSearchParams(prev);
    if (value) next.set(key, value); else next.delete(key);
    return next;
  }, { replace: true });
  const [query, status, sort] = ['q', 'status', 'sort'].map((key) => params.get(key) ?? '');
  const count = (key) => orders.filter((o) => o.status === key).length;
  const filters = [['', 'Все', orders.length], ...Object.entries(STATUS_LABELS).map(([key, label]) => [key, typograph(label), count(key)])]
    .filter(([key, , n]) => !key || n > 0 || key === status);
  const shown = sortOrders(findOrders(orders, query, status), sort);

  return (
    <>
      <div className={admin.bar}>
        <div className={admin.search}>
          <Icon name="search" />
          <input className={kit.input} type="search" placeholder="Номер или клиент" aria-label="Найти заказ" value={query} onChange={(e) => setParam('q', e.target.value)} />
        </div>
        <div className={`${kit.groups} ${admin.filters}`} role="group" aria-label="Статус заказа">
          {filters.map(([key, label, n]) => (
            <button key={key} type="button" className={kit.group} aria-pressed={key === status} onClick={() => setParam('status', key)}>{label} <small>{n}</small></button>
          ))}
        </div>
        <label className={`${kit.field} ${styles.order}`}>
          Порядок
          <Select value={sort} onChange={(e) => setParam('sort', e.target.value)}>
            {SORTS.filter(([key]) => key !== 'date-desc' || key === sort).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </Select>
        </label>
      </div>
      {shown.length > 0 ? (
        <section className={`${kit.card} ${kit.block}`}>
          <div className={styles.total}>
            <h2 aria-live="polite">
              {shown.length === orders.length
                ? `${orders.length}\u00a0${pluralize(orders.length, 'заказ', 'заказа', 'заказов')}`
                : `Показано ${shown.length} из\u00a0${orders.length}`}
            </h2>
            <span>На&nbsp;сумму <b>{rub(shown.reduce((sum, o) => sum + o.total_sum, 0))}</b></span>
          </div>
          <OrdersTable orders={shown} sort={sort} onSort={(key) => setParam('sort', nextSort(sort, key))} />
        </section>
      ) : (
        <div className={kit.card}>
          <Empty title="Ничего не нашли" text="Измените поиск или статус."><button type="button" className={ui.btn} onClick={() => setParams({ tab: 'studio' }, { replace: true })}>Показать все</button></Empty>
        </div>
      )}
      <p className={`${kit.muted} ${admin.foot}`}>Заказы прежней версии, только для&nbsp;просмотра. Новый заказ заводят в&nbsp;«Оформлении заказа».</p>
    </>
  );
}

/** На телефоне строки становятся карточками; `display` отнимает у таблицы смысл, поэтому роли названы явно */
function OrdersTable({ orders, sort, onSort }) {
  const [sorted, dir] = sort.split('-');
  /* eslint-disable jsx-a11y/no-redundant-roles, jsx-a11y/no-interactive-element-to-noninteractive-role */
  return (
    <table className={styles.orders} role="table" aria-label="Старые заказы">
      <thead role="rowgroup">
        <tr role="row">
          {COLUMNS.map(([key, label]) => (key ? (
            <th key={label} role="columnheader" scope="col" aria-sort={key !== sorted ? 'none' : dir === 'desc' ? 'descending' : 'ascending'}>
              <button type="button" onClick={() => onSort(key)}>{label}{key === sorted && <Icon name={dir === 'desc' ? 'arrowDown' : 'arrowUp'} />}</button>
            </th>
          ) : <th key={label} role="columnheader" scope="col">{label}</th>))}
        </tr>
      </thead>
      <tbody role="rowgroup">
        {orders.map((o) => (
          <tr key={o.id} role="row">
            <th role="rowheader" scope="row">{o.order_number || '—'}</th>
            <td role="cell">{o.name || <span className={kit.muted}>Без имени</span>}</td>
            <td role="cell">{typograph(productOf(o.item_type))}</td>
            <td role="cell">{o.total_qty.toLocaleString('ru-RU')}&nbsp;шт</td>
            <td role="cell">{rub(o.total_sum)}</td>
            <td role="cell"><span className={ui.badge}>{typograph(STATUS_LABELS[o.status])}</span></td>
            <td role="cell">{dateOf(o.created_at)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
  /* eslint-enable jsx-a11y/no-redundant-roles, jsx-a11y/no-interactive-element-to-noninteractive-role */
}
