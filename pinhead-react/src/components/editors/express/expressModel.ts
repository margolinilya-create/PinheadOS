/**
 * Экспресс-расчёт (веха 8, задача 4): данные и формула без React.
 *
 * Формула — прежняя (`ExpressCalc` до рестайла): изделие той же функцией, что визард
 * (`skuCost` → накладные → наценка по группе и тиражу), нанесение — сумма надбавок
 * активных зон (`calcZonePriceDirect`). Рестайл экрана сумм не меняет — это держит
 * `expressModel.test.ts` числами, снятыми со старого экрана.
 *
 * Бирок в экспрессе нет и не было (решение К9 плана вехи 8): цена бирок v4 —
 * `salesLabelPrice` по библиотеке, отдельной копии здесь не заводим.
 */
import { calcZonePriceDirect, getMarkup, getPrices } from '../../../utils/pricing';
import { skuCost, garmentSellPrice, overheadOf } from '../../../utils/costRules';
import { ceilToStep, UNIT_PRICE_STEP } from '../../../utils/quoteRules';
import { extrasForSku } from '../../../utils/skuRules';
import { shelfOf } from '../../../utils/garmentLayers';
import type { ExtraItem, Fabric, SkuItem, Trim } from '../../../types/catalog';
import type { PrintForm } from './printModel';

export type Tech = 'screen' | 'flex' | 'dtf' | 'dtg' | 'embroidery';

export interface ZoneEntry {
  active: boolean;
  tech: Tech;
  fmt: string;
  col: number;
  textile: string;
  fx: string;
  /** Размер вышивки, мм: цена идёт от площади. У прочих техник нет — их размер задаёт формат */
  width_mm?: number;
  height_mm?: number;
}

export type ZoneData = Record<string, ZoneEntry>;

export interface Option<V extends string | number = string> {
  value: V;
  label: string;
}

export const TECH_OPTIONS: Option<Tech>[] = [
  { value: 'screen', label: 'Шелкография' },
  { value: 'flex', label: 'Flex' },
  { value: 'dtf', label: 'DTF' },
  { value: 'dtg', label: 'DTG' },
  { value: 'embroidery', label: 'Вышивка' },
];

export const SCREEN_FORMATS = ['A4', 'A3', 'A3+', 'Max'];
/** Печать на подряде больше рамки цеха: до двух цветов, появляется вместе со своей ценой в прайсе */
export const HAND_FORMAT = 'Ручник';
export const HAND_MAX_COLORS = 2;
export const SCREEN_MAX_COLORS = 8;
export const DTF_FORMATS = ['A6', 'A5', 'A4', 'A3', 'A3+'];
export const DTG_FORMATS = ['A6', 'A5', 'A4', 'A3', 'A3+'];
/** Вышивка до ввода размера — та же, что берёт формула без размера */
export const EMB_DEFAULT_MM = 50;
export const TEXTILES: Option[] = [
  { value: 'white', label: 'Белый' },
  { value: 'color', label: 'Цветной ×1,3' },
];

/** Зоны модели без своего списка — как в визарде */
export const DEFAULT_GARMENT_ZONES = ['front', 'back', 'sleeve-l', 'sleeve-r'];

/** Варианты-строки как опции кнопок: значение и подпись совпадают */
export const asOptions = (values: readonly string[]): Option[] => values.map((v) => ({ value: v, label: v }));

/** 1…n как опции «Цвета» */
export const countOptions = (n: number): Option<number>[] =>
  Array.from({ length: n }, (_, i) => ({ value: i + 1, label: String(i + 1) }));

export function makeDefaultZoneEntry(active: boolean): ZoneEntry {
  return { active, tech: 'screen', fmt: 'A4', col: 1, textile: 'white', fx: 'none' };
}

export function zonesOf(sku: SkuItem | null): string[] {
  if (!sku) return [];
  return sku.zones && sku.zones.length > 0 ? sku.zones : DEFAULT_GARMENT_ZONES;
}

/** Пустой ввод режима «Изделие» */
export const INITIAL_ITEM = { skuCode: '', fabricCode: '', qty: 100, zoneData: {} as ZoneData, selectedExtras: [] as string[] };

/** Пустой ввод режима «Нанесение»; здесь, а не в `printModel`, чтобы тот грузился только со своим режимом */
export const INITIAL_PRINT: PrintForm = {
  qty: 100, entry: makeDefaultZoneEntry(true), futer: false, width: 80, height: 60, mode: 'cut', extras: [],
};

