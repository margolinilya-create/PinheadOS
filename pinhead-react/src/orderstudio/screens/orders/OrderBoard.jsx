import { Link } from 'react-router-dom';
import { Icon } from '../../../ui/Icon';
import ui from '../../../ui/theme.module.css';
import { STATUS_LABELS, rub } from '../labels';
import { PAY_LABELS, STAGES, payState, sortSalesList, stageOf } from '../salesListFilter';
import { draftSteps, dueText, itemsText, orderQty, shortName } from './orderFacts';
import { OrderPics } from './OrderPics';
import styles from './Orders.module.css';

/** Сданные в общей доске — только последние: остальные в своей вкладке */
const DONE_MAX = 5;
const EMPTY = {
  draft: 'Черновиков нет',
  ready_to_launch: 'Никто не\u00a0ждёт запуска',
  production: 'В\u00a0производстве пусто',
  done: 'Сданных заказов нет',
};
const PAY_TONE = { none: styles.payWarn, p30: styles.payInfo, prepaid: styles.payInfo, p70: styles.payInfo, full: styles.payOk, post: styles.payInfo, override: '' };

/** Сколько обязательного заполнено в черновике: подпись и полоска по шагам */
function DraftProgress({ row }) {
  const steps = draftSteps(row);
  const todo = steps.filter((s) => !s.done);
  const done = steps.length - todo.length;
  return (
    <span className={styles.progress} title={todo.length ? `Осталось: ${todo.map((s) => s.label.toLowerCase()).join(', ')}` : undefined}>
      <span className={styles.progressText}>
        <b>{todo.length ? <>Готово {done} из&nbsp;{steps.length}</> : 'Основное заполнено'}</b>
        {todo.length > 0 && <small>осталось {todo.length}</small>}
      </span>
      <span className={styles.bar} aria-hidden="true">{steps.map((s) => <i key={s.label} data-done={s.done || undefined} />)}</span>
    </span>
  );
}

function OrderCard({ row, path, catalogs, showManager }) {
  const due = dueText(row);
  const pay = payState(row);
  const isPlainStage = stageOf(row.status) === row.status;
  return (
    <article className={styles.card}>
      {/* Ссылка одна на карточку и растянута на неё целиком: имя — клиент и номер */}
      <h3><Link to={path} className={styles.cardLink} data-order={row.order_number}>{row.customer || 'Без клиента'}<span className={styles.srOnly}>, {row.order_number || 'без номера'}</span></Link></h3>
      <span className={styles.meta}>
        <span className={styles.num} aria-hidden="true">{row.order_number || 'без номера'}</span>
        <span className={`${styles.due} ${styles[due.tone] ?? ''}`}>{due.text}</span>
      </span>
      {!isPlainStage && <span className={`${ui.badge} ${ui.warn} ${styles.status}`}>{STATUS_LABELS[row.status]}</span>}
      <span className={styles.body}>
        <OrderPics row={row} catalogs={catalogs} />
        <span className={styles.qty}><b>{orderQty(row).toLocaleString('ru-RU')}&nbsp;шт</b><small>{itemsText(row.order_items.length)}</small></span>
      </span>
      {row.status === 'draft' && <DraftProgress row={row} />}
      <span className={styles.foot}>
        <span className={styles.money}><b>{row.price_total ? rub(row.price_total) : '—'}</b><small className={PAY_TONE[pay]}>{PAY_LABELS[pay]}</small></span>
        {showManager && row.manager_name && <span className={styles.manager} title={row.manager_name}>{shortName(row.manager_name)}</span>}
      </span>
    </article>
  );
}

function Column({ stage, rows, limit, filtered, onNewOrder, creating, allDonePath, cardProps, rowPath }) {
  const sum = rows.reduce((a, r) => a + (r.price_total ?? 0), 0);
  // Сданные — сначала недавние, остальные — по сроку: ближний выше, без срока в конце
  const sorted = sortSalesList(rows, stage.key === 'done' ? 'updated' : 'due');
  const shown = limit ? sorted.slice(0, limit) : sorted;
  return (
    <section className={styles.col} aria-labelledby={`stage-${stage.key}`}>
      <header className={styles.colHead}>
        <span className={styles.dot} data-stage={stage.key} />
        <h2 id={`stage-${stage.key}`}>{stage.label}</h2>
        <span className={styles.colCount}>{rows.length}</span>
        {sum > 0 && <span className={styles.colSum}>{rub(sum)}</span>}
      </header>
      {onNewOrder && (
        <button type="button" className={styles.newCard} onClick={onNewOrder} disabled={creating}>
          <Icon name="plus" />{creating ? 'Открываем…' : 'Новый заказ'}
        </button>
      )}
      <div className={styles.cards}>
        {shown.map((r) => <OrderCard key={r.id} row={r} path={rowPath(r)} {...cardProps} />)}
        {!rows.length && <p className={styles.colEmpty}>{filtered ? 'Здесь ничего не\u00a0нашлось' : EMPTY[stage.key]}</p>}
      </div>
      {rows.length > shown.length && <Link className={styles.allDone} to={allDonePath}>Все сданные, {rows.length}</Link>}
    </section>
  );
}

/** Доска заказов: колонка на этап. Этап выбран в адресе — одна колонка на всю ширину */
export function OrderBoard({ rows, stage, filtered, allDonePath, onNewOrder, creating, catalogs, showManager, rowPath }) {
  const stages = stage ? STAGES.filter((s) => s.key === stage) : STAGES;
  return (
    <div className={`${styles.board} ${stage ? styles.one : ''}`}>
      {stages.map((s) => (
        <Column
          key={s.key}
          stage={s}
          rows={rows.filter((r) => stageOf(r.status) === s.key)}
          limit={s.key === 'done' && !stage ? DONE_MAX : 0}
          filtered={filtered}
          onNewOrder={s.key === 'draft' ? onNewOrder : undefined}
          creating={creating}
          allDonePath={allDonePath}
          cardProps={{ catalogs, showManager }}
          rowPath={rowPath}
        />
      ))}
    </div>
  );
}
