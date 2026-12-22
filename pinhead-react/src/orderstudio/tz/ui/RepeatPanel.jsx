import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { canCreateOrders } from '../../layout/orderNav';
import { newOrderPath } from '../../screens/newOrder';
import { Icon } from '../../../ui/Icon';
import kit from '../../../ui/kit.module.css';
import ui from '../../../ui/theme.module.css';
import styles from './tz.module.css';

/**
 * «Повторить заказ»: новый черновик с теми же изделиями, нанесениями, бирками
 * и файлами. Видна тому, кто заводит заказы, и у заказа с изделиями; поток
 * грузится по нажатию.
 */
export default function RepeatPanel({ order, user }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  if (!canCreateOrders(user) || !order.id || order.items.length === 0) return null;
  const run = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const { repeatOrder } = await import('../../workplace/repeatFlow');
      await repeatOrder(user, (to) => navigate(newOrderPath(to)));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className={styles.repeat}>
      <button type="button" className={ui.btn} disabled={busy} onClick={run}>
        <Icon name="copy" />{busy ? 'Создаю черновик…' : 'Повторить заказ'}
      </button>
      <p className={kit.hint}>Новый черновик с&nbsp;теми&nbsp;же&nbsp;изделиями и&nbsp;файлами. Срок и&nbsp;оплату зададите заново</p>
    </div>
  );
}
