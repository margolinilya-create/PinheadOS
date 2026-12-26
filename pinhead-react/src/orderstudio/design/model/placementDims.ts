/**
 * Что подписано на холсте у выбранного нанесения: два отступа — по вертикали и вбок —
 * и стороны зоны, у которых макет вышел за край или стоит слишком близко.
 *
 * Опоры и числа — те же, что в полях панели (`panelOps.verticalField`, `sideField`, `horizontalOffset`)
 * и в тексте отступа ТЗ (`model/printOffset`): совпадение держит `placementDims.test.ts`.
 * Отступы до краев зоны, пока с ними все в порядке, не показываются: на холсте было семь чисел без подписей,
 * и нужные два среди них терялись (замечание владельца, 26.12.2026).
 */
import type { FlatView, GarmentType, Placement, PrintArea, SeamOffsets } from '../types';
import type { Bbox } from '../geometry/coords';
import type { PlacementInfo } from '../geometry/view';
import { placementInfo } from '../geometry/view';
import { seamOffsets } from './offset';

type Geometry = Pick<Placement, 'x_mm' | 'y_mm' | 'width_mm' | 'height_mm' | 'rotation_deg'>;

/** `danger` — макет зашел за низ, шов, молнию или зону; `warn` — стоит слишком близко к краю зоны */
export type DimTone = 'dim' | 'danger' | 'warn';

/** Отступ: от опоры `from` до края (или середины) макета `to`, мм флэта по своей оси */
export interface Dim {
  from: number;
  to: number;
  text: string;
  tone: DimTone;
}

export type ZoneSide = 'left' | 'right' | 'top' | 'bottom';

export interface ZoneProblem {
  side: ZoneSide;
  /** Макет вышел за зону; иначе — ближе безопасного отступа */
  out: boolean;
  /** `null` — это же число уже подписано отступом от верха зоны */
  text: string | null;
}

export interface PlacementDims {
  info: PlacementInfo;
  /** Ось, от которой идет отступ вбок */
  axisX: number;
  vertical: Dim;
  /** `centered` — макет по центру, числа нет; `null` — ось справочника не по рисунку, ничего не утверждаем */
  side: Dim | 'centered' | null;
  problems: ZoneProblem[];
}

const whole = (v: number) => Math.round(v) || 0;

const dim = (from: number, to: number, mm: number, ref: string, over: string): Dim =>
  ({ from, to, text: mm < 0 ? `${-mm} мм ${over}` : `${mm} мм от ${ref}`, tone: mm < 0 ? 'danger' : 'dim' });

/** Выше горловины, пояса или верха зоны макет стоять может: это место, а не ошибка */
const below = (from: number, to: number, ref: string): Dim => ({ ...dim(from, to, whole(to - from), ref, `выше ${ref}`), tone: 'dim' });

function verticalDim(view: FlatView, area: PrintArea, garment: GarmentType, info: PlacementInfo, seams: SeamOffsets | null): Dim {
  const { aabb, zone, anchor } = info;
  const bottom = aabb.y + aabb.h;
  if (seams?.v.from === 'hem') return dim(bottom + seams.v.mm, bottom, seams.v.mm, 'низа', 'за низом');
  if (area.zone_id === null) return below(zone.zy, aabb.y, 'верха зоны');
  if (anchor.kind === 'sleeve') return dim(bottom + anchor.vertical, bottom, whole(anchor.vertical), 'низа рукава', 'за низом рукава');
  if (anchor.kind === 'panel') return below(zone.zy, aabb.y, 'верха зоны');
  return below(view.anchors.neckline_point?.y ?? zone.zy, aabb.y, garment === 'pants' ? 'пояса' : 'горловины');
}

function sideDim(axisX: number, { x, w }: Bbox, seams: SeamOffsets | null): PlacementDims['side'] {
  if (!seams) {
    const mid = x + w / 2;
    const mm = Math.abs(whole(mid - axisX));
    return mm === 0 ? 'centered' : { from: axisX, to: mid, text: `${mm} мм от центра`, tone: 'dim' };
  }
  const { h } = seams;
  if (!h) return null;
  if (h.from === 'mid') return 'centered';
  // Боковой шов — снаружи от макета, молния и центр — изнутри
  const out = h.from === 'side' ? h.side : -h.side;
  const edge = out > 0 ? x + w : x;
  const [ref, over] = { side: ['бокового шва', 'за боковым швом'], zip: ['молнии', 'за молнией'], center: ['центра', 'за центром'] }[h.from];
  const d = dim(edge + out * h.mm, edge, h.mm, ref, over);
  return h.from === 'center' ? { ...d, tone: 'dim' } : d;
}

const SIDES: ZoneSide[] = ['left', 'right', 'top', 'bottom'];

function zoneProblems({ dimensions, safeInsetMm }: PlacementInfo): ZoneProblem[] {
  return SIDES.flatMap((side) => {
    const mm = whole(dimensions[side]);
    if (mm >= safeInsetMm && mm >= 0) return [];
    return [mm < 0 ? { side, out: true, text: `${-mm} мм за зоной` } : { side, out: false, text: `${mm} мм до края зоны` }];
  });
}

export function placementDims(view: FlatView, area: PrintArea, pl: Geometry, garment: GarmentType): PlacementDims {
  const info = placementInfo(view, { x: pl.x_mm, y: pl.y_mm, w: pl.width_mm, h: pl.height_mm }, pl.rotation_deg, undefined, area.id);
  const { aabb } = info;
  const seams = seamOffsets(view, area, aabb, garment);
  const axisX = aabb.x + aabb.w / 2 - info.anchor.horizontal;
  const vertical = verticalDim(view, area, garment, info, seams);
  const side = sideDim(axisX, aabb, seams);
  const problems = zoneProblems(info);
  // Отступ и так считается от верха зоны — предупреждает он сам, второй подписи с тем же числом нет
  const top = seams?.v.from !== 'hem' && vertical.from === info.zone.zy && problems.find((z) => z.side === 'top');
  if (!top) return { info, axisX, vertical, side, problems };
  return {
    info,
    axisX,
    vertical: { ...vertical, tone: top.out ? 'danger' : 'warn' },
    side,
    problems: problems.map((z) => (z === top ? { ...z, text: null } : z)),
  };
}
