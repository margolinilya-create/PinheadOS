import { useId } from 'react';
import { Icon } from '../../../../ui/Icon';
import { DesignIcon } from '../DesignIcon';
import { printMethodProfile } from '../../../model/printMethods';
import { useArtworkImage } from '../../assets/useArtworkImage';
import { PRINT_STATUS_TEXT } from './printStatus';
import styles from '../DesignTab.module.css';

/**
 * Строка макета (перенос DM `LayerRow`): миниатюра на цвете изделия, имя файла,
 * техника и размер. Действия — только у выбранной: заменить файл, выше, ниже,
 * дубль, «Снять с изделия»; у каждой `aria-label` с номером нанесения (номер в
 * ТЗ), тач-цель ≥ 44 px. Удаления строки здесь нет — только в разделе
 * «Нанесения» (проверка скиллами).
 */
export default function LayerRow({
  entry, orderId, colorHex, selected, readOnly, first, last, busy, mainRef,
  onSelect, onReplace, onUp, onDown, onDuplicate, onUnplace, status = null,
}) {
  const statusId = useId();
  const { print, index, pl } = entry;
  const img = useArtworkImage(orderId, print.artwork_path, pl.asset.has_preview);
  const st = status ? PRINT_STATUS_TEXT[status] : null;
  const n = index + 1;
  const file = pl.asset.source_file || 'Макет';
  const size = print.width_mm && print.height_mm ? `${print.width_mm} × ${print.height_mm} мм` : 'без размера';
  const detail = `${printMethodProfile(print.method).short}, ${size}${pl.stale ? ', силуэт обновлён' : ''}`;
  return (
    <li className={`${styles.layer}${selected ? ` ${styles.layerSelected}` : ''}`}>
      <button
        ref={mainRef}
        type="button"
        className={styles.layerMain}
        aria-pressed={selected}
        aria-label={`Нанесение ${n}, ${print.zone || 'без зоны'}: ${file}, ${detail}`}
        aria-describedby={st ? statusId : undefined}
        onClick={() => onSelect(selected ? null : print.key)}
      >
        <span className={styles.thumb} style={{ background: colorHex }}>
          {img && <img src={img.src} alt="" />}
        </span>
        <span className={styles.layerText}>
          <b>{file}</b>
          <small>{detail.replace(/ (×|мм)/g, '\u00a0$1').replace(/× /g, '×\u00a0')}</small>
        </span>
      </button>
      {/* Статус проверки (веха 5в, Э2): текстом, знак — только глазам */}
      {st && (
        <span id={statusId} className={`${styles.layerStatus} ${styles[`status_${status}`]}`}>
          <span aria-hidden="true">{st.sign} </span>{st.text}
        </span>
      )}
      {selected && !readOnly && (
        <span className={styles.rowActs}>
          <button type="button" className={styles.rowBtn} onClick={onReplace} disabled={busy} aria-label={`Заменить файл: нанесение ${n}`} title="Заменить файл">
            <Icon name="refresh" />
          </button>
          <button type="button" className={styles.rowBtn} onClick={onUp} disabled={last} aria-label={`Выше: нанесение ${n}`} title="Выше">
            <DesignIcon name="chevronUp" />
          </button>
          <button type="button" className={styles.rowBtn} onClick={onDown} disabled={first} aria-label={`Ниже: нанесение ${n}`} title="Ниже">
            <DesignIcon name="chevronDown" />
          </button>
          <button type="button" className={styles.rowBtn} onClick={onDuplicate} aria-label={`Дублировать нанесение ${n}`} title="Дублировать">
            <DesignIcon name="copy" />
          </button>
          <button type="button" className={styles.rowBtn} onClick={onUnplace} aria-label={`Снять с изделия нанесение ${n}`} title="Снять с изделия">
            <DesignIcon name="close" />
          </button>
        </span>
      )}
    </li>
  );
}
