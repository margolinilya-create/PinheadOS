/**
 * Условия техники для окна нанесений: от скольких штук, сколько цветов, срок,
 * предел размера и чем нынешнее нанесение в них не укладывается. Цифры — те же,
 * что у цены, КП и проверок (`printMethods`, `quoteRules`, `printRules`); своих здесь нет.
 */
import type { SalesPrint, SalesPrintMethod } from '../../../model/types';
import {
  METHOD_LABELS, METHOD_LEAD_DAYS, METHOD_TO_TECH, isContracted, maxSizeOf, methodSizeIssue, printMethodProfile,
} from '../../../model/printMethods';
import { SCREEN_MIN_QTY } from '../../../../utils/quoteRules';
import { EMB_TIERS } from '../../../../utils/printRules';
import { FLEX_MAX_COLORS, SCREEN_MAX_COLORS } from '../../../../utils/pricingCore';
import { pluralize } from '../../../../utils/i18n';

type TechPrices = { embTiers?: number[] } | null | undefined;
type FactPrint = Pick<SalesPrint, 'method' | 'width_mm' | 'height_mm' | 'contractor' | 'contractor_days'>;

const NBSP = '\u00a0';
const mm = (w: number, h: number) => `${w}${NBSP}×${NBSP}${h}${NBSP}мм`;

/** Наименьший тираж техники; предела нет — `null` */
export function minQtyOf(method: SalesPrintMethod, prices: TechPrices): number | null {
  if (method === 'silkscreen') return SCREEN_MIN_QTY;
  return method === 'embroidery' ? (prices?.embTiers || EMB_TIERS)[0] : null;
}

const MAX_COLORS: Partial<Record<SalesPrintMethod, number>> = { silkscreen: SCREEN_MAX_COLORS, heat_transfer: FLEX_MAX_COLORS };

const isLowQty = (method: SalesPrintMethod, qty: number, prices: TechPrices) => qty > 0 && qty < (minQtyOf(method, prices) ?? 0);

function leadText(print: FactPrint): string {
  if (isContracted(print)) {
    const d = print.contractor_days;
    return d === null ? 'срок у\u00a0подрядчика не\u00a0указан' : `у\u00a0подрядчика ${d}${NBSP}${pluralize(d, 'день', 'дня', 'дней')}`;
  }
  const days = METHOD_LEAD_DAYS[print.method];
  return days === null ? 'срок по\u00a0договоренности' : `${days}${NBSP}${pluralize(days, 'рабочий день', 'рабочих дня', 'рабочих дней').replace(' ', NBSP)}`;
}

function sizeText(print: FactPrint): string {
  const max = maxSizeOf(print.method, isContracted(print));
  if (max) return `размер до\u00a0${mm(max.maxW, max.maxH)}`;
  return printMethodProfile(print.method).size ? 'на\u00a0подряде, размер без\u00a0предела' : '';
}

/** Условия выбранной техники — строками под ее названием */
export function techFacts(print: FactPrint, prices: TechPrices): string[] {
  const min = minQtyOf(print.method, prices);
  const colors = MAX_COLORS[print.method];
  const first = [
    min ? `от\u00a0${min}${NBSP}шт` : '',
    colors ? `до\u00a0${colors}${NBSP}цветов` : '',
    leadText(print),
  ].filter(Boolean).join(', ');
  return [first, sizeText(print)].filter(Boolean);
}

/** Чем техника не подходит к нынешнему размеру и тиражу — у невыбранной, одной строкой */
export function techLimit(method: SalesPrintMethod, print: FactPrint, qty: number, prices: TechPrices): string {
  // Подряд уходит вместе с техникой: у другой пределы свои
  const issue = methodSizeIssue(method, print.width_mm, print.height_mm);
  const max = issue?.kind === 'max' ? maxSizeOf(method, false) : null;
  return [
    METHOD_TO_TECH[method] ? '' : 'цена вручную',
    isLowQty(method, qty, prices) ? `мал тираж, от\u00a0${minQtyOf(method, prices)}${NBSP}шт` : '',
    max ? `больше ${mm(max.maxW, max.maxH)}` : '',
  ].filter(Boolean).join(', ');
}

export interface TechNote {
  id: 'pantone' | 'size' | 'qty';
  text: string;
  /** Ширина, при которой макет укладывается в предел техники */
  fitWidth?: number;
}

/** Наибольшая ширина с той же пропорцией, при которой макет входит в рамку техники (в любую сторону) */
function fitWidthOf(w: number, h: number, max: { maxW: number; maxH: number }): number {
  const k = Math.max(Math.min(max.maxW / w, max.maxH / h), Math.min(max.maxH / w, max.maxW / h));
  return Math.max(1, Math.floor(w * k));
}

/** Предупреждения под списком техник: размер, тираж, число цветов */
export function techNotes(print: FactPrint & Pick<SalesPrint, 'pantone' | 'colors'>, qty: number, prices: TechPrices): TechNote[] {
  const out: TechNote[] = [];
  const label = METHOD_LABELS[print.method];
  const listed = print.pantone?.length ?? 0;
  if (MAX_COLORS[print.method] && listed > print.colors) {
    out.push({ id: 'pantone', text: `Pantone указано ${listed}, а\u00a0цветов в\u00a0нанесении ${print.colors}. Цена считается по\u00a0числу цветов.` });
  }
  const contracted = isContracted(print);
  const issue = methodSizeIssue(print.method, print.width_mm, print.height_mm, contracted);
  const max = maxSizeOf(print.method, contracted);
  if (issue?.kind === 'max' && max && print.width_mm && print.height_mm) {
    out.push({
      id: 'size',
      text: `Крупно для\u00a0техники «${label}»: предел ${mm(max.maxW, max.maxH)}, сейчас ${mm(print.width_mm, print.height_mm)}.`,
      fitWidth: fitWidthOf(print.width_mm, print.height_mm, max),
    });
  } else if (issue) {
    out.push({ id: 'size', text: `${issue.text[0].toUpperCase()}${issue.text.slice(1)}.` });
  }
  if (isLowQty(print.method, qty, prices)) {
    out.push({ id: 'qty', text: `Малый тираж: ${label.toLowerCase()} от\u00a0${minQtyOf(print.method, prices)}${NBSP}шт. Меньший тираж согласуйте с\u00a0производством.` });
  }
  return out;
}
