import { useState } from 'react';
import { Link } from 'react-router-dom';
import { confirm } from '../../store/useConfirmStore';
import { toast } from '../../store/useToastStore';
import { Icon } from '../../ui/Icon';
import { HeadIcon } from '../../ui/kit';
import { typograph } from '../../utils/typograph';
import kit from '../../ui/kit.module.css';
import ui from '../../ui/theme.module.css';
import { diffDays, factoryDate, parseDateLocal } from '../../utils/date';
import { pluralize } from '../../utils/i18n';
import { phoneError, phoneMask } from '../model/clientInfo';
import { dueDay, dueYearWrong } from '../model/dueDate';
import { transitionOrder } from '../api/salesTransitions';
import { canFinish, canLaunch, canSendToWork, ordersLabel } from '../layout/orderNav';
import { STATUS_LABELS } from '../screens/labels';
import { itemsText } from '../screens/orders/orderFacts';
import { stageOf } from '../screens/salesListFilter';
import { useSalesStore } from '../store/useSalesStore';
import KpButton from '../tz/ui/KpButton';
import { itemQty } from './itemSummary';
import SaveIndicator from './SaveIndicator';
import styles from './Order.module.css';

const DELIVERY = { pickup: 'Самовывоз', courier: 'Курьер', carrier: 'Транспортная компания' };

/** «9 дней до сдачи» / «2 дня просрочен»; у сданного заказа срок уже не важен */
function dueNote(order) {
  if (!parseDateLocal(order.due_date) || stageOf(order.status) === 'done') return null;
  if (dueYearWrong(order.due_date)) return <Miss>проверьте год</Miss>;
  const left = diffDays(factoryDate(new Date()), order.due_date.slice(0, 10));
  if (left === 0) return <><b>сегодня</b> сдача</>;
  const days = `${Math.abs(left)}\u00a0${pluralize(Math.abs(left), 'день', 'дня', 'дней')}`;
  return left < 0
    ? <span className={styles.miss}><b>{days}</b> просрочен</span>
    : <><b>{days}</b> до&nbsp;сдачи</>;
}

const PHONE = /(\+?\d[\d\s()-]{8,}\d)/;

/** Контакт одной строкой из заказа: номер телефона внутри него не переносится по дефисам */
const contactText = (contact) => typograph(contact.trim()).split(PHONE)
  .map((part, i) => (i % 2 ? <span key={i} className={styles.phone}>{part}</span> : part));

/** Телефон, почта и название заказа под контактом; номер мог остаться и в самом контакте — тогда не напоминаем */
function clientNote(order) {
  const { phone, email } = order.client_info;
  const known = phone && !phoneError(phone);
  return (
    <>
      {known && <span className={styles.phone}>{phoneMask(phone)}</span>}
      {!known && !PHONE.test(order.contact) && <Miss>телефон не&nbsp;указан</Miss>}
      {[email, typograph(order.title.trim())].filter(Boolean).map((t) => <span key={t}><br />{t}</span>)}
    </>
  );
}

const Miss = ({ children }) => <span className={styles.miss}>{children}</span>;

