/**
 * Особые условия изделия (`order_items.spec`): кастом по превью клиента, варка
 * и напыление, описание шнура и люверсов, цена кастомной бирки, печать на пакете.
 * Хранятся только заполненные поля: у обычного изделия `spec` — пустой объект.
 * Модуль без React и сети: его читают цена, ТЗ, чек-лист, мост и экран.
 */

export type ItemCustomId = 'wash' | 'spray' | 'distress';
export type GrommetColorId = 'black' | 'white' | 'other';

export interface SalesItemSpec {
  /** Кастом: изделие по превью клиента, модель каталога — основа для расчёта */
  mode?: 'custom';
  /** Превью кастомного изделия (путь в `order-artworks`) */
  custom_pic?: string;
  /** Варка, напыление, дистресс готового изделия */
  customs?: ItemCustomId[];
  looks_note?: string;
  lace_note?: string;
  lace_img?: string;
  grommet?: GrommetColorId;
  grommet_other?: string;
  /** Цена кастомной бирки за штуку, ₽ */
  brand_price?: number;
  /** Печать на ЗИП пакете (вид упаковки остаётся `zip`) */
  pack_print?: boolean;
  /** Макет на пакет или кастомную упаковку */
  pack_art?: string;
}

export const ITEM_CUSTOMS: readonly { id: ItemCustomId; name: string }[] = [
  { id: 'wash', name: 'Варка' },
  { id: 'spray', name: 'Напыление' },
  { id: 'distress', name: 'Дистресс' },
];

export const GROMMET_COLORS: readonly { id: GrommetColorId; name: string }[] = [
  { id: 'black', name: 'Чёрные' },
  { id: 'white', name: 'Белые' },
  { id: 'other', name: 'Другой цвет' },
];

/** Категории, которым варку, напыление и дистресс не делают */
const NO_CUSTOMS = ['pants', 'shorts', 'bombers'];
export const customsAllowed = (category: string | undefined): boolean => !!category && !NO_CUSTOMS.includes(category);
export const customName = (id: ItemCustomId): string => ITEM_CUSTOMS.find((c) => c.id === id)?.name ?? id;

/** Поля `spec` с путём файла и подписью: для ТЗ, повтора заказа и копий в производство */
export const SPEC_FILES = [
  { key: 'custom_pic', title: 'Превью кастомного изделия' },
  { key: 'lace_img', title: 'Фото шнура' },
  { key: 'pack_art', title: 'Макет на пакет' },
] as const;
export type SpecFileKey = (typeof SPEC_FILES)[number]['key'];

/** Файлы, которые сейчас в деле: превью — у кастома, макет упаковки — у печати на пакете и у кастомной упаковки изделия */
export const specFiles = ({ spec, packaging }: { spec: SalesItemSpec; packaging: string }): { key: SpecFileKey; title: string; path: string }[] =>
  SPEC_FILES.flatMap(({ key, title }) => {
    const off = (key === 'custom_pic' && spec.mode !== 'custom') || (key === 'pack_art' && !spec.pack_print && packaging !== 'other');
    const own = key === 'pack_art' && !spec.pack_print ? 'Макет упаковки' : title;
    return spec[key] && !off ? [{ key, title: own, path: spec[key] }] : [];
  });

const isBlank = (v: unknown): boolean =>
  v === undefined || v === null || v === '' || v === false || (Array.isArray(v) && v.length === 0);

/** Новая `spec` с правкой: пустые поля не хранятся */
export function patchSpec(spec: SalesItemSpec, patch: { [K in keyof SalesItemSpec]?: SalesItemSpec[K] | null }): SalesItemSpec {
  return Object.fromEntries(Object.entries({ ...spec, ...patch }).filter(([, v]) => !isBlank(v))) as SalesItemSpec;
}

