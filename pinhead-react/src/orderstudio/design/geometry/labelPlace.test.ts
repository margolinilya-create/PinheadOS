import { describe, it, expect } from 'vitest';
import type { Bbox } from './coords';
import { placeBeside, placeLabel, pushOut } from './labelPlace';

const art: Bbox = { x: 100, y: 100, w: 40, h: 30 };
const size = { w: 60, h: 18 };
const bounds: Bbox = { x: 0, y: 0, w: 400, h: 400 };
const hit = (a: Bbox, b: Bbox) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe('placeBeside — плашка размера', () => {
  it('справа от макета, у верхнего края', () => {
    expect(placeBeside(size, art, { obstacles: [art], gap: 8, bounds })).toEqual({ ...size, x: 148, y: 100 });
  });

  it('макет ниже плашки — по его середине', () => {
    const low = { ...art, h: 10 };
    expect(placeBeside(size, low, { obstacles: [low], gap: 8, bounds }).y).toBe(96);
  });

  it('справа не видно — слева; по бокам не видно — под макетом', () => {
    const right = { ...art, x: 340 };
    expect(placeBeside(size, right, { obstacles: [right], gap: 8, bounds }).x).toBe(272);
    const wide = { ...art, x: 10, w: 380 };
    expect(placeBeside(size, wide, { obstacles: [wide], gap: 8, bounds }).y).toBe(138);
  });

  it('справа сосед — другая сторона; своего и чужого макета не касается', () => {
    const next = { ...art, x: 150 };
    const box = placeBeside(size, art, { obstacles: [art, next], gap: 8, bounds });
    expect(box.x).toBe(32);
    expect([art, next].some((o) => hit(box, o))).toBe(false);
  });

  it('макет больше видимой области — плашка за краем, но не поверх макета', () => {
    const huge = { x: -100, y: -100, w: 900, h: 900 };
    expect(hit(placeBeside(size, huge, { obstacles: [huge], gap: 8, bounds }), huge)).toBe(false);
  });
});

describe('placeLabel и pushOut', () => {
  it('место свободно — подпись не двигается', () => {
    const box = { x: 0, y: 0, w: 20, h: 10 };
    expect(placeLabel(box, ['up'], { obstacles: [art], gap: 4 })).toEqual(box);
  });

  it('занято — ближайшая из разрешенных сторон', () => {
    const box = { x: 105, y: 102, w: 20, h: 10 };
    expect(placeLabel(box, ['left', 'up'], { obstacles: [art], gap: 4 })).toEqual({ ...box, y: 86 });
  });

  it('сдвиг проходит цепочку препятствий', () => {
    const chain = [art, { x: 80, y: 70, w: 60, h: 28 }];
    expect(pushOut({ x: 105, y: 102, w: 20, h: 10 }, 'up', chain, 4).y).toBe(56);
  });
});
