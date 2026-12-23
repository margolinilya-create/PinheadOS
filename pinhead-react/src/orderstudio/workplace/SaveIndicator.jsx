import { Icon } from '../../ui/Icon';
import ui from '../../ui/theme.module.css';
import { isEditable } from '../model/editable';
import { dayMonth } from '../payment/paymentText';
import styles from './Order.module.css';

const STATE_TEXT = {
  clean: 'Сохранено',
  dirty: 'Сохраняю…',
  saving: 'Сохраняю…',
  error: 'Не\u00a0сохранено, повторим при\u00a0следующей правке',
  outdated: 'Вышло обновление: обновите страницу, последняя правка не\u00a0сохранена',
  conflict: 'Заказ изменён в\u00a0другой вкладке: обновите страницу',
};

/** Состояния, которые лечит только перезагрузка страницы */
const NEEDS_RELOAD = new Set(['outdated', 'conflict']);

/**
 * Состояние заказа рядом со статусом: черновик — сохранён ли, иначе — почему
 * правка закрыта. `role="status"`: читалка сообщает смену, не перехватывая фокус.
 */
export default function SaveIndicator({ order, saveState, onReload = () => window.location.reload() }) {
  // `locked` у черновика — сервер ответил стражем, а перечитать заказ ещё не успели
  if (!isEditable(order) || saveState === 'locked') {
    const sent = order.sent_at ? `Отправлен ${dayMonth(order.sent_at)}, правки закрыты` : 'Отправлен в\u00a0работу, правки закрыты';
    return <span className={styles.flag} role="status"><Icon name="lock" />{order.status === 'draft' || order.status === 'ready_to_launch' ? sent : 'Только просмотр'}</span>;
  }
  const alert = saveState === 'error' || NEEDS_RELOAD.has(saveState);
  return (
    <>
      <span className={alert ? `${styles.flag} ${ui.warn}` : styles.saved} role="status">{STATE_TEXT[saveState] ?? STATE_TEXT.clean}</span>
      {NEEDS_RELOAD.has(saveState) && (
        <button type="button" className={`${ui.btn} ${ui.sm}`} onClick={onReload}><Icon name="refresh" />Обновить страницу</button>
      )}
    </>
  );
}