/** Обработки, доступные модели */
export function extrasFor(sku: SkuItem | null, catalog: ExtraItem[]): ExtraItem[] {
  return sku ? extrasForSku(sku, catalog) : [];
}

/** Ткани, доступные модели по её категории; без модели — все */
export function fabricsFor(sku: SkuItem | null, catalog: Fabric[]): Fabric[] {
  if (!sku) return catalog;
  return catalog.filter((f) => !f.forCategories?.length || f.forCategories.includes(shelfOf(sku)));
}

/** Новая модель — первая зона включена, остальные выключены */
export function initZoneData(zones: readonly string[]): ZoneData {
  const data: ZoneData = {};
  zones.forEach((id, i) => { data[id] = makeDefaultZoneEntry(i === 0); });
  return data;
}

/** Включить/выключить зону; последнюю включённую не выключаем — нанесение хотя бы одно */
export function toggleZone(data: ZoneData, id: string): ZoneData {
  const cur = data[id] || makeDefaultZoneEntry(false);
  if (cur.active && activeCount(data) <= 1) return data;
  return { ...data, [id]: { ...cur, active: !cur.active } };
}

export function activeCount(data: ZoneData): number {
  return Object.values(data).filter((d) => d.active).length;
}

/** Смена техники сбрасывает параметры к умолчанию техники */
export function withTech(entry: ZoneEntry | undefined, tech: Tech): ZoneEntry {
  const d = { ...makeDefaultZoneEntry(entry?.active ?? true), tech };
  return tech === 'embroidery' ? { ...d, width_mm: EMB_DEFAULT_MM, height_mm: EMB_DEFAULT_MM } : d;
}

/** Надбавка зоны, ₽/шт. Ткань — для ×1,5 шелкографии по футеру, как в визарде */
export function zoneSurcharge(d: ZoneEntry | undefined, qty: number, fabricCode?: string | null): number {
  if (!d || !d.active) return 0;
  // Стёрли сторону — цены нет: формула без размера подставила бы 50 мм
  if (d.tech === 'embroidery' && !(d.width_mm && d.height_mm)) return 0;
  return calcZonePriceDirect(d.tech, d, qty, fabricCode || undefined);
}

export interface QuoteInput {
  sku: SkuItem;
  fabric: Fabric | null;
  qty: number;
  zones: ZoneData;
  extras: string[];
  fabricsCatalog: Fabric[];
  trimCatalog: Trim[];
  extrasCatalog: ExtraItem[];
  usdRate: number;
}

export interface Quote {
  baseRaw: number;
  base: number;
  markupPct: number;
  overheadPct: number;
  extrasCost: number;
  techTotal: number;
  zoneCount: number;
  /** Изделие + нанесения до округления — суммы старого экрана */
  unitRaw: number;
  /** Цена за штуку ВВЕРХ до 5 ₽, как на рабочем месте (обход, M-3) */
  unitPrice: number;
  total: number;
}

export function quote(input: QuoteInput): Quote {
  const { sku, fabric, qty, zones } = input;
  const P = getPrices();
  const c = skuCost(sku, {
    fabricCode: fabric?.code || null,
    fabricsCatalog: input.fabricsCatalog,
    trimCatalog: input.trimCatalog,
    usdRate: input.usdRate,
    extras: input.extras,
    extrasCatalog: input.extrasCatalog,
  });
  const markupPct = getMarkup(qty, sku.category || 'tshirts', sku);
  const base = Math.round(garmentSellPrice(P, c.base, markupPct, 0));
  const active = Object.values(zones).filter((d) => d.active);
  const techTotal = active.reduce((sum, d) => sum + zoneSurcharge(d, qty, fabric?.code), 0);
  // Фурнитура (шнур, люверсы) — цена сразу отпускная: без накладных и наценки
  const unitRaw = base + techTotal + (c.hardware ?? 0);
  const unitPrice = ceilToStep(unitRaw, UNIT_PRICE_STEP);
  return {
    baseRaw: Math.round(c.base),
    base,
    markupPct,
    overheadPct: overheadOf(P),
    extrasCost: c.extras + (c.hardware ?? 0),
    techTotal,
    zoneCount: active.length,
    unitRaw,
    unitPrice,
    total: unitPrice * qty,
  };
}

/** Рубли для показа: разряды пробелом, дробь — как раньше (`toLocaleString('ru-RU')`) */
export const rub = (v: number): string => `${v.toLocaleString('ru-RU')} ₽`;
