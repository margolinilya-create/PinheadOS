import { Link } from 'react-router-dom';
import { Icon } from '../../../ui/Icon';
import ui from '../../../ui/theme.module.css';
import { STATUS_LABELS, rub } from '../labels';
import { PAY_LABELS, STAGES, payState, sortSalesList, stageOf } from '../salesListFilter';
import { dueText, itemsText, orderQty, shortName } from './orderFacts';
import { MoveMenu } from './MoveMenu';
import { orderMoves } from './orderMoves';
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

/** Готовность черновика — те же пункты, что в «Итоге» заказа */
function DraftProgress({ ready, loading }) {
  if (!ready && !loading) return null;
  return (
    <span className={styles.progress}>
      <span className={styles.progressText}>
        <b>{!ready ? 'Готовность' : ready.left ? <>Готово {ready.done} из&nbsp;{ready.total}</> : 'Можно отправлять'}</b>
        {ready && <small>{ready.left ? `осталось ${ready.left}` : 'всё заполнено'}</small>}
      </span>
      <span className={styles.steps} aria-hidden="true">
        {Array.from({ length: ready?.total ?? 1 }, (_, i) => <i key={i} data-done={(ready && i < ready.done) || undefined} />)}
      </span>
    </span>
  );
}

function OrderCard({ row, path, catalogs, showManager, user, readiness, onMove }) {
  const due = dueText(row);
  const pay = payState(row);
  const ready = readiness.byId.get(row.id);
  const moves = orderMoves(user, row, ready);
  const isPlainStage = stageOf(row.status) === row.status;
  return (
    <article className={styles.card} data-moves={moves.length > 0 || undefined}>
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
      {row.status === 'draft' && <DraftProgress ready={ready} loading={readiness.loading} />}
      <span className={styles.foot}>
        <span className={styles.money}><b>{row.price_total ? rub(row.price_total) : '—'}</b><small className={PAY_TONE[pay]}>{PAY_LABELS[pay]}</small></span>
        {showManager && row.manager_name && <span className={styles.manager} title={row.manager_name}>{shortName(row.manager_name)}</span>}
      </span>
      {moves.length > 0 && <MoveMenu number={row.order_number || 'заказ без номера'} moves={moves} onRun={(run) => onMove(row, run)} />}
    </article>
  );
}

function Column({ stage, rows, limit, filtered, onNewOrder, allDonePath, cardProps, rowPath }) {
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
        <button type="button" className={styles.newCard} onClick={onNewOrder}>
          <Icon name="plus" />Новый заказ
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
export function OrderBoard({ rows, stage, filtered, allDonePath, onNewOrder, rowPath, ...cardProps }) {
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
          allDonePath={allDonePath}
          cardProps={cardProps}
          rowPath={rowPath}
        />
      ))}
    </div>
  );
}
