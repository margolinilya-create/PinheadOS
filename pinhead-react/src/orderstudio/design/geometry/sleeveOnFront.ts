/**
 * Рукав на рисунке переда. Размещение по-прежнему живет в мм вида рукава: там зона, низ и ось рукава, их же читают
 * цена, ТЗ и PDF. На переде рукав лежит под углом, поэтому холст рисует вид рукава повернутым: `sleeveOnFront`
 * дает, где стоит середина низа рукава и какой у него наклон, и пересчет точек в обе стороны.
 *
 * Места сняты с чертежей (`scripts/flats-sleeves.mjs` → `catalog/sleeveSpots.json`). Силуэта в таблице нет —
 * `null`: рукав правится только на своем виде.
 */
import type { DesignView, GarmentFlat } from '../types';
import SPOTS from '../catalog/sleeveSpots.json';

export interface XY { x: number; y: number }

export interface SleeveOnFront {
  /** Середина низа рукава: в мм вида рукава и в мм переда */
  from: XY;
  to: XY;
  /** Наклон на переде, по часовой стрелке */
  deg: number;
  /** С какой стороны рукава внешний край: на рисунке левый рукав справа */
  outer: 'left' | 'right';
}

export function sleeveOnFront(flat: GarmentFlat, kind: DesignView): SleeveOnFront | null {
  if (kind !== 'sleeve_left' && kind !== 'sleeve_right') return null;
  const spot = (SPOTS as Record<string, { dx: number; y: number; deg: number } | undefined>)[flat.id];
  const axis = flat.views.find((v) => v.kind === 'front')?.anchors.center_axis_x;
  const sleeve = flat.views.find((v) => v.kind === kind)?.anchors;
  if (!spot || axis === undefined || sleeve?.sleeve_center_x === undefined || sleeve.sleeve_bottom_y === undefined) return null;
  // Правый рукав — зеркально; сам макет не отражается
  const side = kind === 'sleeve_left' ? 1 : -1;
  return {
    from: { x: sleeve.sleeve_center_x, y: sleeve.sleeve_bottom_y },
    to: { x: axis + side * spot.dx, y: spot.y },
    deg: spot.deg * side,
    outer: side > 0 ? 'right' : 'left',
  };
}

/** Точка `p` после поворота на `deg` вокруг `from` и переноса в `to` */
function carried(p: XY, from: XY, to: XY, deg: number): XY {
  const a = (deg * Math.PI) / 180;
  const [x, y] = [p.x - from.x, p.y - from.y];
  return { x: to.x + x * Math.cos(a) - y * Math.sin(a), y: to.y + x * Math.sin(a) + y * Math.cos(a) };
}

export const toFront = (s: SleeveOnFront, p: XY): XY => carried(p, s.from, s.to, s.deg);
export const toSleeve = (s: SleeveOnFront, p: XY): XY => carried(p, s.to, s.from, -s.deg);

interface Frame { x_mm: number; y_mm: number; width_mm: number; height_mm: number; rotation_deg: number }

/** Рамка макета рукава на рисунке переда */
export function frameOnFront<T extends Frame>(s: SleeveOnFront, g: T): T {
  const c = toFront(s, { x: g.x_mm + g.width_mm / 2, y: g.y_mm + g.height_mm / 2 });
  return { ...g, x_mm: c.x - g.width_mm / 2, y_mm: c.y - g.height_mm / 2, rotation_deg: g.rotation_deg + s.deg };
}

/** Виден ли макет вида `kind` на виде `view`: свой вид всегда, рукав — и на переде */
export const shownOn = (flat: GarmentFlat, kind: DesignView, view: DesignView): boolean =>
  kind === view || (view === 'front' && sleeveOnFront(flat, kind) !== null);

/** Какой вид открыть ради макета вида `kind`: он уже виден — остаемся; рукав, как в прототипе, — на переде */
export function viewFor(flat: GarmentFlat, kind: DesignView, now: DesignView): DesignView {
  if (shownOn(flat, kind, now)) return now;
  return sleeveOnFront(flat, kind) ? 'front' : kind;
}
