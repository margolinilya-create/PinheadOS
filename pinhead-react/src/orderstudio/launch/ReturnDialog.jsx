import { useEffect, useId, useRef, useState } from 'react';
import { Modal } from '../../erp/components/Modal';
import kit from '../../ui/kit.module.css';
import ui from '../../ui/theme.module.css';
import styles from './Launch.module.css';

/** Предел причины — как у `order_v4_transition` (`p_reason` ≤ 500) */
export const RETURN_MAX = 500;
/** С этого числа знаков счётчик объявляется скринридеру */
const ANNOUNCE_FROM = 450;

/**
 * «Вернуть менеджеру» (К17) — по образцу `ColorCopyDialog`: форма не
 * закрывается промахом мимо окна. Причина обязательна, её увидит менеджер.
 * Ошибка RPC — внутри окна (`role=alert`): окно не закрывается, набранная
 * причина не теряется.
 *
 * @param {{ onSubmit: (reason: string) => Promise<boolean>, onClose: () => void }} props
 */
export default function ReturnDialog({ onSubmit, onClose }) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const errRef = useRef(null);
  const id = useId();
  const trimmed = reason.trim();

  useEffect(() => {
    if (error) errRef.current?.focus();
  }, [error]);

  const submit = async (e) => {
    e.preventDefault();
    if (!trimmed || busy) return;
    setBusy(true);
    setError('');
    const ok = await onSubmit(trimmed);
    setBusy(false);
    if (!ok) setError('Заказ не возвращён — причина в уведомлении выше. Причина возврата сохранена, повторите');
  };

  return (
    <Modal title="Вернуть менеджеру" onClose={busy ? () => {} : onClose} closeOnOverlay={false} className={styles.dialog}>
      <form className={styles.dialogForm} onSubmit={submit}>
        <div className={kit.field}>
          <label htmlFor={`${id}-reason`}>Что исправить менеджеру</label>
          <textarea
            id={`${id}-reason`}
            className={kit.input}
            value={reason}
            maxLength={RETURN_MAX}
            rows={4}
            aria-describedby={`${id}-hint ${id}-count`}
            onChange={(e) => setReason(e.target.value)}
            // Первое поле формы получает фокус (правило проекта)
            autoFocus
          />
        </div>
        <p id={`${id}-hint`} className={kit.hint}>Причину увидит менеджер в&nbsp;заказе</p>
        <p id={`${id}-count`} className={kit.hint} aria-live={reason.length >= ANNOUNCE_FROM ? 'polite' : 'off'}>
          {reason.length} / {RETURN_MAX}
        </p>
        {error && <p ref={errRef} tabIndex={-1} role="alert" className={`${kit.note} ${kit.noteErr}`}>{error}</p>}
        <div className={styles.dialogActions}>
          <button type="button" className={ui.btn} onClick={onClose} disabled={busy}>Отмена</button>
          <button type="submit" className={`${ui.btn} ${ui.primary}`} disabled={!trimmed || busy}>
            {busy ? 'Возвращаем…' : 'Вернуть с причиной'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
