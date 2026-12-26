import { Link } from 'react-router-dom';
import ui from '../../../ui/theme.module.css';
import { STATUS_LABELS, rub } from '../labels';
import { PAY_LABELS, payState, stageOf } from '../salesListFilter';
import { dueText, fmtDay, itemsText, orderQty, readyCell } from './orderFacts';
import { OrderPics } from './OrderPics';
import styles from './Orders.module.css';

const STAGE_TONE = { draft: '', ready_to_launch: ui.violet, production: ui.info, done: ui.ok };
const PAY_TONE = { none: ui.warn, p30: ui.info, prepaid: ui.info, p70: ui.info, full: ui.ok, post: ui.info, override: '' };

function ReadyBar({ cell }) {
  if (!cell) return '—';
  return (
    <span className={styles.ready} title={cell.text}>
      <span className={styles.bar} aria-hidden="true"><i style={{ width: `${cell.pct}%` }} /></span>
      {cell.pct}&nbsp;%<span className={styles.srOnly}>, {cell.text}</span>
    </span>
  );
}

/** Заказы строками; до 700 px строка — клиент, номер, статус и сумма */
export function OrderTable({ rows, catalogs, showManager, rowPath, readiness }) {
  return (
    <div className={`${ui.surface} ${styles.tableWrap}`}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>Клиент</th>
            {showManager && <th className={`${styles.wide} ${styles.hideFirst}`}>Менеджер</th>}
            <th className={styles.wide}>Оплата</th>
            <th className={`${styles.wide} ${styles.hideSecond}`}>Отправлен</th>
            <th className={styles.wide}>Срок</th>
            <th className={`${styles.wide} ${styles.right}`}>Тираж</th>
            <th className={styles.wide}>Готовность</th>
            <th className={styles.right}>Сумма</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const due = dueText(r);
            const pay = payState(r);
            return (
              <tr key={r.id}>
                <td>
                  <div className={styles.client}>
                    <span className={styles.clientPic}><OrderPics row={r} catalogs={catalogs} max={1} /></span>
                    <div>
                      <Link className={styles.rowLink} to={rowPath(r)} data-order={r.order_number}>{r.customer || 'Без клиента'}<span className={styles.srOnly}>, {r.order_number || 'без номера'}</span></Link>
                      <small>
                        <span aria-hidden="true">{r.order_number || 'без номера'}</span>
                        <span className={`${ui.badge} ${STAGE_TONE[stageOf(r.status)]}`}>{STATUS_LABELS[r.status] ?? r.status}</span>
                      </small>
                    </div>
                  </div>
                </td>
                {showManager && <td className={`${styles.wide} ${styles.hideFirst}`}>{r.manager_name || '—'}</td>}
                <td className={styles.wide}><span className={`${ui.badge} ${PAY_TONE[pay]}`}>{PAY_LABELS[pay]}</span></td>
                <td className={`${styles.wide} ${styles.hideSecond} ${styles.num}`}>{fmtDay(r.sent_at)}</td>
                <td className={`${styles.wide} ${styles.num}`}>
                  {fmtDay(r.due_date)}
                  {due.tone === 'over' && <small className={styles.overText}>{due.text}</small>}
                </td>
                <td className={`${styles.wide} ${styles.right} ${styles.num}`}>{orderQty(r).toLocaleString('ru-RU')}&nbsp;шт<small>{itemsText(r.order_items.length)}</small></td>
                <td className={`${styles.wide} ${styles.num}`}><ReadyBar cell={readyCell(r, readiness.byId.get(r.id))} /></td>
                <td className={`${styles.right} ${styles.num}`}><b>{r.price_total ? rub(r.price_total) : '—'}</b></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
