/**
 * Новое место нанесения без файла: заглушка «нет макета». Это обычная строка
 * нанесения с раскладкой и пустым `artwork_path`, поэтому холст, техника, цена
 * и расположение работают сразу; отправку держит чек-лист («Добавьте макет»).
 * Файл в заглушку кладет `model/placeArtwork`.
 *
 * Свободная строка той же зоны (без холста и без файла) занимается, а не
 * дублируется: вторая строка удвоила бы цену. Ее размер, техника и поля остаются.
 */
import type { SalesPrint } from '../../../model/types';
import type { AssetMeta } from '../../types';
import { applyPlacement, newPlacedPrint, placementOf, zoneNameOf, type NewPlacedCtx } from '../../model/layout';
import { mergeIntoRow, unplacedRows, type PlaceArtworkResult } from '../../model/placeArtwork';
import { PRESET_WIDTH_MM, studioPresets, withStudioPreset } from './presetOps';

/** Рамка до загрузки файла, мм: у зоны без своего стандарта, пропорция — как у логотипа с надписью */
const STUB_WIDTH_MM = 250;
const STUB_RATIO = 2;

const stubAsset = (w: number, h: number): AssetMeta => ({
  type: 'svg', source_file: '', intrinsic_w_mm: w, intrinsic_h_mm: h, size_estimated: false, has_preview: false,
});

/** Поставить заглушку в зону; зоны нет или в ней ждет строка с файлом — `null` */
export function placeStub(prints: SalesPrint[], areaId: string, ctx: NewPlacedCtx): PlaceArtworkResult | null {
  const view = ctx.flat.views.find((v) => v.kind === ctx.view);
  const area = view?.print_areas.find((a) => a.id === areaId);
  if (!view || !area) return null;
  const free = unplacedRows(prints, zoneNameOf(area, ctx.zonesCatalog), ctx.flat);
  const row = free.find((p) => !p.artwork_path);
  if (!row && free.length > 0) return null;

  const own = row?.width_mm && row.height_mm ? { w: row.width_mm, h: row.height_mm } : null;
  const asset = own ? stubAsset(own.w, own.h) : stubAsset(STUB_WIDTH_MM, STUB_WIDTH_MM / STUB_RATIO);
  const created = newPlacedPrint(asset, '', areaId, row ? { ...ctx, method: row.method } : ctx);
  if (!created) return null;

  const standard = own ? undefined : studioPresets(view, area).find((p) => p.key in PRESET_WIDTH_MM);
  const pl = standard ? placementOf(created, ctx.flat) : null;
  const placed = standard && pl
    ? applyPlacement(created, { ...pl, ...withStudioPreset(view, area, pl, standard.key) }, ctx)
    : created;
  return mergeIntoRow(prints, row, placed);
}
