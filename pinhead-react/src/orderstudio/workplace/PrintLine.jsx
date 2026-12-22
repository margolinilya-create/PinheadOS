import { useEffect, useState } from 'react';
import { Icon } from '../../ui/Icon';
import kit from '../../ui/kit.module.css';
import ui from '../../ui/theme.module.css';
import { artworkPreviewPath, artworkSignedUrl } from '../api/artworks';
import { methodSizeIssue } from '../model/printMethods';
import PrintRow from '../screens/PrintRow';
import { METHOD_LABELS, rub } from '../screens/labels';
import styles from './ItemTab.module.css';

/** Картинка макета: растр и SVG — сам файл, PDF и AI — готовое превью рядом; прочее и без файла — `null` */
function useArtworkThumb(path) {
  const source = /\.(png|jpe?g|webp|svg)$/i.test(path) ? path : /\.(pdf|ai)$/i.test(path) ? artworkPreviewPath(path) : '';
  const [loaded, setLoaded] = useState(null);
  useEffect(() => {
    if (!source) return undefined;
    let alive = true;
    artworkSignedUrl(source).then((url) => { if (alive) setLoaded({ source, url }); });
    return () => { alive = false; };
  }, [source]);
  return loaded?.source === source ? loaded.url : null;
}

/** Нанесение строкой: картинка, место, техника и размер, цена; нажатие раскрывает все поля (`PrintRow`) */
export default function PrintLine({ print, index, open, onToggle, readOnly, unitPrice, ...rowProps }) {
  const thumb = useArtworkThumb(print.artwork_path ?? '');
  const size = print.width_mm && print.height_mm ? `${print.width_mm}\u00a0×\u00a0${print.height_mm}\u00a0мм` : '';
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
          {(!hasArt || methodSizeIssue(print.method, print.width_mm, print.height_mm)) && (
            <span className={kit.chips}>
              {methodSizeIssue(print.method, print.width_mm, print.height_mm) && <span className={`${ui.badge} ${ui.err}`}>вне пределов</span>}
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
          <PrintRow print={print} index={index} unitPrice={unitPrice} {...rowProps} />
        </fieldset>
      )}
    </div>
  );
}
