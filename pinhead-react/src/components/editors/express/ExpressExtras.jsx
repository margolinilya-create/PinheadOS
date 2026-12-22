import { Icon } from '../../../ui/Icon';
import { fmtPerUnit } from '../../../utils/displayNames';
import { typograph } from '../../../utils/typograph';
import kit from '../../../ui/kit.module.css';
import s from '../ExpressCalc.module.css';

/** Обработки модели — переключатели (`aria-pressed`) в группе «Обработки» */
export default function ExpressExtras({ extras, selected, total, onToggle }) {
  return (
    <div className={s.group}>
      <p className={kit.label}>
        Обработки
        {selected.length > 0 && <span className={s.groupSum}>{fmtPerUnit(total)}</span>}
      </p>
      <div role="group" aria-label="Обработки" className={kit.opts}>
        {extras.map((e) => {
          const on = selected.includes(e.code);
          return (
            <button type="button" key={e.code} aria-pressed={on} className={kit.opt} onClick={() => onToggle(e.code)}>
              <span className={kit.box}>{on && <Icon name="check" />}</span>
              <span>
                <b>{typograph(e.name)}</b>
                <small>{fmtPerUnit(e.price)}</small>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
