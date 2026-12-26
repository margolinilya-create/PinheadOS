/**
 * Логотип → нанесение на холсте (веха 5а, задача 5). Чистая функция: файл
 * уже в бакете, здесь только новая позиция нанесений.
 *
 * - зона по умолчанию — первая зона вида со связью со справочником зон
 *   (`zone_id`); служебная (этикетка) — только если других нет;
 * - размер — свой размер файла, ужатый до зоны; место — стандартное
 *   (`STANDARD_PLACEMENT`: центр груди, центр спины) либо точка сброса при
 *   перетаскивании файла на холст (центр в точке, рамка внутри зоны);
 * - **без задвоения** (проверка скиллами, архитектура): если в зоне уже есть
 *   строка нанесения с тем же именем зоны, НЕ размещённая на этом флэте,
 *   раскладка, файл, мм и отступ дописываются ей — новое нанесение не
 *   создаётся, цена та же. Техника и прочие поля строки (Pantone, цвета,
 *   комментарий) — её. «Не размещена на этом флэте» = нет раскладки по форме
 *   с этим `flat_id` ЛЮБОЙ версии (веха 5б, задача 5): раскладки нет, она
 *   битая или стоит на другом/снятом флэте. Раскладка прежней версии этого
 *   флэта, чья зона пропала в новой, — своё нанесение, а не свободная строка:
 *   иначе она приняла бы чужой логотип;
 * - **заглушка** (место выбрано, файла еще нет — `ui/panel/placeStub`) в той же
 *   зоне принимает файл первой: место, ширина и техника ее, высота — по файлу.
 */
import type { SalesPrint } from '../../model/types';
import type { AssetMeta, DesignView, GarmentFlat } from '../types';
import { viewZone } from '../geometry/view';
import { applyPlacement, newPlacedPrint, placementOf, zoneNameOf, type NewPlacedCtx, type PlaceCtx } from './layout';
import { hasPlacedLayout } from './layoutMark';

export type PlaceArtworkCtx = NewPlacedCtx;

export interface PlaceArtworkResult {
  prints: SalesPrint[];
  /** Ключ поставленного нанесения (новое или дописанная строка) */
  key: string;
}

export interface PlaceArtworkOpts {
  /** Точка сброса файла на холст, мм флэта */
  at?: { x_mm: number; y_mm: number };
  /** Выбранное нанесение: из двух заглушек зоны файл получает она */
  selectedKey?: string | null;
}

/* Зона для нового логотипа — в `geometry/view` (её читает и холст; конвейер логотипа — ленивый чанк) */
export { defaultAreaId } from '../geometry/view';

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(Math.max(lo, hi), v));

/** Строки той же зоны без раскладки на этом флэте (любой версии) */
export function unplacedRows(prints: SalesPrint[], zone: string, flat: GarmentFlat): SalesPrint[] {
  return prints.filter((p) => !hasPlacedLayout(p.layout, flat.id) && p.zone.trim() === zone);
}

/** Из свободных строк — сначала без файла или с тем же файлом */
function unplacedRow(prints: SalesPrint[], zone: string, artworkPath: string, flat: GarmentFlat): SalesPrint | undefined {
  const free = unplacedRows(prints, zone, flat);
  return free.find((p) => !p.artwork_path || p.artwork_path === artworkPath) ?? free[0];
}

/** Поставленное нанесение — в свободную строку (техника и прочие поля ее) или новой строкой в конец */
export function mergeIntoRow(prints: SalesPrint[], row: SalesPrint | undefined, placed: SalesPrint): PlaceArtworkResult {
  if (!row) return { prints: [...prints, placed], key: placed.key };
  const merged: SalesPrint = {
    ...row,
    zone: placed.zone,
    zone_id: placed.zone_id,
    width_mm: placed.width_mm,
    height_mm: placed.height_mm,
    artwork_path: placed.artwork_path,
    offset_mm: placed.offset_mm,
    offset_from: placed.offset_from,
    offset_dir: placed.offset_dir,
    layout: placed.layout,
  };
  return { prints: prints.map((p) => (p === row ? merged : p)), key: row.key };
}

