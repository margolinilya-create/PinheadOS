import { printMethodProfile } from '../../../model/printMethods';
import { hasPlacedLayout } from '../../model/layoutMark';
import ui from '../../../../ui/theme.module.css';
import styles from '../DesignTab.module.css';

/**
 * «Без холста» — нанесения позиции, которых нет на силуэте: зоны без вида
 * (рукав, капюшон, штанина — решение владельца 3), строки без файла, раскладки
 * на другом силуэте. Правятся строками в разделе «Нанесения» (`onOpenItem`).
 *
 * Раскладка, которую холст не показывает (силуэт снят администратором, в новой
 * версии нет зоны), на «Изделии» всё ещё держит строку «на холсте» — зона и мм
 * там только для чтения. Такой строке — «Освободить раскладку» (`onRelease`:
 * `layout = null`): строка становится обычной, правится на «Изделии» или
 * ставится на холст заново. Без этого её можно было бы только удалить.
 */
export default function UnplacedList({ prints, flatId, readOnly, onOpenItem, onRelease }) {
  return (
    <section className={styles.step} aria-label="Нанесения без холста">
      <h3 className={styles.stepHead}>Без холста</h3>
      <div className={styles.stepBody}>
        <ul className={styles.issues}>
          {prints.map(({ print, index }) => {
            const stuck = hasPlacedLayout(print.layout, flatId);
            return (
              <li key={print.key}>
                Нанесение {index + 1}, {print.zone || 'без зоны'}, {printMethodProfile(print.method).label}
                {stuck && <span className={styles.warnText}>, раскладка для&nbsp;силуэта, которого здесь нет</span>}
                {stuck && !readOnly && (
                  <button
                    type="button"
                    className={`${ui.btn} ${ui.sm}`}
                    aria-label={`Освободить раскладку нанесения ${index + 1}`}
                    onClick={() => onRelease(print.key)}
                  >
                    Освободить раскладку
                  </button>
                )}
              </li>
            );
          })}
        </ul>
        <p className={styles.muted}>Эти нанесения задаются строками: размер, зона и{'\u00a0'}отступ&nbsp;— в{'\u00a0'}разделе «Нанесения».</p>
        <div className={styles.row}>
          <button type="button" className={`${ui.btn} ${ui.sm}`} onClick={onOpenItem}>Открыть нанесения</button>
        </div>
      </div>
    </section>
  );
}
