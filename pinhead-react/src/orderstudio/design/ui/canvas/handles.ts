/**
 * Кнопки вокруг выбранного макета, как в прототипе (`handleSvg`): поворот сверху на «ножке», копия и удаление —
 * у верхних углов, отражение и размер — у нижних. Здесь — где они стоят и что делают поворот и размер.
 *
 * Место — в экранных px, поэтому при любом приближении кнопки одного размера. Обычно они идут за углами
 * повернутого макета. Угол ушел за край холста (сильное приближение, макет у самого верха) — кнопки встают
 * по видимой части макета: убрать их вовсе значило бы, что крупный макет нечем повернуть и удалить.
 */
import type { Bbox } from '../../geometry/coords';
import type { Point, Geometry } from './canvasMath';

export const HANDLE_IDS = ['rotate', 'copy', 'trash', 'flip', 'resize'] as const;
export type HandleId = (typeof HANDLE_IDS)[number];

export interface HandleSpots {
  at: Record<HandleId, Point>;
  /** Ножка поворота: от середины стороны макета до кнопки; кнопки стоят по краю экрана — ее нет */
  stem: [Point, Point] | null;
}

/** `r` — радиус видимого кружка, `hit` — сторона области нажатия, `out` — вынос от угла макета, px */
export const HANDLE_SIZE = {
  fine: { r: 11, hit: 30, out: 11 },
  coarse: { r: 14, hit: 44, out: 16 },
} as const;
const STEM_PX = 16;

export interface PxFrame { cx: number; cy: number; w: number; h: number; rotation: number }

const inside = (p: Point, b: Bbox, m: number) => p.x >= b.x + m && p.x <= b.x + b.w - m && p.y >= b.y + m && p.y <= b.y + b.h - m;

/** Насколько поворот поднят над верхними углами: соседние области нажатия не накладываются */
const lift = (halfW: number, hit: number) => Math.max(STEM_PX, Math.sqrt(Math.max(0, hit * hit - halfW * halfW)));

/** Отрезок не короче `min` внутри [lo, hi]: сначала растет в обе стороны, потом сдвигается от края */
function span(from: number, to: number, min: number, lo: number, hi: number): [number, number] {
  let [a, b] = [Math.max(from, lo), Math.min(to, hi)];
  const lack = min - (b - a);
  if (lack > 0) [a, b] = [a - lack / 2, b + lack / 2];
  const shift = a < lo ? lo - a : b > hi ? hi - b : 0;
  return [a + shift, b + shift];
}

/** Кнопки по видимой части макета */
function docked(box: Bbox, bounds: Bbox, coarse: boolean): HandleSpots {
  const { r, hit, out } = HANDLE_SIZE[coarse ? 'coarse' : 'fine'];
  const [x1, x2] = span(box.x - out, box.x + box.w + out, hit, bounds.x + r, bounds.x + bounds.w - r);
  const [y1, y2] = span(box.y - out, box.y + box.h + out, hit, bounds.y + r, bounds.y + bounds.h - r);
  const mid = { x: (x1 + x2) / 2, y: (y1 + y2) / 2 };
  const up = lift((x2 - x1) / 2, hit);
  const wide = x2 - x1 >= 2 * hit;
  const spots: Point[] = [
    ...(wide ? [{ x: mid.x, y: y1 }] : []),
    { x: mid.x, y: y1 - up }, { x: mid.x, y: y2 + up }, { x: x2 + hit, y: mid.y }, { x: x1 - hit, y: mid.y },
  ];
  const rotate = spots.find((p) => inside(p, bounds, r)) ?? spots[0];
  return {
    at: { rotate, copy: { x: x1, y: y1 }, trash: { x: x2, y: y1 }, flip: { x: x1, y: y2 }, resize: { x: x2, y: y2 } },
    stem: null,
  };
}

