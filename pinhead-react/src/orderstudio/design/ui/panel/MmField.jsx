import { forwardRef, useId, useState } from 'react';
import { Icon } from '../../../../ui/Icon';
import kit from '../../../../ui/kit.module.css';
import styles from '../DesignTab.module.css';

const round = (v, digits) => {
  const k = 10 ** digits;
  return String(Math.round(v * k) / k);
};

/**
 * Число инспектора: правка уходит на потере фокуса и по Enter (план,
 * решение 5), не на каждом нажатии — иначе «120» прошло бы через 1 и 12,
 * и холст с ценой прыгали бы. Пока поле не в фокусе, оно следует за
 * значением (перетаскивание, стрелки на холсте). Esc — вернуть прежнее.
 * `step` — шаг кнопок «−» и «+» по бокам; только чтение — без них.
 */
const MmField = forwardRef(function MmField({ label, value, digits = 0, min, step, onCommit, readOnly }, ref) {
  const id = useId();
  const [draft, setDraft] = useState(null);
  const shown = draft ?? round(value, digits);

  const commit = () => {
    if (draft === null) return;
    setDraft(null);
    const n = Number.parseFloat(draft.replace(',', '.'));
    if (!Number.isFinite(n)) return;
    const v = min !== undefined ? Math.max(min, n) : n;
    if (round(v, digits) !== round(value, digits)) onCommit(v);
  };

  const shift = (by) => {
    const v = Number(round(value + by, digits));
    onCommit(min !== undefined ? Math.max(min, v) : v);
  };
  const button = (icon, by, name) => (
    <button type="button" onClick={() => shift(by)} aria-label={`${name} на ${step}: ${label}`}><Icon name={icon} /></button>
  );
  const steps = Boolean(step) && !readOnly;

  return (
    <div className={kit.field}>
      <label htmlFor={id}>{label}</label>
      <span className={steps ? styles.stepper : undefined}>
        {steps && button('minus', -step, 'Меньше')}
        <input
          ref={ref}
          id={id}
          className={kit.input}
          inputMode="decimal"
          value={shown}
          readOnly={readOnly}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commit();
          }}
          // На захвате: панель слушает Escape своим нативным обработчиком раньше, чем React дойдёт до всплытия
          onKeyDownCapture={(e) => {
            if (e.key !== 'Escape' || draft === null) return;
            e.stopPropagation();
            setDraft(null);
          }}
        />
        {steps && button('plus', step, 'Больше')}
      </span>
    </div>
  );
});

export default MmField;
