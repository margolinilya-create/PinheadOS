import { useId } from 'react';
import { Icon } from '../../../../ui/Icon';
import { printMethodProfile } from '../../../model/printMethods';
import { useArtworkImage } from '../../assets/useArtworkImage';
import { PRINT_STATUS_TEXT } from './printStatus';
import styles from '../DesignTab.module.css';

/**
 * Строка макета (перенос DM `LayerRow`): миниатюра на цвете изделия, имя файла,
 * техника и размер. Действия — только у выбранной: заменить файл, выше, ниже,
 * дубль, «Снять с изделия» (у места без файла — «Загрузить файл» и «Убрать место»); у каждой `aria-label` с номером нанесения (номер в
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
  const stub = !print.artwork_path;
  const file = stub ? 'Нет макета' : pl.asset.source_file || 'Макет';
  const replaceText = stub ? 'Загрузить файл' : 'Заменить файл';
  const offText = stub ? 'Убрать место' : 'Снять с изделия';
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
        onClick={() => onSelect(print.key)}
      >
        <span className={styles.thumb} style={{ background: colorHex }}>
          {img && <img src={img.src} alt="" />}
          {stub && <span className={styles.thumbStub}><Icon name="image" /></span>}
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
          <button type="button" className={styles.rowBtn} onClick={onReplace} disabled={busy} aria-label={`${replaceText}: нанесение ${n}`} title={replaceText}>
            <Icon name={stub ? 'upload' : 'refresh'} />
          </button>
          <button type="button" className={styles.rowBtn} onClick={onUp} disabled={last} aria-label={`Выше: нанесение ${n}`} title="Выше">
            <Icon name="chevronUp" />
          </button>
          <button type="button" className={styles.rowBtn} onClick={onDown} disabled={first} aria-label={`Ниже: нанесение ${n}`} title="Ниже">
            <Icon name="chevronDown" />
          </button>
          <button type="button" className={styles.rowBtn} onClick={onDuplicate} aria-label={`Дублировать нанесение ${n}`} title="Дублировать">
            <Icon name="copy" />
          </button>
          <button type="button" className={styles.rowBtn} onClick={onUnplace} aria-label={stub ? `${offText}: нанесение ${n}` : `${offText} нанесение ${n}`} title={offText}>
            <Icon name="x" />
          </button>
        </span>
      )}
    </li>
  );
}
