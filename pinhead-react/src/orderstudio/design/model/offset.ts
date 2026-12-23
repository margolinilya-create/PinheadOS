/**
 * Отступ нанесения из геометрии холста — таблица решения 4 плана вехи 5а
 * (по `placementInfo` DM) и уточнение проверки скиллами «по зоне и категории»:
 *
 * | Случай                                  | `offset_from` | мм и направление            |
 * |-----------------------------------------|---------------|-----------------------------|
 * | служебная зона (`zone_id = null`, бирка) | `top_edge`    | от верха зоны               |
 * | штаны (категория `pants`)                | `top_edge`    | от пояса (якорь горловины)  |
 * | одежда с горловиной                      | `neck_seam`   | от шва горловины            |
 * | изделие без горловины (шоппер)           | `top_edge`    | от верха зоны               |
 * | рукав (веха 5б)                          | `part_seam`   | от низа рукава              |
 *
 * Мм — целые, модуль; направление — по знаку (ниже опоры — `down`, у рукава
 * вверх от низа — `up`). `offset_note` холст не трогает.
 *
 * Эту таблицу читает сервер, она не меняется. Отступы для людей у верхней одежды —
 * `seamOffsets`: от ближней опоры (горловина или низ, бок или молния) до края макета.
 */
import type { PrintOffsetDir, PrintOffsetFrom } from '../../model/types';
import type { PlacementInfo } from '../geometry/view';
import type { FlatView, GarmentType, PrintArea, SeamOffsets } from '../types';
import type { Bbox } from '../geometry/coords';
import { STANDARD_PLACEMENT, viewZone } from '../geometry/view';
import { seamRoom, seamsOf, type ViewSeams } from '../geometry/seams';

export interface PrintOffset {
  offset_mm: number;
  offset_from: PrintOffsetFrom;
  offset_dir: PrintOffsetDir;
}

const mm = (v: number) => Math.round(Math.abs(v)) || 0;

/** Отступ от верха зоны: ниже верха — `down` */
function fromZoneTop(info: PlacementInfo): PrintOffset {
  const v = info.aabb.y - info.zone.zy;
  return { offset_mm: mm(v), offset_from: 'top_edge', offset_dir: v >= 0 ? 'down' : 'up' };
}

export function offsetFor(info: PlacementInfo, area: Pick<PrintArea, 'zone_id'>, category: string): PrintOffset {
  if (area.zone_id === null) return fromZoneTop(info);
  const { kind, vertical } = info.anchor;
  if (kind === 'sleeve') return { offset_mm: mm(vertical), offset_from: 'part_seam', offset_dir: vertical >= 0 ? 'up' : 'down' };
  if (kind === 'panel') return fromZoneTop(info);
  const dir: PrintOffsetDir = vertical >= 0 ? 'down' : 'up';
  return { offset_mm: mm(vertical), offset_from: category === 'pants' ? 'top_edge' : 'neck_seam', offset_dir: dir };
}

/** Стандарт стоит ровно на своём месте: мм нанесения целые, место прижато к зоне */
const STANDARD_SLACK_MM = 1;

interface SideRef {
  view: FlatView;
  areaId: string;
  seams: ViewSeams;
  axisX: number;
  neckY: number;
}

/** Макет стоит по стандарту «Левая грудь» (место пресета с прижимом к зоне, как в `presetOps`) */
function atLeftChest(aabb: Bbox, { view, areaId, axisX, neckY }: SideRef): boolean {
  if (view.kind !== 'front') return false;
  const { zone, safeInsetMm } = viewZone(view, undefined, areaId);
  const x = Math.min(axisX + STANDARD_PLACEMENT.leftChestFromCenterMm - aabb.w / 2, zone.zx + zone.zw - safeInsetMm - aabb.w);
  const y = Math.max(neckY + STANDARD_PLACEMENT.leftChestBelowNecklineMm, zone.zy);
  return x > axisX && Math.abs(aabb.x - x) <= STANDARD_SLACK_MM && Math.abs(aabb.y - y) <= STANDARD_SLACK_MM;
}

const whole = (v: number) => Math.round(v) || 0;

function sideOffset(aabb: Bbox, ref: SideRef): SeamOffsets['h'] {
  const { seams, axisX, view } = ref;
  // Ось справочника не по середине рисунка — ни «по центру», ни мм до шва не утверждаем
  if (!seams.sides.length) return null;
  const dx = aabb.x + aabb.w / 2 - axisX;
  if (Math.abs(dx) < 0.5) return { from: 'mid', mm: 0, side: 0 };
  const side = dx > 0 ? 1 : -1;
  const inner = whole(Math.abs(dx) - aabb.w / 2);
  if (seams.zip && view.kind === 'front') return { from: 'zip', mm: inner, side };
  if (atLeftChest(aabb, ref)) return { from: 'center', mm: inner, side };
  const room = seamRoom(seams, axisX, aabb.y + aabb.h / 2);
  return room && { from: 'side', mm: whole((side > 0 ? room.right : room.left) - Math.abs(dx) - aabb.w / 2), side };
}

/**
 * Отступы верхней одежды от швов: по вертикали — от горловины, а когда центр макета
 * ниже середины изделия, — от низа; вбок — от бокового шва или молнии до ближнего
 * к ним края. Штаны, шопер, рукава, служебные зоны и неизмеренный силуэт — `null`
 */
export function seamOffsets(view: FlatView, area: Pick<PrintArea, 'id' | 'zone_id'>, aabb: Bbox, garment: GarmentType): SeamOffsets | null {
  const seams = seamsOf(view);
  const { neckline_point: neck, center_axis_x: axisX } = view.anchors;
  const top = garment !== 'pants' && garment !== 'shopper' && (view.kind === 'front' || view.kind === 'back');
  if (!seams || !neck || axisX === undefined || !top || area.zone_id === null) return null;
  const low = aabb.y + aabb.h / 2 > (neck.y + seams.hemY) / 2;
  return {
    v: low ? { from: 'hem', mm: whole(seams.hemY - aabb.y - aabb.h) } : { from: 'neck', mm: whole(aabb.y - neck.y) },
    h: sideOffset(aabb, { view, areaId: area.id, seams, axisX, neckY: neck.y }),
  };
}