/** Где стоят кнопки; макета на экране не видно — `null`. `box` — рамка повернутого макета, `bounds` — видимая часть холста */
export function handleSpots(frame: PxFrame, box: Bbox, bounds: Bbox, coarse: boolean): HandleSpots | null {
  if (box.x >= bounds.x + bounds.w || box.x + box.w <= bounds.x || box.y >= bounds.y + bounds.h || box.y + box.h <= bounds.y) return null;
  const { r, hit, out } = HANDLE_SIZE[coarse ? 'coarse' : 'fine'];
  const a = (frame.rotation * Math.PI) / 180;
  const at = (lx: number, ly: number): Point => ({
    x: frame.cx + lx * Math.cos(a) - ly * Math.sin(a),
    y: frame.cy + lx * Math.sin(a) + ly * Math.cos(a),
  });
  const hw = Math.max(frame.w / 2 + out, hit / 2);
  const hh = Math.max(frame.h / 2 + out, hit / 2);
  const corners = { copy: at(-hw, -hh), trash: at(hw, -hh), flip: at(-hw, hh), resize: at(hw, hh) };
  if (Object.values(corners).every((p) => inside(p, bounds, r))) {
    // Сверху места нет — ножка снизу
    for (const side of [-1, 1]) {
      const rotate = at(0, side * (hh + lift(hw, hit)));
      if (inside(rotate, bounds, r)) return { at: { rotate, ...corners }, stem: [at(0, (side * frame.h) / 2), rotate] };
    }
  }
  return docked(box, bounds, coarse);
}

/** Меньше этой стороны, мм, макет кнопкой не сжать */
const MIN_SIDE_MM = 5;

/** Размер за правый нижний угол: левый верхний стоит на месте, пропорция прежняя, ширина — целые мм */
export function resizedBy(g: Geometry, dx: number, dy: number): Geometry {
  const { width_mm: w, height_mm: h } = g;
  const a = (g.rotation_deg * Math.PI) / 180;
  const [cos, sin] = [Math.cos(a), Math.sin(a)];
  const [lx, ly] = [dx * cos + dy * sin, dy * cos - dx * sin];
  const wanted = 1 + (lx * w + ly * h) / (w * w + h * h);
  const least = Math.min(1, MIN_SIDE_MM / Math.min(w, h));
  const nextW = Math.max(1, Math.round(w * Math.max(wanted, least)));
  const nextH = (h * nextW) / w;
  const [gx, gy] = [(nextW - w) / 2, (nextH - h) / 2];
  const cx = g.x_mm + w / 2 + gx * cos - gy * sin;
  const cy = g.y_mm + h / 2 + gx * sin + gy * cos;
  return { ...g, x_mm: cx - nextW / 2, y_mm: cy - nextH / 2, width_mm: nextW, height_mm: nextH };
}

/** Новый размер вокруг середины — у рукава на переде, как в прототипе: макет не съезжает с оси рукава */
export function recentred(from: Geometry, next: Geometry): Geometry {
  return {
    ...next,
    x_mm: from.x_mm + (from.width_mm - next.width_mm) / 2,
    y_mm: from.y_mm + (from.height_mm - next.height_mm) / 2,
  };
}

/** Ширина на `delta` мм больше или меньше — стрелками с клавиатуры */
export function widthBy(g: Geometry, delta: number): Geometry {
  const k = delta / g.width_mm;
  const a = (g.rotation_deg * Math.PI) / 180;
  const [lx, ly] = [delta, g.height_mm * k];
  return resizedBy(g, lx * Math.cos(a) - ly * Math.sin(a), lx * Math.sin(a) + ly * Math.cos(a));
}

const RIGHT_ANGLE_TOLERANCE = 5;
const SHIFT_STEP = 15;

/** Угол в пределах 0…360: у прямых углов — магнит, с Shift — шаг 15° */
export function snapAngle(deg: number, shift: boolean): number {
  const v = ((deg % 360) + 360) % 360;
  if (shift) return (Math.round(v / SHIFT_STEP) * SHIFT_STEP) % 360;
  const right = Math.round(v / 90) * 90;
  return (Math.abs(v - right) <= RIGHT_ANGLE_TOLERANCE ? right : Math.round(v)) % 360;
}

/** Поворот вслед за указателем: `from` и `to` — точки в мм */
export function rotatedBy(g: Geometry, from: Point, to: Point, shift: boolean): Geometry {
  const [cx, cy] = [g.x_mm + g.width_mm / 2, g.y_mm + g.height_mm / 2];
  const turn = Math.atan2(to.y - cy, to.x - cx) - Math.atan2(from.y - cy, from.x - cx);
  return { ...g, rotation_deg: snapAngle(g.rotation_deg + (turn * 180) / Math.PI, shift) };
}

/** Отражение по кругу, как в прототипе: по горизонтали → по вертикали → без отражения */
export function nextFlip({ flip_h, flip_v }: Pick<Geometry, 'flip_h' | 'flip_v'>): { flip_h: boolean; flip_v: boolean; name: string } {
  if (flip_v) return { flip_h: false, flip_v: false, name: 'Убрать отражение' };
  if (flip_h) return { flip_h: false, flip_v: true, name: 'Отразить по вертикали' };
  return { flip_h: true, flip_v: false, name: 'Отразить по горизонтали' };
}
