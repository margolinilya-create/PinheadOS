/**
 * Где на рисунке переда и спины стоят «+» свободных мест и рукава (`GarmentSpots`). Чистая геометрия, мм.
 * Рукав на переде лежит под углом: где он кончается и как наклонен, записано в `catalog/sleeveSpots.json`
 * (снято с чертежей, `scripts/flats-sleeves.mjs`). Силуэта там нет — рукав остается в ряду мест.
 */
import type { DesignView, FlatView, GarmentFlat } from '../../types';
import type { Bbox } from '../../geometry/coords';
import { rotatedAabb } from '../../geometry/coords';
import SLEEVES from '../../catalog/sleeveSpots.json';
import { STUB_RATIO } from '../panel/placeStub';
import { PRESET_WIDTH_MM, studioPresets, withStudioPreset } from '../panel/presetOps';
import type { Place } from './places';

/** Рамка на рисунке: центр, размер, поворот по часовой стрелке */
export interface Spot { cx: number; cy: number; w: number; h: number; deg: number }

/** Из координат вида рукава — на рисунок переда; переда или рукава в таблице нет — `null` */
export function sleeveToFront(flat: GarmentFlat, kind: DesignView): ((box: Spot) => Spot) | null {
  const at = (SLEEVES as Record<string, { dx: number; y: number; deg: number } | undefined>)[flat.id];
  const axis = flat.views.find((v) => v.kind === 'front')?.anchors.center_axis_x;
  const sleeve = flat.views.find((v) => v.kind === kind)?.anchors;
  if (!at || axis === undefined || sleeve?.sleeve_center_x === undefined || sleeve.sleeve_bottom_y === undefined) return null;
  // Левый рукав на рисунке справа, правый — зеркально; сам макет не отражается
  const side = kind === 'sleeve_left' ? 1 : -1;
  const deg = at.deg * side;
  const [cos, sin] = [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];
  const [x0, y0] = [sleeve.sleeve_center_x, sleeve.sleeve_bottom_y];
  return (b) => {
    const [x, y] = [b.cx - x0, b.cy - y0];
    return { ...b, cx: axis + side * at.dx + x * cos - y * sin, cy: at.y + x * sin + y * cos, deg: b.deg + deg };
  };
}

/** Рамка, которую займет новое нанесение места: стандарт места, у служебной зоны — вся зона */
export function defaultSpot(view: FlatView, place: Pick<Place, 'area' | 'preset'>): Spot {
  const xs = place.area.polygon_mm.map((p) => p[0]);
  const ys = place.area.polygon_mm.map((p) => p[1]);
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  const zone: Spot = { cx: (x + Math.max(...xs)) / 2, cy: (y + Math.max(...ys)) / 2, w: Math.max(...xs) - x, h: Math.max(...ys) - y, deg: 0 };
  const preset = place.preset ?? studioPresets(view, place.area).find((p) => p.key in PRESET_WIDTH_MM)?.key;
  if (!preset) return zone;
  const g = withStudioPreset(view, place.area, {
    x_mm: zone.cx, y_mm: zone.cy, width_mm: 100, height_mm: 100 / STUB_RATIO, rotation_deg: 0, flip_h: false, flip_v: false,
  }, preset);
  return { cx: g.x_mm + g.width_mm / 2, cy: g.y_mm + g.height_mm / 2, w: g.width_mm, h: g.height_mm, deg: 0 };
}

export const boundsOf = (s: Spot): Bbox => rotatedAabb({ x: s.cx - s.w / 2, y: s.cy - s.h / 2, w: s.w, h: s.h }, s.deg);

export const overlaps = (a: Bbox, b: Bbox): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
