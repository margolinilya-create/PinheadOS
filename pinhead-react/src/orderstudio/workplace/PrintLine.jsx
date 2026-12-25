import { Icon } from '../../ui/Icon';
import kit from '../../ui/kit.module.css';
import ui from '../../ui/theme.module.css';
import { isContracted, methodSizeIssue } from '../model/printMethods';
import PrintRow from '../screens/PrintRow';
import { useArtworkThumb } from '../screens/useArtworkThumb';
import { METHOD_LABELS, rub } from '../screens/labels';
import styles from './ItemTab.module.css';

/** Нанесение строкой: картинка, место, техника и размер, цена; нажатие раскрывает все поля (`PrintRow`) */
export default function PrintLine({ print, index, open, onToggle, readOnly, unitPrice, ...rowProps }) {
  const thumb = useArtworkThumb(print.artwork_path ?? '');
  const size = print.width_mm && print.height_mm ? `${print.width_mm}\u00a0×\u00a0${print.height_mm}\u00a0мм` : '';
  const outOfRange = methodSizeIssue(print.method, print.width_mm, print.height_mm, isContracted(print));
  const formId = `print-form-${print.key}`;
  const hasArt = !!(print.artwork_path || print.artwork_url);
  return (
    <div className={styles.line}>
      <button type="button" className={styles.lineHead} aria-expanded={open} aria-controls={open ? formId : undefined} onClick={onToggle}>
        <span className={`${styles.thumb} ${hasArt ? '' : styles.noArt}`} aria-hidden="true">
          {thumb ? <img src={thumb} alt="" /> : <Icon name="printer" />}
        </span>
        <span className={styles.lineText}>
          <b>{print.zone || `Нанесение ${index + 1}`}</b>
          <small>{[METHOD_LABELS[print.method], size].filter(Boolean).join(', ')}</small>
          {(!hasArt || outOfRange) && (
            <span className={kit.chips}>
              {outOfRange && <span className={`${ui.badge} ${ui.err}`}>вне пределов</span>}
              {!hasArt && <span className={`${ui.badge} ${ui.warn}`}>нет макета</span>}
            </span>
          )}
        </span>
        <span className={styles.linePrice}>
          <b>{unitPrice ? `+${rub(unitPrice)}` : '—'}</b>
          <small>за&nbsp;штуку</small>
        </span>
        <Icon name="chevronDown" className={kit.chevron} />
      </button>
      {open && (
        <fieldset id={formId} className={styles.lineForm} disabled={readOnly}>
          <PrintRow print={print} index={index} unitPrice={unitPrice} readOnly={readOnly} {...rowProps} />
        </fieldset>
      )}
    </div>
  );
}
