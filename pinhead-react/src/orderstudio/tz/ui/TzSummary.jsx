import PaymentPanel from '../../payment/PaymentPanel';
import RepeatPanel from './RepeatPanel';
import SendPanel from './SendPanel';

/**
 * Карточка «Итог» целиком — ленивым чанком: цепочка отправки не ложится
 * в граф рабочего места (бюджет `bundle-budget-m67`). `sum` и `itemPrice`
 * рисует родитель: они видны и пока чанк грузится.
 */
export default function TzSummary({ order, user, itemPrice, ...send }) {
  return (
    <>
      <SendPanel order={order} user={user} {...send}>
        <PaymentPanel order={order} user={user} />
        {itemPrice}
      </SendPanel>
      <RepeatPanel order={order} user={user} />
    </>
  );
}