/** Заглушка этой зоны: место стоит, файла нет; выбранная — первой */
function stubOf(prints: SalesPrint[], areaId: string, ctx: PlaceArtworkCtx, selectedKey?: string | null): SalesPrint | undefined {
  const stubs = prints.filter((p) => {
    const pl = p.artwork_path ? null : placementOf(p, ctx.flat);
    return pl?.view === ctx.view && pl.area_id === areaId;
  });
  return stubs.find((p) => p.key === selectedKey) ?? stubs[0];
}

/**
 * Файл в уже стоящее нанесение: место, ширина, техника и поворот прежние, высота —
 * по пропорции файла. У заглушки рамка была условной, поэтому высокий макет
 * ужимается до зоны и не съезжает ниже нее. Не вышло — `null`
 */
export function withArtworkFile(print: SalesPrint, asset: AssetMeta, artworkPath: string, ctx: PlaceCtx): SalesPrint | null {
  const pl = placementOf(print, ctx.flat);
  const view = pl && ctx.flat.views.find((v) => v.kind === pl.view);
  if (!pl || !view) return null;
  let next = { ...pl, height_mm: pl.width_mm * (asset.intrinsic_h_mm / asset.intrinsic_w_mm), asset, artwork_path: artworkPath };
  if (!print.artwork_path && view.print_areas.some((a) => a.id === pl.area_id)) {
    const { zone, safeInsetMm: inset } = viewZone(view, undefined, pl.area_id);
    const k = Math.min(1, (zone.zw - 2 * inset) / next.width_mm, (zone.zh - 2 * inset) / next.height_mm);
    const width_mm = next.width_mm * k;
    const height_mm = next.height_mm * k;
    next = {
      ...next, width_mm, height_mm,
      x_mm: pl.x_mm + (pl.width_mm - width_mm) / 2,
      y_mm: clamp(pl.y_mm, zone.zy, zone.zy + zone.zh - height_mm),
    };
  }
  const placed = applyPlacement(print, next, ctx);
  return placed === print ? null : placed;
}

/** Перенести рамку центром в точку, не выходя за зону */
function moveTo(print: SalesPrint, at: { x_mm: number; y_mm: number }, ctx: PlaceArtworkCtx): SalesPrint {
  const pl = placementOf(print, ctx.flat);
  const view = ctx.flat.views.find((v) => v.kind === ctx.view);
  if (!pl || !view) return print;
  const { zone } = viewZone(view, undefined, pl.area_id);
  const x = clamp(at.x_mm - pl.width_mm / 2, zone.zx, zone.zx + zone.zw - pl.width_mm);
  const y = clamp(at.y_mm - pl.height_mm / 2, zone.zy, zone.zy + zone.zh - pl.height_mm);
  return applyPlacement(print, { ...pl, x_mm: x, y_mm: y }, ctx);
}

/** Поставить файл в зону вида. Зоны нет или раскладка не по форме — `null` */
export function placeArtwork(
  prints: SalesPrint[],
  asset: AssetMeta,
  artworkPath: string,
  areaId: string,
  ctx: PlaceArtworkCtx,
  opts: PlaceArtworkOpts = {},
): PlaceArtworkResult | null {
  const area = ctx.flat.views.find((v) => v.kind === ctx.view)?.print_areas.find((a) => a.id === areaId);
  if (!area) return null;
  const stub = stubOf(prints, areaId, ctx, opts.selectedKey);
  if (stub) {
    const filled = withArtworkFile(stub, asset, artworkPath, ctx);
    return filled && { prints: prints.map((p) => (p === stub ? filled : p)), key: stub.key };
  }
  const row = unplacedRow(prints, zoneNameOf(area, ctx.zonesCatalog), artworkPath, ctx.flat);
  const created = newPlacedPrint(asset, artworkPath, areaId, row ? { ...ctx, method: row.method } : ctx);
  if (!created) return null;
  const placed = opts.at ? moveTo(created, opts.at, ctx) : created;
  return mergeIntoRow(prints, row, placed);
}