/** `order_items.spec` из базы: чужие ключи и значения отбрасываются */
export function specFromRow(v: unknown): SalesItemSpec {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
  const r = v as Record<string, unknown>;
  const text = (k: string) => (typeof r[k] === 'string' ? (r[k] as string) : undefined);
  const price = typeof r.brand_price === 'number' && Number.isFinite(r.brand_price) ? r.brand_price : undefined;
  return patchSpec({}, {
    mode: r.mode === 'custom' ? 'custom' : undefined,
    custom_pic: text('custom_pic'),
    customs: Array.isArray(r.customs) ? ITEM_CUSTOMS.map((c) => c.id).filter((id) => (r.customs as unknown[]).includes(id)) : undefined,
    looks_note: text('looks_note'),
    lace_note: text('lace_note'),
    lace_img: text('lace_img'),
    grommet: GROMMET_COLORS.find((c) => c.id === r.grommet)?.id,
    grommet_other: text('grommet_other'),
    brand_price: price,
    pack_print: r.pack_print === true,
    pack_art: text('pack_art'),
  });
}

/** Отступы печати на ЗИП пакете, мм: бока и низ, от клапана */
export const ZIP_GAP = { side: 20, bottom: 20, flap: 50 } as const;

/** Поле печати пакета, мм; размера нет — `null`, пакет меньше отступов — ноль или минус */
export function zipArea(width: number | null, height: number | null): { w: number; h: number } | null {
  return width && height ? { w: width - 2 * ZIP_GAP.side, h: height - ZIP_GAP.flap - ZIP_GAP.bottom } : null;
}

export const PACK_PRINT_NAME = 'Брендированный ЗИП пакет';
/** Печать на пакете: цена ЗИП пакета × 1,5 */
export const PACK_PRINT_MULT = 1.5;

interface PackLike {
  packaging_width_mm: number | null;
  packaging_height_mm: number | null;
  packaging_note: string;
  spec: SalesItemSpec;
}

/** Упаковка описана: у пакета с печатью — размер и макет, у кастомной — требования. `kind` — вид с учётом заказа */
export function packProblem(item: PackLike, kind: string, orderNote = ''): string | null {
  if (kind === 'zip' && item.spec.pack_print) {
    const area = zipArea(item.packaging_width_mm, item.packaging_height_mm);
    if (!area || area.w <= 0 || area.h <= 0 || !item.spec.pack_art) return `${PACK_PRINT_NAME}: нужны размер и\u00a0макет`;
  }
  if (kind === 'other' && !item.packaging_note.trim() && !orderNote.trim()) return 'Кастомная упаковка: нужно описание';
  return null;
}

/** «Другой цвет» люверсов выбран, а какой — не написан. `hasGrommet` — люверсы среди обработок изделия */
export const grommetColorMissing = (spec: SalesItemSpec, hasGrommet: boolean): boolean =>
  hasGrommet && spec.grommet === 'other' && !spec.grommet_other?.trim();

interface ExtraLike { code: string; name?: string; kind?: string }

/** Обработка словами для ТЗ: у шнура — описание, у люверсов — цвет */
export function extraText(extra: ExtraLike, spec: SalesItemSpec): string {
  const name = extra.name || extra.code;
  if (extra.kind === 'lace') return spec.lace_note?.trim() ? `${name}: ${spec.lace_note.trim()}` : name;
  if (extra.kind !== 'grommet') return name;
  const color = spec.grommet === 'other'
    ? spec.grommet_other?.trim() || 'цвет уточняется'
    : (spec.grommet === 'white' ? 'белые' : 'чёрные');
  return `${name}, круглые, ${color}`;
}

/** «Варка, напыление: по швам»; ничего не выбрано — пусто */
export function customsText(spec: SalesItemSpec): string {
  const names = (spec.customs ?? []).map((id, i) => (i ? customName(id).toLowerCase() : customName(id))).join(', ');
  return names && spec.looks_note?.trim() ? `${names}: ${spec.looks_note.trim()}` : names;
}
