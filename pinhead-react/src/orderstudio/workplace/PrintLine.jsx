import { Icon } from '../../ui/Icon';
import kit from '../../ui/kit.module.css';
import ui from '../../ui/theme.module.css';
import { isContracted, methodSizeIssue } from '../model/printMethods';
import PrintRow from '../screens/PrintRow';
import { useArtworkThumb } from '../screens/useArtworkThumb';
import { useLightArt } from '../screens/useLightArt';
import { METHOD_LABELS, rub } from '../screens/labels';
import styles from './ItemTab.module.css';

/**
 * Нанесение строкой: картинка, место, техника и размер, цена. Нажатие открывает
 * редактор на этом нанесении; стрелка справа раскрывает поля (`PrintRow`).
 * На телефоне редактор только показывает, поэтому нанесение, которого на изделии
 * ещё нет, раскрывает свои поля.
 */
export default function PrintLine({ print, index, open, onToggle, readOnly, unitPrice, placed, lowQty = false, onOpenDesign, designViewOnly, ...rowProps }) {
  const thumb = useArtworkThumb(print.artwork_path ?? '');
  const light = useLightArt(thumb);
  const size = print.width_mm && print.height_mm ? `${print.width_mm}\u00a0×\u00a0${print.height_mm}\u00a0мм` : '';
  const outOfRange = methodSizeIssue(print.method, print.width_mm, print.height_mm, isContracted(print));
  const formId = `print-form-${print.key}`;
  const hasArt = !!(print.artwork_path || print.artwork_url);
  const name = print.zone || `Нанесение ${index + 1}`;
  const toEditor = !!onOpenDesign && (placed || !designViewOnly);
  return (
    <div className={styles.line}>
      <div className={styles.lineRow}>
        <button
          type="button"
          className={styles.lineHead}
          title={toEditor ? (readOnly || designViewOnly ? 'Посмотреть на изделии' : 'Открыть в редакторе') : undefined}
          aria-expanded={toEditor ? undefined : open}
          aria-controls={!toEditor && open ? formId : undefined}
          onClick={toEditor ? onOpenDesign : onToggle}
        >
          <span className={`${styles.thumb} ${hasArt ? '' : styles.noArt}`} data-light={light || undefined} aria-hidden="true">
            {thumb ? <img src={thumb} alt="" /> : <Icon name="printer" />}
          </span>
          <span className={styles.lineText}>
            <b>{name}</b>
            <small>{[METHOD_LABELS[print.method], isContracted(print) && 'подряд', size].filter(Boolean).join(', ')}</small>
            {(!hasArt || outOfRange || lowQty) && (
              <span className={kit.chips}>
                {outOfRange && <span className={`${ui.badge} ${ui.err}`}>вне пределов</span>}
                {lowQty && <span className={`${ui.badge} ${ui.warn}`}>мал тираж</span>}
                {!hasArt && <span className={`${ui.badge} ${ui.warn}`}>нет макета</span>}
              </span>
            )}
          </span>
          <span className={styles.linePrice}>
            <b>{unitPrice ? `+${rub(unitPrice)}` : '—'}</b>
            <small>за&nbsp;штуку</small>
          </span>
        </button>
        <button type="button" className={`${kit.iconBtn} ${styles.lineToggle}`} aria-label={`Параметры нанесения: ${name}`} title="Параметры нанесения" aria-expanded={open} aria-controls={open ? formId : undefined} onClick={onToggle}>
          <Icon name="chevronDown" className={kit.chevron} />
        </button>
      </div>
      {open && (
        <fieldset id={formId} className={styles.lineForm} disabled={readOnly}>
          <PrintRow
            print={print}
            index={index}
            unitPrice={unitPrice}
            readOnly={readOnly}
            placed={placed}
            onOpenDesign={readOnly ? undefined : onOpenDesign}
            designViewOnly={designViewOnly}
            {...rowProps}
          />
        </fieldset>
      )}
    </div>
  );
}
