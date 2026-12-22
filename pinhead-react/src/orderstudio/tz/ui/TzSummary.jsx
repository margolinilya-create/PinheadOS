import kit from '../../../ui/kit.module.css';
import PaymentPanel from '../../payment/PaymentPanel';
import { useSalesStore } from '../../store/useSalesStore';
import RepeatPanel from './RepeatPanel';
import SendPanel from './SendPanel';

/**
 * Карточка «Итог» целиком — ленивым чанком: цепочка отправки не ложится
 * в граф рабочего места (бюджет `bundle-budget-m67`). `sum` и `itemPrice`
 * рисует родитель: они видны и пока чанк грузится. Пока заказ отправляется,
 * оплата и повтор закрыты вместе с остальной правкой.
 */
export default function TzSummary({ order, user, itemPrice, ...send }) {
  const sending = useSalesStore((s) => s.sending);
  return (
    <>
      <SendPanel order={order} user={user} {...send}>
        <fieldset className={kit.fieldset} disabled={sending}><PaymentPanel order={order} user={user} /></fieldset>
        {itemPrice}
      </SendPanel>
      <fieldset className={kit.fieldset} disabled={sending}><RepeatPanel order={order} user={user} /></fieldset>
    </>
  );
}
