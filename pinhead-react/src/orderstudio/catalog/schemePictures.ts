/** Адреса чертежей стандартных схем для экрана. `no-inline`: чертёж качается, когда его показывают, а не вместе с экраном заказа */
import leftHem from './schemes/left-hem.svg?url&no-inline';
import rightHem from './schemes/right-hem.svg?url&no-inline';
import leftSleeve from './schemes/left-sleeve.svg?url&no-inline';
import rightSleeve from './schemes/right-sleeve.svg?url&no-inline';
import waistLeft from './schemes/waist-left.svg?url&no-inline';
import waist from './schemes/waist.svg?url&no-inline';

export const SCHEME_PICTURES: Readonly<Record<string, string>> = {
  'left-hem': leftHem,
  'right-hem': rightHem,
  'left-sleeve': leftSleeve,
  'right-sleeve': rightSleeve,
  'waist-left': waistLeft,
  waist: waist,
};
