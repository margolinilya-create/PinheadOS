import { useId } from 'react';
import { pluralize } from '../../utils/i18n';
import kit from '../../ui/kit.module.css';

/** Предел длины держит таблица (CHECK `orders_notes_len`, миграция L) и RPC (22023, миграция K) */
export const NOTES_MAX = 2000;
/** С этой длины — отдельная живая строка «Осталось N знаков» */
export const NOTES_WARN_FROM = 1900;

/**
 * «Комментарий к заказу и упаковке» (`orders.notes`, веха 8, К5): печатается в ТЗ блоком
 * «Общее», видят все цеха. Подсказка и счётчик — в `aria-describedby`
 * (счётчик — не живой регион, иначе читалка говорила бы на каждую букву);
 * близко к пределу — отдельная живая строка. Правка закрыта вне черновика
 * (`fieldset disabled` панели) — поле только для чтения.
 */
export default function OrderNotesField({ value, onChange }) {
  const id = useId();
  const len = value.length;
  const left = NOTES_MAX - len;
  return (
    <div className={`${kit.field} ${kit.wide}`}>
      <label htmlFor={`${id}-notes`}>Комментарий к заказу и упаковке</label>
      <textarea
        id={`${id}-notes`}
        className={kit.input}
        rows={3}
        maxLength={NOTES_MAX}
        value={value}
        aria-describedby={`${id}-hint ${id}-count`}
        onChange={(e) => onChange(e.target.value.slice(0, NOTES_MAX))}
      />
      <span id={`${id}-hint`} className={kit.hint}>Попадёт в&nbsp;ТЗ, в&nbsp;блок «Общее». Видят все цеха</span>
      <span id={`${id}-count`} className={kit.hint}>{len} из {NOTES_MAX}</span>
      <span role="status" className={kit.hint}>
        {len >= NOTES_WARN_FROM ? `Осталось ${left} ${pluralize(left, 'знак', 'знака', 'знаков')}` : ''}
      </span>
    </div>
  );
}

