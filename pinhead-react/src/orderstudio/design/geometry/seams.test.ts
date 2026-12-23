import { afterEach, describe, it, expect } from 'vitest';
import { forgetSeams, rememberSeams, seamRoom, seamsFrom, seamsOf, type OutlineShape } from './seams';

/** Залитая деталь прямоугольником: рамка и точки контура по бокам */
const part = (x0: number, y0: number, x1: number, y1: number): OutlineShape => ({
  box: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 },
  points: () => Array.from({ length: Math.floor((y1 - y0) / 2) + 1 }, (_, i) => y0 + i * 2)
    .flatMap((y): [number, number][] => [[x0, y], [x1, y]]),
});
const ref = { axisX: 300, neckY: 92, w: 600, h: 720 };

describe('seamsFrom — швы по контуру силуэта', () => {
  it('низ — по нижней детали на центральной линии, бока — по корпусу, рукава не в счёт', () => {
    const s = seamsFrom([part(20, 100, 110, 400), part(100, 10, 500, 650), part(110, 640, 490, 700)], ref)!;
    expect(s.hemY).toBe(700);
    expect(s.zip).toBe(false);
    expect(seamRoom(s, 300, 300)).toEqual({ left: 200, right: 200 });
  });

  it('полочки на молнии: корпус из двух половин, узкая планка у оси — молния, но не бок', () => {
    const s = seamsFrom([part(100, 10, 300, 650), part(300, 10, 500, 650), part(292, 60, 308, 700)], ref)!;
    expect(s.zip).toBe(true);
    expect(s.hemY).toBe(700);
    expect(seamRoom(s, 300, 680)).toBeNull();
    expect(seamRoom(s, 300, 400)).toEqual({ left: 200, right: 200 });
  });

  it('ось флэта не по середине корпуса — боков нет: «по центру» было бы неправдой', () => {
    const s = seamsFrom([part(0, 10, 420, 700)], ref)!;
    expect(s.hemY).toBe(700);
    expect(s.sides).toEqual([]);
  });

  it('на центральной линии ничего нет или низ у самой горловины — не измерено', () => {
    expect(seamsFrom([part(20, 100, 110, 400)], ref)).toBeNull();
    expect(seamsFrom([part(200, 10, 400, 120)], ref)).toBeNull();
    expect(seamsFrom([], ref)).toBeNull();
  });
});

describe('кэш швов — по пути флэта', () => {
  afterEach(forgetSeams);
  it('измеренное читается по svg_path, чужой путь — null', () => {
    const s = seamsFrom([part(100, 10, 500, 700)], ref)!;
    rememberSeams('flats/a/v1/front.svg', s);
    expect(seamsOf({ svg_path: 'flats/a/v1/front.svg' })).toBe(s);
    expect(seamsOf({ svg_path: 'flats/a/v2/front.svg' })).toBeNull();
  });
});
