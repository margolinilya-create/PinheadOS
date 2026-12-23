import { useId } from 'react';
import { Select } from '../../../../ui/kit';
import { typograph } from '../../../../utils/typograph';
import { flatLabel } from '../../catalog/flatLabels';
import a11y from '../../../ui/a11y.module.css';
import styles from '../DesignTab.module.css';

/**
 * Выбор силуэта позиции (план, решение 7). Типовой отмечен текстом. Смена —
 * через `onPick(flat)` (подтверждение и перенос нанесений — у вкладки).
 * Только чтение — название текстом, без выбора.
 */
export default function FlatPicker({ flats, current, readOnly, onPick }) {
  const id = useId();
  if (!current) return null;
  if (readOnly) {
    return <p className={styles.muted}>Силуэт: {typograph(flatLabel(current))}</p>;
  }
  const list = flats.some((f) => f.id === current.id) ? flats : [current, ...flats];
  return (
    <div className={styles.picker}>
      <label className={a11y.srOnly} htmlFor={id}>Силуэт</label>
      <Select id={id} value={current.id} onChange={(e) => onPick(list.find((f) => f.id === e.target.value) ?? null)}>
        {list.map((f) => <option key={f.id} value={f.id}>{flatLabel(f)}</option>)}
      </Select>
    </div>
  );
}
