/**
 * Место подписей разметки: рядом с макетом, а не поверх него (замечание с производства, 23.12.2026).
 * Чистая геометрия рамок; единицы — любые, лишь бы одни: холст считает в экранных px, мокап ТЗ — в мм сцены.
 */
import type { Bbox } from './coords';

export type PushDir = 'left' | 'right' | 'up' | 'down';

export interface PlaceOpts {
  /** Что подпись не закрывает: макеты и уже стоящие подписи */
  obstacles: readonly Bbox[];
  /** Зазор до препятствия */
  gap: number;
  /** Видимая область: место за её краем берётся, только если другого нет */
  bounds?: Bbox;
}

const overlaps = (a: Bbox, b: Bbox) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

const inside = (a: Bbox, b: Bbox) => a.x >= b.x && a.y >= b.y && a.x + a.w <= b.x + b.w && a.y + a.h <= b.y + b.h;

function past(box: Bbox, o: Bbox, dir: PushDir, gap: number): Bbox {
  switch (dir) {
    case 'left': return { ...box, x: o.x - gap - box.w };
    case 'right': return { ...box, x: o.x + o.w + gap };
    case 'up': return { ...box, y: o.y - gap - box.h };
    case 'down': return { ...box, y: o.y + o.h + gap };
  }
}

/** Сдвиг в одну сторону, пока рамка не выйдет из всех препятствий; пересечений нет — рамка прежняя */
export function pushOut(box: Bbox, dir: PushDir, obstacles: readonly Bbox[], gap: number): Bbox {
  let cur = box;
  // Сдвиг только в одну сторону: каждое препятствие проходится не больше одного раза
  for (let i = 0; i < obstacles.length; i += 1) {
    const hit = obstacles.find((o) => overlaps(cur, o));
    if (!hit) break;
    cur = past(cur, hit, dir, gap);
  }
  return cur;
}

interface Candidate { start: Bbox; dir: PushDir }

/** Ближайшее свободное место из предложенных; видимые — впереди, при равенстве — первое по порядку */
function nearest(candidates: Candidate[], { obstacles, gap, bounds }: PlaceOpts): Bbox {
  const free = candidates.map(({ start, dir }) => {
    const box = pushOut(start, dir, obstacles, gap);
    return { box, shift: Math.abs(box.x - start.x) + Math.abs(box.y - start.y) };
  });
  const visible = bounds ? free.filter((c) => inside(c.box, bounds)) : free;
  const pool = visible.length ? visible : free;
  return pool.reduce((best, c) => (c.shift < best.shift ? c : best)).box;
}

/** Подпись на своём месте, а если оно занято — сдвинутая в ближайшую из сторон `dirs` */
export function placeLabel(box: Bbox, dirs: readonly PushDir[], opts: PlaceOpts): Bbox {
  return nearest(dirs.map((dir) => ({ start: box, dir })), opts);
}

/** Плашка размера сбоку от макета: справа, слева, под ним, над ним */
export function placeBeside(size: { w: number; h: number }, art: Bbox, opts: PlaceOpts): Bbox {
  const { gap } = opts;
  // Макет ниже плашки — по его середине, иначе у верхнего края
  const y = art.h < size.h ? art.y + (art.h - size.h) / 2 : art.y;
  const x = art.x + (art.w - size.w) / 2;
  return nearest([
    { start: { ...size, x: art.x + art.w + gap, y }, dir: 'right' },
    { start: { ...size, x: art.x - gap - size.w, y }, dir: 'left' },
    { start: { ...size, x, y: art.y + art.h + gap }, dir: 'down' },
    { start: { ...size, x, y: art.y - gap - size.h }, dir: 'up' },
  ], opts);
}
