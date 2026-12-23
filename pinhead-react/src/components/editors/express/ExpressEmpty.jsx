import { Icon } from '../../../ui/Icon';
import kit from '../../../ui/kit.module.css';
import s from '../ExpressCalc.module.css';

/** Карточка на месте результата, пока считать нечего */
export default function ExpressEmpty({ title, children }) {
  return (
    <div className={`${kit.card} ${kit.empty}`}>
      <Icon name="tag" className={s.emptyIcon} />
      <b>{title}</b>
      <span>{children}</span>
    </div>
  );
}