/** Клиент, срок, доставка и комментарий плитками — одна кнопка в панель «Заказ и клиент» */
function OrderFacts({ order, readOnly, showNotes, onOpen }) {
  const method = DELIVERY[order.delivery_method];
  const needsAddress = method && order.delivery_method !== 'pickup' && !order.delivery_address.trim();
  const tiles = [
    { icon: 'user', label: 'Клиент', value: order.contact.trim() ? contactText(order.contact) : <Miss>Контакт не&nbsp;указан</Miss>, note: clientNote(order) },
    {
      icon: 'calendar', label: 'Срок сдачи', side: true, note: dueNote(order),
      value: parseDateLocal(order.due_date) ? dueDay(order.due_date, 'long') : <Miss>Не&nbsp;указан</Miss>,
    },
    {
      icon: 'truck', label: 'Доставка', value: method ?? <span className={styles.none}>Не&nbsp;выбрана</span>,
      note: needsAddress ? <Miss>адрес не&nbsp;указан</Miss> : typograph(order.delivery_address.trim()),
    },
    ...(showNotes ? [{ icon: 'comment', label: 'Комментарий', value: order.notes?.trim() ? <span className={styles.clamp}>{typograph(order.notes)}</span> : <span className={styles.none}>Нет</span> }] : []),
  ];
  const inner = tiles.map((t) => (
    <span key={t.label} className={styles.fact} data-side={t.side}>
      <span className={styles.factLabel}><HeadIcon name={t.icon} />{t.label}</span>
      <span className={styles.factBody}>
        <span className={styles.factValue}>{t.value}</span>
        {t.note && <span className={styles.factNote}>{t.note}</span>}
      </span>
    </span>
  ));
  return (
    <button type="button" className={styles.facts} onClick={onOpen}>
      {inner}
      <span className={styles.factsPen}>
        <Icon name={readOnly ? 'eye' : 'pencil'} />
        <span className={kit.srOnly}>, {readOnly ? 'посмотреть' : 'изменить'} клиента и&nbsp;сроки</span>
      </span>
    </button>
  );
}

/**
 * Шапка заказа. «Отправить в работу» здесь только ведёт к «Итогу» (`#send`) и
 * показывает, сколько пунктов осталось: точка отправки в заказе одна. Пока есть
 * незаполненное, кнопка выглядит недоступной, а нажатие ведёт к первому пункту.
 */
export default function OrderHead({ order, user, price, catalogs, today, saveState, readOnly, blocking, onGoSend, onOpenClient }) {
  const [busy, setBusy] = useState(false);
  const showNotes = useSalesStore((s) => s.serverHasNotes);
  const qty = order.items.reduce((n, it) => n + itemQty(it), 0);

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
    <header className={`${kit.card} ${styles.head}`}>
      <div className={styles.headRow}>
        <div className={styles.headTitle}>
          <Link className={kit.back} to="/sales"><Icon name="arrowLeft" />{ordersLabel(user)}</Link>
          <h1>{order.customer.trim() || 'Без клиента'} <span className={styles.number}>{order.number || 'Новый заказ'}</span></h1>
          <div className={styles.state}>
            <span className={styles.status} data-stage={stageOf(order.status)}>{STATUS_LABELS[order.status]}</span>
            <SaveIndicator order={order} saveState={saveState} />
            <span className={styles.stateFacts}>
              {order.items.length > 0 && <span>{itemsText(order.items.length)}, {qty.toLocaleString('ru-RU')}&nbsp;шт</span>}
              {order.manager && <span>{order.manager}</span>}
            </span>
          </div>
        </div>
        <KpButton order={order} price={price} catalogs={catalogs} today={today} />
        {canSendToWork(user, order) && (
          <button
            type="button"
            className={`${ui.btn} ${ui.primary}`}
            aria-disabled={blocking > 0 ? 'true' : undefined}
            title={blocking > 0 ? 'Покажем первый незаполненный пункт' : undefined}
            onClick={onGoSend}
          >
            Отправить в&nbsp;работу
            {blocking > 0 && (
              <>
                <span className={styles.sendCount} aria-hidden="true">{blocking}</span>
                <span className={kit.srOnly}>, осталось {blocking} {pluralize(blocking, 'пункт', 'пункта', 'пунктов')}</span>
              </>
            )}
          </button>
        )}
        {canLaunch(user, order) && <Link className={`${ui.btn} ${ui.primary}`} to={`/sales/${order.id}/launch`}>К&nbsp;запуску</Link>}
        {canFinish(user, order) && (
          <button type="button" className={`${ui.btn} ${ui.primary}`} disabled={busy} onClick={finish}>Отметить: заказ сдан</button>
        )}
      </div>
      <OrderFacts order={order} readOnly={readOnly} showNotes={showNotes} onOpen={onOpenClient} />
    </header>
  );
}
