import OptionGroup from './OptionGroup';
import { DTG_FORMATS, asOptions } from './expressModel';

const FORMATS = asOptions(DTG_FORMATS);
// Подписи без «×1,3»: у DTG цветной текстиль — своя таблица, а не множитель
const TEXTILES = [{ value: 'white', label: 'Белый' }, { value: 'color', label: 'Цветной' }];

/** Параметры DTG: формат печати и цвет текстиля */
export default function ExpressDtg({ entry, onParam }) {
  return (
    <>
      <OptionGroup label="Формат" options={FORMATS} value={entry.fmt} onChange={(v) => onParam('fmt', v)} />
      <OptionGroup label="Текстиль" options={TEXTILES} value={entry.textile} onChange={(v) => onParam('textile', v)} />
    </>
  );
}
