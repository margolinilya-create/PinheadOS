import type { DesignView, GarmentFlat, PrintArea } from '../types';

/**
 * Зона флэта для нового логотипа: заданная (если она на этом виде и допустима
 * для модели) либо по умолчанию — первая допустимая со связью со справочником
 * зон, служебная — если других нет (как `defaultAreaId`); нет — `null`
 */
export function areaFor(
  flat: GarmentFlat,
  view: DesignView,
  areaAllowed: ((area: PrintArea) => boolean) | null | undefined,
  areaId?: string | null,
): PrintArea | null {
  const all = flat.views.find((v) => v.kind === view)?.print_areas ?? [];
  const areas = areaAllowed ? all.filter(areaAllowed) : all;
  const wanted = areaId ? areas.find((a) => a.id === areaId) : undefined;
  return wanted ?? areas.find((a) => a.zone_id) ?? areas[0] ?? null;
}
