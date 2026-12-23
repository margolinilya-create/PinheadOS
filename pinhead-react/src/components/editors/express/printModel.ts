/** Режим «Нанесение»: одно нанесение на одно место, без изделия. Цена — формулой заказа */
import { calcZonePriceDirect, getPrices } from '../../../utils/pricing';
import { EMB_TIERS, type EmbMode } from '../../../utils/printRules';
import { SCREEN_MIN_QTY } from '../../../utils/quoteRules';
import { round2 } from '../../../utils/costRules';
import type { ZoneEntry } from './expressModel';

export interface PrintForm {
  qty: number;
  entry: ZoneEntry;
  /** Печать по футеру — надбавка шелкографии */
  futer: boolean;
  /** Размер макета вышивки, мм. Не в `entry`: там его прочитала бы и формула DTF вместо формата */
  width: number;
  height: number;
  mode: EmbMode;
  extras: string[];
  /** «Доп» вышивки: велкро или клеевая основа; пусто — нет */
  dop?: string;
}

export interface PrintQuote {
  /** Почему цены нет: тираж, размер макета, не помещается на плёнку, нет в прайсе */
  problem: 'qty' | 'size' | 'nofit' | 'noprice' | null;
  unit: number;
  total: number;
  /** Тираж ниже этого порога считается по первой ступени; иначе null */
  belowMin: number | null;
}

export function printQuote({ qty, entry, futer, width, height, mode, extras, dop }: PrintForm): PrintQuote {
  const none = { unit: 0, total: 0, belowMin: null };
  const embroidery = entry.tech === 'embroidery';
  if (qty < 1) return { ...none, problem: 'qty' };
  if (embroidery && !(width > 0 && height > 0)) return { ...none, problem: 'size' };
  const params = embroidery ? { width_mm: width, height_mm: height, mode, extras, dop: !!dop } : entry;
  // Футер формула узнаёт по коду ткани
  const unit = calcZonePriceDirect(entry.tech, params, qty, futer ? 'futher' : undefined);
  if (!unit) return { ...none, problem: entry.tech === 'dtf' ? 'nofit' : 'noprice' };
  const min = entry.tech === 'screen' ? SCREEN_MIN_QTY : embroidery ? (getPrices().embTiers || EMB_TIERS)[0] : 0;
  return { problem: null, unit, total: round2(unit * qty), belowMin: qty < min ? min : null };
}
