import { useId } from 'react';
import { Select } from '../../../ui/kit';
import { typograph } from '../../../utils/typograph';
import kit from '../../../ui/kit.module.css';

/** Поле экспресса: подпись, связанная с контролом по id, и подсказка через `aria-describedby` */
export default function ExpressField({ label, hint, as = 'input', wide = false, children, ...rest }) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const control = { id, 'aria-describedby': hintId, ...rest };
  return (
    <div className={wide ? `${kit.field} ${kit.wide}` : kit.field}>
      <label htmlFor={id}>{label}</label>
      {as === 'select' ? <Select {...control}>{children}</Select> : <input {...control} className={kit.input} />}
      {hint && <span id={hintId} className={kit.hint}>{typeof hint === 'string' ? typograph(hint) : hint}</span>}
    </div>
  );
}
