/**
 * Швы изделия по контуру силуэта: низ, боковые швы, молния. В справочнике флэтов
 * их нет, поэтому они снимаются с рисунка (`measureSeams`, DOM); здесь — чистый
 * разбор контуров и кэш по пути флэта (файл по пути неизменяем). Все величины — мм флэта.
 */
import type { FlatView } from '../types';
import type { Bbox } from './coords';

export interface ViewSeams {
  /** Низ изделия по центральной линии */
  hemY: number;
  /** Точки контура корпуса; пусто — боковые швы не измерены */
  sides: [number, number][];
  /** Полочки на молнии: по оси вида идёт длинная узкая планка */
  zip: boolean;
  /** Планка по оси вида: молния во всю длину, короткая молния, застёжка поло; нет — `null` */
  placket: Bbox | null;
}

/** Залитая деталь рисунка; точки контура снимаются только у корпуса — это дорого */
export interface OutlineShape {
  box: Bbox;
  points: () => [number, number][];
}

export interface SeamRef {
  axisX: number;
  neckY: number;
  /** Габарит рисунка */
  w: number;
  h: number;
}

const BAND_MM = 3;
/** Корпус — детали от 40 % высоты рисунка; у́же 10 % ширины — планка молнии, а не корпус */
const BODY_H = 0.4;
const BODY_W = 0.1;
/** Планка застёжки: от пятой части высоты рисунка (короткая молния) и не у́же 5 мм (шов — не планка) */
const PLACKET_H = 0.2;
const PLACKET_MIN_MM = 5;
const NEAR_AXIS = 0.03;
/** Ось дальше от середины корпуса — рисунок и якорь справочника разошлись */
const MAX_AXIS_SHIFT = 0.02;
/** Низ ближе к горловине, чем четверть рисунка, — найдена не та деталь */
const MIN_LENGTH = 0.25;

export function seamsFrom(shapes: OutlineShape[], ref: SeamRef): ViewSeams | null {
  const { axisX, neckY, w, h } = ref;
  const right = (b: Bbox) => b.x + b.w;
  const crossing = shapes.filter(({ box: b }) => b.x <= axisX && right(b) >= axisX);
  const hemY = Math.max(...crossing.map(({ box: b }) => b.y + b.h));
  if (!(hemY - neckY > h * MIN_LENGTH)) return null;

  const tall = shapes.filter(({ box: b }) => b.h > h * BODY_H);
  const zip = tall.some(({ box: b }) => b.w < w * BODY_W && b.x <= axisX && right(b) >= axisX);
  const strips = crossing.map(({ box }) => box).filter((b) => b.h > h * PLACKET_H && b.w < w * BODY_W && b.w >= PLACKET_MIN_MM);
  const placket = strips.reduce<Bbox | null>((best, b) => (best && best.w * best.h >= b.w * b.h ? best : b), null);
  const nearAxis = (b: Bbox) => (b.x < axisX && right(b) > axisX)
    || Math.min(Math.abs(b.x - axisX), Math.abs(right(b) - axisX)) < w * NEAR_AXIS;
  const body = tall.filter(({ box: b }) => b.w >= w * BODY_W && nearAxis(b));
  const left = Math.min(...body.map(({ box: b }) => b.x));
  const end = Math.max(...body.map(({ box: b }) => right(b)));
  const centered = body.length > 0 && Math.abs((left + end) / 2 - axisX) <= (end - left) * MAX_AXIS_SHIFT;
  return { hemY, zip, placket, sides: centered ? body.flatMap((s) => s.points()) : [] };
}

/** От оси до бокового шва на высоте `y`; корпуса на этой высоте нет — `null` */
export function seamRoom(seams: ViewSeams, axisX: number, y: number): { left: number; right: number } | null {
  const xs = seams.sides.filter(([, py]) => Math.abs(py - y) <= BAND_MM).map(([x]) => x);
  if (!xs.length) return null;
  const room = { left: axisX - Math.min(...xs), right: Math.max(...xs) - axisX };
  return room.left > 0 && room.right > 0 ? room : null;
}

const cache = new Map<string, ViewSeams>();

/** Измеренные швы вида; ещё не измерены или не вышло — `null` */
export function seamsOf(view: Pick<FlatView, 'svg_path'>): ViewSeams | null {
  return cache.get(view.svg_path) ?? null;
}

export function rememberSeams(svgPath: string, seams: ViewSeams): void {
  cache.set(svgPath, seams);
}

export function forgetSeams(): void {
  cache.clear();
}
