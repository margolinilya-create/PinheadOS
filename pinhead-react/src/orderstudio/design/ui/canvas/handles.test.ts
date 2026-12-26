import { describe, it, expect } from 'vitest';
import type { Bbox } from '../../geometry/coords';
import { rotatedAabb } from '../../geometry/coords';
import type { Geometry } from './canvasMath';
import { HANDLE_SIZE, handleSpots, nextFlip, resizedBy, rotatedBy, snapAngle, widthBy, recentred } from './handles';

const BOUNDS: Bbox = { x: 0, y: 56, w: 800, h: 500 };

function spots(box: Bbox, { rotation = 0, coarse = false, bounds = BOUNDS } = {}) {
  const frame = { cx: box.x + box.w / 2, cy: box.y + box.h / 2, w: box.w, h: box.h, rotation };
  return handleSpots(frame, rotatedAabb(box, rotation), bounds, coarse);
}

const near = (p: { x: number; y: number }, x: number, y: number) => {
  expect(p.x).toBeCloseTo(x, 6);
  expect(p.y).toBeCloseTo(y, 6);
};

describe('handleSpots — где стоят кнопки', () => {
  it('у углов макета с выносом, поворот — над серединой верхней стороны', () => {
    const { at, stem } = spots({ x: 300, y: 200, w: 100, h: 60 })!;
    near(at.copy, 289, 189);
    near(at.trash, 411, 189);
    near(at.flip, 289, 271);
    near(at.resize, 411, 271);
    near(at.rotate, 350, 173);
    expect(stem).not.toBeNull();
  });

  it('макет повернут на 90° — кнопки у тех же углов рисунка', () => {
    const { at } = spots({ x: 300, y: 200, w: 100, h: 60 }, { rotation: 90 })!;
    near(at.copy, 391, 169);
    near(at.rotate, 407, 230);
  });

  it.each([
    ['крошечный', { x: 400, y: 300, w: 4, h: 3 }, 0],
    ['узкий', { x: 400, y: 200, w: 6, h: 200 }, 0],
    ['повернутый', { x: 300, y: 250, w: 90, h: 20 }, 37],
    ['под верхней полосой', { x: 300, y: 60, w: 90, h: 40 }, 0],
    ['в левом верхнем углу', { x: -20, y: 40, w: 60, h: 40 }, 0],
    ['в правом нижнем углу', { x: 770, y: 530, w: 60, h: 60 }, 0],
    ['больше экрана', { x: -300, y: -200, w: 1600, h: 1400 }, 15],
    ['тонкая полоса у края', { x: 300, y: 555, w: 200, h: 90 }, 0],
  ])('все на экране, области нажатия не накладываются: %s', (_name, box, rotation) => {
    for (const coarse of [false, true]) {
      const { r, hit } = HANDLE_SIZE[coarse ? 'coarse' : 'fine'];
      const list = Object.values(spots(box, { rotation, coarse })!.at);
      list.forEach((p, i) => {
        expect(p.x).toBeGreaterThanOrEqual(BOUNDS.x + r - 1e-6);
        expect(p.x).toBeLessThanOrEqual(BOUNDS.x + BOUNDS.w - r + 1e-6);
        expect(p.y).toBeGreaterThanOrEqual(BOUNDS.y + r - 1e-6);
        expect(p.y).toBeLessThanOrEqual(BOUNDS.y + BOUNDS.h - r + 1e-6);
        for (const q of list.slice(i + 1)) expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeGreaterThanOrEqual(hit - 1e-6);
      });
    }
  });

  it('сверху нет места только повороту — он снизу, остальные у своих углов', () => {
    const { at } = spots({ x: 300, y: 80, w: 100, h: 60 })!;
    near(at.copy, 289, 69);
    near(at.rotate, 350, 167);
  });

  it('макета на экране не видно — кнопок нет', () => {
    expect(spots({ x: 900, y: 200, w: 50, h: 50 })).toBeNull();
    expect(spots({ x: 300, y: 0, w: 50, h: 50 })).toBeNull();
  });
});

const G: Geometry = { x_mm: 100, y_mm: 200, width_mm: 80, height_mm: 40, rotation_deg: 0, flip_h: false, flip_v: false };

describe('размер', () => {
  it('левый верхний угол на месте, пропорция прежняя, ширина — целые мм', () => {
    expect(resizedBy(G, 20, 10)).toMatchObject({ x_mm: 100, y_mm: 200, width_mm: 100, height_mm: 50 });
    expect(resizedBy(G, 3.3, 0).width_mm % 1).toBe(0);
  });

  it('у повернутого угол рисунка тоже стоит на месте', () => {
    const g = { ...G, rotation_deg: 90 };
    const corner = ({ x_mm, y_mm, width_mm, height_mm }: Geometry) => [x_mm + width_mm / 2 + height_mm / 2, y_mm + height_mm / 2 - width_mm / 2];
    const next = resizedBy(g, -10, 20);
    expect(next.width_mm).toBe(100);
    const [a, b] = [corner(g), corner(next)];
    expect(b[0]).toBeCloseTo(a[0], 6);
    expect(b[1]).toBeCloseTo(a[1], 6);
  });

  it('за противоположный угол не выворачивается: меньшая сторона от 5 мм; уже мелкий макет не растет сам', () => {
    expect(resizedBy(G, -500, -500)).toMatchObject({ width_mm: 10, height_mm: 5 });
    const tiny = { ...G, width_mm: 4, height_mm: 3 };
    expect(resizedBy(tiny, -50, -50)).toMatchObject({ width_mm: 4, height_mm: 3 });
  });

  it('стрелками — ширина на шаг', () => {
    expect(widthBy(G, 10).width_mm).toBe(90);
    expect(widthBy({ ...G, rotation_deg: 33 }, -10).width_mm).toBe(70);
  });
});

describe('поворот и отражение', () => {
  it('у прямых углов — магнит, с Shift — шаг 15°', () => {
    expect([snapAngle(4, false), snapAngle(-3, false), snapAngle(94, false), snapAngle(357, false), snapAngle(12.4, false)]).toEqual([0, 0, 90, 0, 12]);
    expect([snapAngle(40, true), snapAngle(-8, true), snapAngle(359, true)]).toEqual([45, 345, 0]);
  });

  it('идет за указателем вокруг середины макета', () => {
    const above = { x: 140, y: 150 };
    expect(rotatedBy(G, above, { x: 210, y: 220 }, false).rotation_deg).toBe(90);
    expect(rotatedBy({ ...G, rotation_deg: 350 }, above, { x: 160, y: 154 }, false)).toMatchObject({ rotation_deg: 7, x_mm: 100, y_mm: 200 });
  });

  it('отражение по кругу: по горизонтали → по вертикали → без отражения', () => {
    const first = nextFlip(G);
    expect(first).toMatchObject({ flip_h: true, flip_v: false });
    expect(nextFlip(first)).toMatchObject({ flip_h: false, flip_v: true });
    expect(nextFlip({ flip_h: false, flip_v: true })).toMatchObject({ flip_h: false, flip_v: false, name: 'Убрать отражение' });
  });
});

describe('размер вокруг середины', () => {
  it('середина рамки стоит на месте', () => {
    const g = { x_mm: 10, y_mm: 20, width_mm: 70, height_mm: 35, rotation_deg: 0, flip_h: false, flip_v: false };
    expect(recentred(g, { ...g, x_mm: 99, width_mm: 90, height_mm: 45 })).toMatchObject({ x_mm: 0, y_mm: 15, width_mm: 90, height_mm: 45 });
  });
});
