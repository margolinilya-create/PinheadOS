import PrintTechFields from '../../../screens/PrintTechFields';
import { printMethodProfile } from '../../../model/printMethods';
import kit from '../../../../ui/kit.module.css';
import styles from '../DesignTab.module.css';

/**
 * Поля техники на виду: «Доп», цвета, эффект, Pantone или нитки, комментарий.
 * Pantone — у техник, где он уместен, или если уже записан: молча его не прячем
 */
export default function TechFields({ print, readOnly, onChange }) {
  const pantone = printMethodProfile(print.method).pantone || print.pantone.length > 0;
  return (
    <fieldset className={`${kit.fields} ${styles.techFields}`} disabled={readOnly}>
      <PrintTechFields
        print={print}
        onChange={onChange}
        pantone={pantone}
        pantoneLabel={print.method === 'embroidery' ? 'Нитки, Pantone (через запятую)' : undefined}
      />
      <label className={`${kit.field} ${kit.wide}`}>Комментарий
        <textarea className={kit.input} rows={2} value={print.comment} onChange={(e) => onChange({ comment: e.target.value })} />
      </label>
    </fieldset>
  );
}
