import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useShallow } from 'zustand/react/shallow';
import { PRODUCTION_OPEN } from '../../config/sections';
import { transitionOrder } from '../api/salesTransitions';
import { useSalesStore } from '../store/useSalesStore';
import { LAUNCH_QUEUE_PATH, canFinish } from '../layout/orderNav';
import { confirm } from '../../store/useConfirmStore';
import { toast } from '../../store/useToastStore';
import { switchToProduction } from '../switchToProduction';
import { nextInQueue } from './launchView';
import { Icon } from '../../ui/Icon';
import { typograph } from '../../utils/typograph';
import kit from '../../ui/kit.module.css';
import ui from '../../ui/theme.module.css';
import styles from './Launch.module.css';

const TITLES = {
  launched: 'Заказ запущен в производство',
  returned: 'Заказ возвращён менеджеру',
  production: 'Заказ уже запущен',
  draft: 'Заказ вернули менеджеру',
  done: 'Заказ сдан',
};

/** Значок итога: успех — галочка, заказ у менеджера — стрелка назад */
const ICONS = { launched: 'check', production: 'check', done: 'check', returned: 'undo', draft: 'undo' };

/**
 * Итог экрана «К запуску»: после запуска или возврата, либо заказ уже не ждёт
 * запуска. Фокус — на заголовок итога (`h2 tabIndex=-1`). «Отметить: заказ
 * сдан» — у `production` с подтверждением (решение 19); «Следующий к запуску»
 * — по сроку, при пустой очереди — «К списку».
 *
 * @param {{ order: import('../model/types').SalesOrder, user: object, kind: string, warnings?: string[] }} props
 */
export default function LaunchOutcome({ order, user, kind, warnings = [] }) {
  const navigate = useNavigate();
  const headRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const { list, loadList } = useSalesStore(useShallow((s) => ({ list: s.list, loadList: s.loadList })));
  const title = TITLES[kind] ?? 'Заказ не ожидает запуска';
  const { next, left } = nextInQueue(list, order.id);
  const erpId = order.erp_order_id;

  useEffect(() => { headRef.current?.focus(); }, [kind]);
  useEffect(() => { void loadList(); }, [loadList]);

  const finish = async () => {
    const ok = await confirm({
      title: `Заказ ${order.number} сдан клиенту?`,
      message: 'Вернуть статус нельзя',
      confirmLabel: 'Отметить: заказ сдан',
    });
    if (!ok) return;
    setBusy(true);
    const res = await transitionOrder(order.id, 'done');
    setBusy(false);
    if (!res) return;
    useSalesStore.getState().applyServer({ ...res, id: order.id });
    toast.success(`Заказ ${order.number} отмечен сданным`);
  };

  return (
    <section className={`${kit.card} ${kit.block} ${styles.outcome}`} aria-labelledby="launch-outcome">
      <span className={styles.outcomeMark} aria-hidden="true"><Icon name={ICONS[kind] ?? 'alert'} /></span>
      <h2 id="launch-outcome" ref={headRef} tabIndex={-1} className={styles.outcomeTitle}>{title}</h2>
      {warnings.length > 0 && (
        <ul className={styles.warnList} aria-label="Предупреждения запуска">
          {warnings.map((w) => <li key={w}>{typograph(w)}</li>)}
        </ul>
      )}
      <div className={styles.outcomeActions}>
        {next ? (
          <button type="button" className={`${ui.btn} ${ui.primary}`} onClick={() => navigate(`/sales/${next.id}/launch`)}>
            Следующий к&nbsp;запуску (осталось {left})
          </button>
        ) : (
          <button type="button" className={`${ui.btn} ${ui.primary}`} onClick={() => navigate(LAUNCH_QUEUE_PATH)}>К списку</button>
        )}
        {PRODUCTION_OPEN && erpId && (order.status === 'production' || order.status === 'done') && (
          <button type="button" className={ui.btn} onClick={() => switchToProduction(`/orders/${erpId}`)}>
            {order.number ? `Открыть ${order.number} в производстве` : 'Открыть заказ в производстве'}
          </button>
        )}
        {canFinish(user, order) && (
          <button type="button" className={ui.btn} disabled={busy} onClick={finish}>Отметить: заказ сдан</button>
        )}
      </div>
    </section>
  );
}
