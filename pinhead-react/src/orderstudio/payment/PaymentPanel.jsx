import { useEffect, useId, useRef, useState } from 'react';
import { setPayment } from '../api/salesTransitions';
import { lastOverride } from '../api/salesEvents';
import { useSalesStore } from '../store/useSalesStore';
import { confirm } from '../../store/useConfirmStore';
import { canSetPayment, canSetPaymentOverride, isMs, isSalesLead } from '../layout/orderNav';
import { OVERRIDE_MAX, overrideText, paymentStatusText } from './paymentText';
import { typograph } from '../../utils/typograph';
import { HeadIcon } from '../../ui/kit';
import kit from '../../ui/kit.module.css';
import ui from '../../ui/theme.module.css';
import styles from './payment.module.css';

/** Отметки одной строкой: подпись короткая, полное название — читалке. «Нет» — отдельно: это снятие */
const KINDS = [
  ['post', 'Пост', 'Отметить постоплату'],
  ['p30', '30\u00a0%', 'Отметить предоплату 30\u00a0%'],
  ['prepaid', '50\u00a0%', 'Отметить предоплату 50\u00a0%'],
  ['p70', '70\u00a0%', 'Отметить предоплату 70\u00a0%'],
  ['full', '100\u00a0%', 'Отметить полную оплату, 100\u00a0%'],
];
const CLEAR_LOCKED = 'Снять отметку может только руководитель';

const confirmTitle = (kind) => (kind === 'full' ? 'Отметить полную оплату?' : `${KINDS.find(([k]) => k === kind)[2]}?`);

/** Что значит текущая отметка для запуска */
function payNote(order, locked) {
  const tail = locked ? `. ${CLEAR_LOCKED}` : '';
  if (order.paid_kind === 'post') return typograph(`Оплата после сдачи заказа, разрешение руководителя не нужно${tail}`);
  if (order.paid_kind) return locked ? typograph(CLEAR_LOCKED) : '';
  return order.paid_override_reason ? '' : typograph('Запуск без оплаты — только с разрешения руководителя');
}

/**
 * Оплата заказа v4 (веха 6+7, К16) — общая для «Итога» заказа и «К запуску».
 *
 * Статус — текстом; отметка — одной строкой кнопок без автосмены (не
 * радиогруппа: стрелки в ней сразу меняли бы выбор и слали RPC). У МС перед
 * RPC — подтверждение: снять отметку он не сможет. «Нет» (снять отметку) и
 * «Разрешить запуск без оплаты» (причина до 500 знаков) — только руководство
 * продаж. Порядок: сохранить правки (`flush`) → RPC → `applyServer` (новая
 * версия строки). После успеха фокус — на заголовок, после ошибки — на текст
 * ошибки. Окончательно права решает сервер (`order.manage` у МС, свой заказ).
 */
