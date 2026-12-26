import { useEffect, useRef, useState } from 'react';
import { toast } from '../../../store/useToastStore';
import { Icon } from '../../../ui/Icon';
import { HeadIcon } from '../../../ui/kit';
import kit from '../../../ui/kit.module.css';
import ui from '../../../ui/theme.module.css';
import { pluralize } from '../../../utils/i18n';
import { canReturn, canSendToWork } from '../../layout/orderNav';
import { dayMonth } from '../../payment/paymentText';
import { STATUS_LABELS } from '../../screens/labels';
import { readiness } from '../model/readiness';
import { sendToWork } from '../sendToWork';
import ChecklistView from './ChecklistView';
import styles from './tz.module.css';

/** Шаг цепочки → текст индикатора и кнопки */
function stageText(p) {
  if (!p) return 'Отправляем…';
  const of = p.total > 1 ? ` ${p.group} из\u00a0${p.total}` : '';
  return {
    flush: 'Сохраняем заказ…',
    check: 'Проверяем чек-лист…',
    engine: 'Готовим сборку ТЗ…',
    build: `Собираем ТЗ${of}…`,
    upload: `Загружаем ТЗ${of}…`,
    save: 'Сохраняем ТЗ в\u00a0заказе…',
  }[p.stage] ?? 'Отправляем…';
}

/** Почему кнопка недоступна (пусто — доступна) */
function blockReason(blocking, catalogs, catalogsFailed, ready) {
  if (blocking > 0) return `Заполните ещё ${blocking}\u00a0${pluralize(blocking, 'пункт', 'пункта', 'пунктов')}, чтобы отправить`;
  if (catalogsFailed) return 'Справочники ТЗ не\u00a0загрузились. Обновите страницу';
  if (!catalogs) return 'Загружаем справочники ТЗ…';
  if (!ready) return 'Проверяем чек-лист…';
  return '';
}

function sentText(order, user) {
  if (order.status === 'production') return 'Заказ в\u00a0цехах. Этапы видны в\u00a0разделе «Производство».';
  if (order.status === 'done') return 'Заказ сдан клиенту.';
  if (order.status === 'archived') return 'Заказ в\u00a0архиве.';
  return canReturn(user, order)
    ? 'Проверьте ТЗ и\u00a0оплату, затем запустите заказ в\u00a0производство или верните менеджеру.'
    : 'ТЗ у\u00a0менеджера сопровождения. Нужна правка — попросите его вернуть заказ.';
}

/**
 * Карточка «Итог» и ЕДИНСТВЕННАЯ точка отправки заказа в работу (`#send`;
 * кнопка в шапке ведёт сюда, к первому незаполненному пункту). Сверху — готовность, внизу — кнопка,
 * между ними `children`: оплата и цена.
 *
 * Есть незакрытые пункты — кнопка `aria-disabled` с причиной: нажатие ведёт
 * фокус на первый пункт. `disabled` — только пока идёт отправка. Отказ —
 * текст шага (`role=alert`, фокус на него), успех — тост и фокус на заголовок.
 */
export default function SendPanel({
  order, user, checklist = null, catalogs, catalogsFailed = false, today, focusHeading = false, onFocused, sum, children,
}) {
  const headRef = useRef(null);
  const firstRef = useRef(null);
  const errRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState('');
  const [justSent, setJustSent] = useState(false);
  const draft = order.status === 'draft';

  useEffect(() => {
    if (!focusHeading) return;
    headRef.current.closest('section').scrollIntoView({ block: 'nearest' });
    // Есть незаполненное — сразу к первому пункту, а не к заголовку
    (firstRef.current ?? headRef.current).focus({ preventScroll: true });
    onFocused?.();
  }, [focusHeading, onFocused]);
  useEffect(() => { if (error) errRef.current?.focus(); }, [error]);
  useEffect(() => { if (justSent && !draft) headRef.current?.focus(); }, [justSent, draft]);

  if (!draft) {
    return (
      <section id="send" className={`${kit.card} ${styles.total}`} aria-labelledby="wp-send-head">
        <div className={styles.sent}>
          <span className={styles.sentMark}><Icon name="check" /></span>
          <h2 id="wp-send-head" ref={headRef} tabIndex={-1}>{STATUS_LABELS[order.status]}</h2>
          <p>
            {order.sent_at && `Отправлен в\u00a0работу ${dayMonth(order.sent_at)}. `}{sentText(order, user)}
          </p>
        </div>
        {children}
        <div className={styles.sumBox}>{sum}</div>
      </section>
    );
  }

  // `null` — модель чек-листа ещё грузится
  const ready = Array.isArray(checklist);
  const { done, total, left: blocking } = readiness(order, checklist ?? []);
  const reason = blockReason(blocking, catalogs, catalogsFailed, ready);

  const send = async () => {
    if (busy) return;
    if (reason) {
      (firstRef.current ?? headRef.current)?.focus();
      return;
    }
    setBusy(true);
    setError('');
    const r = await sendToWork(order.id, { catalogs, today, onStage: setProgress });
    setBusy(false);
    setProgress(null);
    if (!r.ok) {
      setError(r.reason);
      return;
    }
    toast.success('Заказ отправлен в работу');
    setJustSent(true);
  };

  const step = busy ? stageText(progress) : '';
  return (
    <section id="send" className={`${kit.card} ${styles.total}`} aria-labelledby="wp-send-head" aria-busy={busy || undefined}>
      <div className={styles.ready}>
        <div className={styles.readyHead}>
          <HeadIcon name="checkCircle" />
          <h2 id="wp-send-head" ref={headRef} tabIndex={-1}>{ready && blocking === 0 ? 'Всё готово' : 'Готово к\u00a0отправке'}</h2>
          {ready && <span className={styles.readyNum}><b>{done}</b> из&nbsp;{total}</span>}
        </div>
        {ready && (
          <div className={styles.meter} role="progressbar" aria-labelledby="wp-send-head" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}>
            <i style={{ width: `${(done / total) * 100}%` }} />
          </div>
        )}
        {catalogs && ready ? <ChecklistView order={order} items={checklist} firstRef={firstRef} /> : <p className={kit.muted} role="status">{reason}</p>}
      </div>
      {children}
      <div className={styles.sumBox}>
        {sum}
        {canSendToWork(user, order) ? (
          <>
            <button
              type="button"
              className={`${ui.btn} ${ui.primary} ${styles.send}`}
              disabled={busy}
              aria-disabled={reason ? 'true' : undefined}
              aria-describedby={reason ? 'wp-send-why' : undefined}
              onClick={send}
            >
              {busy ? step : 'Отправить в\u00a0работу'}
            </button>
            {reason && <p id="wp-send-why" className={kit.hint}>{reason}</p>}
            <p className={kit.srOnly} aria-live="polite">{step}</p>
          </>
        ) : (
          <p className={kit.hint}>Отправить в&nbsp;работу может автор заказа или&nbsp;руководитель продаж</p>
        )}
        {error && <p ref={errRef} tabIndex={-1} role="alert" className={`${kit.note} ${kit.noteErr}`}>{error}</p>}
      </div>
    </section>
  );
}
