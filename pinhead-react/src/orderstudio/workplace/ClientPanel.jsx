import { useId, useState } from 'react';
import { Drawer } from '../../ui/Drawer';
import { Seg, Select } from '../../ui/kit';
import kit from '../../ui/kit.module.css';
import ui from '../../ui/theme.module.css';
import { pluralize } from '../../utils/i18n';
import { URGENT_BY_DAYS, URGENT_DAY_OPTIONS } from '../../utils/costRules';
import { emailError, innError, phoneDigits, phoneError, phoneMask } from '../model/clientInfo';
import { dueError, dueMax } from '../model/dueDate';
import { leadDaysOf } from '../model/printMethods';
import { orderUrgentDays } from '../pricing/priceOrder';
import { packagingLabel, usePackagingOptions } from '../screens/labels';
import { useSalesStore } from '../store/useSalesStore';
import { unsupportedChars } from '../tz/model/pdfGlyphs';
import DiscountField from './DiscountField';
import MoreFields from './MoreFields';
import OrderNotesField from './OrderNotesField';
import styles from './Order.module.css';

const METHODS = [
  { value: 'pickup', label: 'Самовывоз' },
  { value: 'courier', label: 'Курьер' },
  { value: 'carrier', label: 'ТК', full: 'Транспортная компания' },
];

/** Поле с проверкой: новое значение проверяется, когда из поля вышли, записанное с ошибкой — сразу */
function InfoField({ label, hint, value, error, onChange, ...input }) {
  const id = useId();
  const [left, setLeft] = useState(() => Boolean(error(value)));
  const wrong = left ? error(value) : '';
  return (
    <div className={kit.field}>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        className={kit.input}
        value={value}
        aria-invalid={wrong ? true : undefined}
        aria-describedby={wrong || hint ? `${id}-note` : undefined}
        onBlur={() => setLeft(true)}
        onChange={(e) => onChange(e.target.value)}
        {...input}
      />
      {(wrong || hint) && <span id={`${id}-note`} className={wrong ? kit.fieldError : kit.hint}>{wrong || hint}</span>}
    </div>
  );
}

/** «+7 (999) 123-45-67»: хранятся только цифры; стёрли знак маски — уходит цифра перед ним */
function PhoneField({ value, onChange }) {
  const change = (text) => {
    const digits = phoneDigits(text);
    const erasedMask = digits === value && text.length < phoneMask(value).length;
    onChange(erasedMask ? digits.slice(0, -1) : digits === '7' ? '' : digits);
  };
  return <InfoField label="Телефон" type="tel" autoComplete="off" placeholder="+7 (___) ___-__-__" value={phoneMask(value)} error={phoneError} onChange={change} />;
}

/** Ориентир для срока сдачи: самая долгая из техник нанесения в заказе */
function leadHint(order) {
  const days = leadDaysOf(order.items.flatMap((it) => it.prints.map((p) => p.method)));
  return days == null ? '' : `Ориентировочный срок по\u00a0технике нанесения\u00a0— до\u00a0${days}\u00a0${pluralize(days, 'рабочего дня', 'рабочих дней', 'рабочих дней')}`;
}

/** Что уже заполнено в «Дополнительно». Менеджера ставит система, поэтому его здесь нет */
function filledMore(order, packs) {
  const discount = order.discount?.value > 0 && `Скидка ${order.discount.value.toLocaleString('ru-RU')}\u00a0${order.discount.mode === 'sum' ? '₽' : '%'}`;
  const urgent = orderUrgentDays(order);
  return [
    order.title.trim() && 'Название',
    order.bitrix_id.trim() && 'Сделка Bitrix',
    discount,
    urgent > 0 && `Срочный пошив на\u00a0${urgent}\u00a0дней раньше`,
    order.packaging && order.packaging !== 'none' && `Упаковка «${packagingLabel(packs, order.packaging)}»`,
    order.packaging_note.trim() && 'Описание упаковки',
    order.no_chestny_znak && 'Без «Честного знака»',
  ].filter(Boolean);
}

/** Чек-лист прислал сюда за знаком, которого нет в шрифте ТЗ: поле с ним под раскрытием не прячем */
const badMore = (order) => [order.title, order.bitrix_id, order.manager, order.packaging_note].some((v) => unsupportedChars(v ?? '').length > 0);

/**
 * Панель «Заказ и клиент»: на виду то, что спрашивают у каждого клиента, остальное — в «Дополнительно». Менеджер — только чтение: это автор заказа.
 * «Комментарий к заказу и упаковке» — только когда сервер знает поле (`serverHasNotes`):
 * старый молча его пропустил бы, и после перезагрузки текст пропал бы.
 */
