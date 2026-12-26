import { useId, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useShallow } from 'zustand/react/shallow';
import { useAuthStore } from '../../store/useAuthStore';
import { Dialog } from '../../ui/Drawer';
import kit from '../../ui/kit.module.css';
import ui from '../../ui/theme.module.css';
import { startNewOrder } from './newOrder';

/** «Новый заказ»: клиент и контакт, затем сразу выбор модели. До подтверждения в базу ничего не пишется */
export default function NewOrderDialog({ onClose }) {
  const id = useId();
  const navigate = useNavigate();
  const { uid, managerName } = useAuthStore(useShallow((s) => ({ uid: s.user?.id ?? null, managerName: s.user?.name ?? '' })));
  const [customer, setCustomer] = useState('');
  const [contact, setContact] = useState('');
  const [state, setState] = useState('idle');
  const customerRef = useRef(null);
  const busy = state === 'busy';
  const wrong = state === 'empty' && !customer.trim();

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    if (!customer.trim()) {
      setState('empty');
      customerRef.current.focus();
      return;
    }
    setState('busy');
    const path = await startNewOrder({ customer, contact, uid, managerName });
    if (!path) {
      setState('failed');
      return;
    }
    onClose();
    navigate(path);
  };

  return (
    <Dialog
      title="Новый заказ"
      form
      locked={busy}
      onClose={onClose}
      foot={(close) => (
        <>
          <button type="button" className={ui.btn} disabled={busy} onClick={close}>Отмена</button>
          <button type="submit" form={`${id}-form`} className={`${ui.btn} ${ui.primary}`} disabled={busy}>
            {busy ? 'Создаем заказ…' : 'Создать и выбрать изделие'}
          </button>
        </>
      )}
    >
      <form id={`${id}-form`} noValidate onSubmit={submit}>
        <div className={kit.fields}>
          <div className={`${kit.field} ${kit.wide}`}>
            <label htmlFor={`${id}-customer`}>Клиент<span aria-hidden="true"> *</span></label>
            <input
              ref={customerRef}
              id={`${id}-customer`}
              className={kit.input}
              value={customer}
              placeholder="Компания или имя"
              autoComplete="off"
              autoFocus
              aria-required="true"
              aria-invalid={wrong ? true : undefined}
              aria-describedby={wrong ? `${id}-wrong` : undefined}
              onChange={(e) => setCustomer(e.target.value)}
            />
            {wrong && <span id={`${id}-wrong`} className={kit.fieldError}>Укажите клиента</span>}
          </div>
          <div className={`${kit.field} ${kit.wide}`}>
            <label htmlFor={`${id}-contact`}>Контактное лицо</label>
            <input
              id={`${id}-contact`}
              className={kit.input}
              value={contact}
              placeholder="Имя, можно позже"
              autoComplete="off"
              onChange={(e) => setContact(e.target.value)}
            />
          </div>
          {state === 'failed' && (
            <p role="alert" className={`${kit.note} ${kit.noteErr} ${kit.wide}`}>Заказ не&nbsp;создан. Проверьте связь и&nbsp;нажмите еще раз</p>
          )}
        </div>
      </form>
    </Dialog>
  );
}
