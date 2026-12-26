import { afterEach, beforeEach, describe, it, expect } from 'vitest';
import { flat } from '../../fixtures.testutil';
import { rememberTestSeams } from '../../seams.testutil';
import { forgetSeams } from '../../geometry/seams';
import type { Bbox } from '../../geometry/coords';
import { placementDims } from '../../model/placementDims';
import { layoutDimensions, type LayoutOpts } from './dimensionLayout';
import { HANDLE_SIZE, handleSpots } from './handles';

const FLAT = flat();
const [VIEW] = FLAT.views;
const hit = (a: Bbox, b: Bbox) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

function layout(art: Bbox, { zoom = 1, pan = { x: 0, y: 0 }, others = [], coarse = false }: {
  zoom?: number; pan?: { x: number; y: number }; others?: Bbox[]; coarse?: boolean;
} = {}) {
  const at = (mm: number) => mm * zoom;
  const px = (b: Bbox) => ({ x: at(b.x), y: at(b.y), w: at(b.w), h: at(b.h) });
  const bounds = { x: -pan.x, y: -pan.y, w: 900, h: 760 };
  const box = px(art);
  const spots = handleSpots({ cx: box.x + box.w / 2, cy: box.y + box.h / 2, w: box.w, h: box.h, rotation: 0 }, box, bounds, coarse)!;
  const { r } = HANDLE_SIZE[coarse ? 'coarse' : 'fine'];
  const handles = Object.values(spots.at).map((p) => ({ x: p.x - r, y: p.y - r, w: 2 * r, h: 2 * r }));
  const opts: LayoutOpts = { x: at, y: at, others, handles, bounds };
  const pl = { x_mm: art.x, y_mm: art.y, width_mm: art.w, height_mm: art.h, rotation_deg: 0 };
  const marks = layoutDimensions(placementDims(VIEW, VIEW.print_areas[0], pl, 'tshirt'), opts);
  return { marks, handles, arts: [art, ...others].map(px), boxes: [...marks.labels.map((l) => l.box), marks.plate.box] };
}

beforeEach(() => rememberTestSeams(FLAT));
afterEach(forgetSeams);

describe('layoutDimensions', () => {
  it('все в порядке — два отступа и размер, стороны зоны не отмечены', () => {
    const { marks } = layout({ x: 270, y: 220, w: 80, h: 60 });
    expect(marks.labels.map((l) => l.text)).toEqual(['128 мм от горловины', '150 мм от бокового шва']);
    expect(marks.plate.text).toBe('80×60 мм');
    expect(marks.edges).toEqual([]);
  });

  it('по центру — подпись без размерной линии', () => {
    const { marks } = layout({ x: 260, y: 220, w: 80, h: 60 });
    expect(marks.labels.map((l) => l.text)).toEqual(['128 мм от горловины', 'по центру']);
    expect(marks.measures).toHaveLength(1);
  });

  it('макет вышел за зону — отмечена одна сторона', () => {
    const { marks } = layout({ x: 130, y: 220, w: 80, h: 60 });
    expect(marks.edges).toEqual([{ points: [150, 140, 150, 540], tone: 'danger' }]);
    expect(marks.labels.map((l) => l.text)).toContain('20 мм за зоной');
  });

  it.each([
    ['по центру', { x: 250, y: 200, w: 100, h: 80 }, {}],
    ['крошечный', { x: 400, y: 300, w: 10, h: 6 }, {}],
    ['крошечный, палец', { x: 400, y: 300, w: 10, h: 6 }, { coarse: true }],
    ['сдвинут влево', { x: 170, y: 220, w: 100, h: 80 }, {}],
    ['у низа', { x: 330, y: 440, w: 90, h: 80 }, {}],
    ['мелкий, большое приближение', { x: 330, y: 250, w: 43, h: 32 }, { zoom: 5, pan: { x: -1300, y: -1000 } }],
    ['рядом сосед', { x: 200, y: 220, w: 80, h: 60 }, { others: [{ x: 300, y: 220, w: 90, h: 60 }] }],
    ['за углом зоны, палец', { x: 130, y: 120, w: 80, h: 60 }, { coarse: true }],
  ])('подписи не лежат ни на макетах, ни друг на друге, ни на линиях, ни на кнопках: %s', (_name, art, opts) => {
    const { marks, handles, arts, boxes } = layout(art, opts);
    const lines = marks.measures.map(({ points: [x1, y1, x2, y2] }) => ({ x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1) || 1, h: Math.abs(y2 - y1) || 1 }));
    boxes.forEach((box, i) => {
      expect([...arts, ...handles, ...lines, ...boxes.filter((_, j) => j !== i)].filter((o) => hit(box, o))).toEqual([]);
    });
  });

  it('размерные линии идут мимо кнопок у макета', () => {
    for (const coarse of [false, true]) {
      const { marks, handles } = layout({ x: 270, y: 220, w: 80, h: 60 }, { coarse });
      for (const { points: [x1, y1, x2, y2] } of marks.measures) {
        const line = { x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1) || 1, h: Math.abs(y2 - y1) || 1 };
        expect(handles.filter((h) => hit(line, h))).toEqual([]);
      }
    }
  });

  it('опора за краем экрана — подпись у видимой части линии', () => {
    const { marks } = layout({ x: 330, y: 250, w: 43, h: 32 }, { zoom: 5, pan: { x: -1300, y: -1000 } });
    const { box } = marks.labels[0];
    expect(box.y).toBeGreaterThanOrEqual(1000);
    expect(box.y + box.h).toBeLessThanOrEqual(1250);
  });
});
