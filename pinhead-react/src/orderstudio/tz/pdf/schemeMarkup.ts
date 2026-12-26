/** Разметка чертежей стандартных схем для PDF ТЗ. Отдельно от экрана: сам текст SVG нужен только движку */
import leftHem from '../../catalog/schemes/left-hem.svg?raw';
import rightHem from '../../catalog/schemes/right-hem.svg?raw';
import leftSleeve from '../../catalog/schemes/left-sleeve.svg?raw';
import rightSleeve from '../../catalog/schemes/right-sleeve.svg?raw';
import waistLeft from '../../catalog/schemes/waist-left.svg?raw';
import waist from '../../catalog/schemes/waist.svg?raw';

export const SCHEME_MARKUP: Readonly<Record<string, string>> = {
  'left-hem': leftHem,
  'right-hem': rightHem,
  'left-sleeve': leftSleeve,
  'right-sleeve': rightSleeve,
  'waist-left': waistLeft,
  waist: waist,
};
