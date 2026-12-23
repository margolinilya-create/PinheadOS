import OptionGroup from './OptionGroup';
import kit from '../../../ui/kit.module.css';
import { SCREEN_FX, getPrices } from '../../../utils/pricing';
import { HAND_FORMAT, HAND_MAX_COLORS, SCREEN_FORMATS, SCREEN_MAX_COLORS, TEXTILES, asOptions, countOptions } from './expressModel';

const FORMATS = asOptions(SCREEN_FORMATS);
const FORMATS_HAND = asOptions([...SCREEN_FORMATS, HAND_FORMAT]);
const COLORS = countOptions(SCREEN_MAX_COLORS);
const COLORS_HAND = countOptions(HAND_MAX_COLORS);
const EFFECTS = SCREEN_FX.map((f) => ({ value: f.key, label: f.label }));

/** Параметры шелкографии: формат, цвета, текстиль, эффект */
export default function ExpressSilk({ entry, onParam }) {
  const hand = entry.fmt === HAND_FORMAT;
  const formats = getPrices().screenMatrix?.[HAND_FORMAT] ? FORMATS_HAND : FORMATS;
  return (
    <>
      <OptionGroup label="Формат" options={formats} value={entry.fmt} onChange={(v) => onParam('fmt', v)} />
      {hand && <p className={kit.hint}>Ручник 47&nbsp;×&nbsp;65&nbsp;см&nbsp;— больше рамки нашего цеха (40&nbsp;×&nbsp;50&nbsp;см): печать на&nbsp;подряде, до&nbsp;двух цветов.</p>}
      <OptionGroup label="Цвета" options={hand ? COLORS_HAND : COLORS} value={entry.col} onChange={(v) => onParam('col', v)} />
      {!hand && <p className={kit.hint}>Больше {SCREEN_MAX_COLORS}&nbsp;цветов&nbsp;— это полноцвет: считайте DTF или DTG.</p>}
      <OptionGroup label="Текстиль" options={TEXTILES} value={entry.textile || 'white'} onChange={(v) => onParam('textile', v)} />
      <OptionGroup label="Эффект" options={EFFECTS} value={entry.fx || 'none'} onChange={(v) => onParam('fx', v)} />
    </>
  );
}