export default function PaymentPanel({ order, user }) {
  const uid = useId();
  const headRef = useRef(null);
  const errRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [reasonOpen, setReasonOpen] = useState(false);
  const [reason, setReason] = useState('');
  /** Запись журнала «без оплаты» — с ключом, к какому заказу и причине она относится */
  const [loaded, setLoaded] = useState({ key: '', note: null });

  const canMark = canSetPayment(user, order);
  const lead = canSetPaymentOverride(user) && (order.status === 'draft' || order.status === 'ready_to_launch');
  const asMs = canMark && isMs(user) && !isSalesLead(user) && order.created_by !== user?.id;
  const overrideReason = order.paid_override_reason;
  const noteKey = overrideReason && order.id ? `${order.id}|${overrideReason}` : '';
  const note = noteKey && loaded.key === noteKey ? loaded.note : null;

  useEffect(() => {
    if (!noteKey) return undefined;
    let alive = true;
    lastOverride(order.id).then((n) => { if (alive) setLoaded({ key: noteKey, note: n }); });
    return () => { alive = false; };
  }, [order.id, noteKey]);

  useEffect(() => {
    if (error) errRef.current?.focus();
  }, [error]);

  async function run(kind, why) {
    if (busy) return;
    setBusy(true);
    setError('');
    const store = useSalesStore.getState();
    if (store.current?.id === order.id) await store.flush();
    const res = await setPayment(order.id, kind, why);
    setBusy(false);
    if (!res) {
      setError('Оплата не отмечена — причина в уведомлении выше, попробуйте ещё раз');
      return;
    }
    useSalesStore.getState().applyServer({ ...res, id: order.id });
    setReasonOpen(false);
    setReason('');
    headRef.current?.focus();
  }

  async function mark(kind) {
    if (asMs) {
      const ok = await confirm({
        title: confirmTitle(kind),
        message: 'Снять отметку сможет только руководитель',
        confirmLabel: 'Отметить',
      });
      if (!ok) return;
    }
    await run(kind);
  }

  function submitOverride(e) {
    e.preventDefault();
    const why = reason.trim();
    if (!why) {
      setError('Укажите причину запуска без оплаты');
      return;
    }
    if (why.length > OVERRIDE_MAX) {
      setError(`Причина — не длиннее ${OVERRIDE_MAX} символов`);
      return;
    }
    void run(null, why);
  }

  const paid = !!order.paid_kind;
  const hint = payNote(order, paid && !lead);
  return (
    <section className={styles.panel} aria-labelledby={`${uid}-head`}>
      <div className={styles.head}>
        <HeadIcon name="wallet" />
        <h2 id={`${uid}-head`} ref={headRef} tabIndex={-1}>Оплата</h2>
        <p className={styles.status} data-kind={order.paid_kind || undefined} aria-live="polite">{paymentStatusText(order)}</p>
      </div>
      {overrideReason && <p className={kit.hint}>{overrideText(overrideReason, note)}</p>}
      {canMark && (
        <div className={styles.switch} role="group" aria-label="Отметка об оплате" aria-describedby={hint ? `${uid}-note` : undefined}>
          <button
            type="button"
            aria-pressed={!paid}
            aria-label={'Нет\u00a0оплаты'}
            aria-disabled={paid && !lead ? 'true' : undefined}
            title={paid && !lead ? CLEAR_LOCKED : undefined}
            disabled={busy}
            onClick={() => { if (paid && lead) run(null); }}
          >
            Нет
          </button>
          {KINDS.map(([kind, short, name]) => (
            <button key={kind} type="button" aria-pressed={order.paid_kind === kind} aria-label={name} disabled={busy} onClick={() => { if (order.paid_kind !== kind) mark(kind); }}>
              {short}
            </button>
          ))}
        </div>
      )}
      {canMark && hint && <p id={`${uid}-note`} className={kit.hint}>{hint}</p>}
      {lead && !paid && !reasonOpen && (
        <button type="button" className={styles.quiet} disabled={busy} onClick={() => { if (overrideReason) { run(null); return; } setError(''); setReasonOpen(true); }}>
          {overrideReason ? 'Отозвать разрешение' : 'Разрешить запуск без оплаты'}
        </button>
      )}
      {lead && reasonOpen && (
        <form className={styles.reasonForm} onSubmit={submitOverride}>
          <label htmlFor={`${uid}-reason`} className={kit.label}>Почему запускаем без оплаты</label>
          <textarea
            id={`${uid}-reason`}
            className={kit.input}
            value={reason}
            maxLength={OVERRIDE_MAX}
            rows={3}
            autoFocus
            aria-describedby={`${uid}-count`}
            onChange={(e) => setReason(e.target.value)}
          />
          <span id={`${uid}-count`} className={kit.hint}>{reason.length} / {OVERRIDE_MAX}</span>
          <div className={styles.actions}>
            <button type="submit" className={`${ui.btn} ${ui.primary} ${ui.sm}`} disabled={busy}>Разрешить запуск без оплаты</button>
            <button type="button" className={`${ui.btn} ${ui.sm}`} disabled={busy} onClick={() => { setReasonOpen(false); setReason(''); setError(''); }}>
              Отмена
            </button>
          </div>
        </form>
      )}
      {error && <p ref={errRef} tabIndex={-1} role="alert" className={`${kit.note} ${kit.noteErr}`}>{error}</p>}
    </section>
  );
}