export default function ClientPanel({ order, readOnly, disabled = false, onChange, onClose }) {
  const packs = usePackagingOptions();
  const serverHasNotes = useSalesStore((s) => s.serverHasNotes);
  const text = (key) => ({ className: kit.input, value: order[key] ?? '', onChange: (e) => onChange({ [key]: e.target.value }) });
  const info = (patch) => onChange({ client_info: { ...order.client_info, ...patch } });
  return (
    <Drawer
      title="Заказ и клиент"
      auto
      viewOnly={readOnly}
      onClose={onClose}
      foot={(close) => <button type="button" className={`${ui.btn} ${ui.primary}`} onClick={close}>Готово</button>}
    >
      <fieldset className={kit.fieldset} disabled={readOnly || disabled}>
        <div className={styles.clientCols}>
          <section aria-labelledby="wp-client-head">
            <h3 id="wp-client-head">Клиент</h3>
            <div className={kit.fields}>
              <label className={`${kit.field} ${kit.wide}`}>Компания или имя<input {...text('customer')} autoFocus={!readOnly && matchMedia('(pointer: fine)').matches} /></label>
              <label className={kit.field}>Контактное лицо<input {...text('contact')} placeholder="Имя" /></label>
              <PhoneField value={order.client_info.phone} onChange={(phone) => info({ phone })} />
              <InfoField label="Почта" type="email" autoComplete="off" value={order.client_info.email} error={emailError} onChange={(v) => info({ email: v.trim() })} />
              <InfoField label="ИНН" hint={<>Нужен для&nbsp;счёта и&nbsp;КП</>} inputMode="numeric" autoComplete="off" value={order.client_info.inn} error={innError} onChange={(v) => info({ inn: v.replace(/\D/g, '').slice(0, 12) })} />
            </div>
          </section>
          <section aria-labelledby="wp-delivery-head">
            <h3 id="wp-delivery-head">Сроки и&nbsp;доставка</h3>
            <Seg label="Доставка" value={order.delivery_method} options={METHODS} disabled={readOnly || disabled}
              onChange={(v) => onChange({ delivery_method: v === order.delivery_method ? '' : v })} />
            <div className={kit.fields}>
              <InfoField label="Срок сдачи" hint={leadHint(order)} type="date" max={dueMax()} value={order.due_date ?? ''} error={dueError} onChange={(due_date) => onChange({ due_date })} />
              <label className={kit.field}>Адрес<input {...text('delivery_address')} /></label>
              {serverHasNotes && <OrderNotesField value={order.notes ?? ''} onChange={(notes) => onChange({ notes })} />}
            </div>
          </section>
          <div className={styles.clientMore}>
            <MoreFields title="Дополнительно" filled={filledMore(order, packs)} asked={badMore(order)}>
              <label className={kit.field}>Название заказа<input {...text('title')} placeholder="Клиент, изделие" /></label>
              <label className={kit.field}>Сделка Bitrix<input {...text('bitrix_id')} placeholder="[12345]" /></label>
              <label className={kit.field}>Менеджер<input className={kit.input} value={order.manager || ''} readOnly placeholder="не указан" /></label>
              <DiscountField discount={order.discount} onChange={(discount) => onChange({ discount })} />
              <label className={kit.field}>Срочный пошив
                <Select
                  value={orderUrgentDays(order)}
                  onChange={(e) => { const d = Number(e.target.value); onChange({ urgent_days: d, urgent: d > 0 }); }}
                >
                  {URGENT_DAY_OPTIONS.map((d) => (
                    <option key={d} value={d}>{d === 0 ? 'Обычный срок' : `На ${d} дней раньше (+${Math.round(URGENT_BY_DAYS[d] * 100)} % к изделию)`}</option>
                  ))}
                </Select>
              </label>
              <label className={kit.field}>Упаковка
                <Select value={order.packaging} onChange={(e) => onChange({ packaging: e.target.value })}>
                  {packs.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
                </Select>
              </label>
              <label className={kit.field}>Описание упаковки<input {...text('packaging_note')} /></label>
              <label className={kit.check}>
                <input type="checkbox" checked={order.no_chestny_znak} onChange={(e) => onChange({ no_chestny_znak: e.target.checked })} />
                Без «Честного знака»
              </label>
            </MoreFields>
          </div>
        </div>
      </fieldset>
    </Drawer>
  );
}
