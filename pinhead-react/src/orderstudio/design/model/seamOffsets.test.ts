import { afterEach, beforeEach, describe, it, expect } from 'vitest';
import { ZONES_CATALOG_DEFAULT } from '../../../data/constants';
import type { ZoneDefinition } from '../../../types/catalog';
import { newSalesPrint } from '../../model/factory';
import { offsetText } from '../../model/printOffset';
import type { SalesPrint } from '../../model/types';
import { flat, frontView } from '../fixtures.testutil';
import { rememberTestSeams } from '../seams.testutil';
import { forgetSeams } from '../geometry/seams';
import { rotatedAabb } from '../geometry/coords';
import type { GarmentFlat, Placement } from '../types';
import { applyPlacement, placementOf } from './layout';
import { parseLayout, printOffsets } from './layoutMark';
import { seamOffsets } from './offset';

const ZONES = ZONES_CATALOG_DEFAULT as unknown as ZoneDefinition[];
const FLAT = flat();
const ASSET = { type: 'png' as const, source_file: 'l.png', intrinsic_w_mm: 100, intrinsic_h_mm: 80, size_estimated: false, has_preview: false };
const base = newSalesPrint({ method: 'dtf' });
const place = (g: Partial<Placement>, f: GarmentFlat = FLAT, category = 'tshirts'): SalesPrint => applyPlacement(base, {
  print_key: base.key, view: 'front', area_id: 'chest', x_mm: 250, y_mm: 192, width_mm: 100, height_mm: 80,
  rotation_deg: 0, flip_h: false, flip_v: false, method: 'dtf', asset: ASSET, artwork_path: 'a.png', stale: false, ...g,
}, { flat: f, zonesCatalog: ZONES, category });

// Перед: горловина 92, ось 300, корпус 100…500, низ 692 — середина изделия на 392
beforeEach(() => rememberTestSeams(FLAT));
afterEach(forgetSeams);

describe('отступы от швов — текст по раскладке', () => {
  it('выше середины и по центру — от шва горловины, по центру', () => {
    expect(offsetText(place({}))).toBe('100 мм от шва горловины, по центру');
  });

  it('ниже середины и вправо — от низа и бокового шва до края макета', () => {
    // низ макета 632 → 60 до низа 692; правый край 460 → 40 до шва 500
    expect(offsetText(place({ x_mm: 360, y_mm: 552 }))).toBe('60 мм от низа изделия, 40 мм от бокового шва справа');
    expect(offsetText(place({ x_mm: 130, y_mm: 552 }))).toBe('60 мм от низа изделия, 30 мм от бокового шва слева');
  });

  it('колонки базы — прежний отсчёт от горловины', () => {
    expect(place({ x_mm: 360, y_mm: 552 })).toMatchObject({ offset_mm: 460, offset_from: 'neck_seam', offset_dir: 'down' });
  });

  it('поворот на 90° — по рамке повёрнутого макета', () => {
    // 100 × 80 с центром (410, 592) → 80 × 100: низ 642, правый край 450
    expect(offsetText(place({ x_mm: 360, y_mm: 552, rotation_deg: 90 }))).toBe('50 мм от низа изделия, 50 мм от бокового шва справа');
  });

  it('заступ за шов, низ и горловину назван словами', () => {
    expect(offsetText(place({ x_mm: 410, y_mm: 622 }))).toBe('заходит за низ изделия на 10 мм, заходит за боковой шов справа на 10 мм');
    expect(offsetText(place({ y_mm: 80 }))).toBe('12 мм выше шва горловины, по центру');
  });

  it('полочка на молнии — от молнии до ближнего края; заступ за молнию', () => {
    rememberTestSeams(FLAT, { zip: true });
    expect(offsetText(place({ x_mm: 330 }))).toBe('100 мм от шва горловины, 30 мм от молнии');
    expect(offsetText(place({ x_mm: 160 }))).toBe('100 мм от шва горловины, 40 мм от молнии');
    expect(offsetText(place({ x_mm: 290 }))).toBe('100 мм от шва горловины, заходит за молнию на 10 мм');
  });

  it('стандарт «Левая грудь» — от центра', () => {
    // верх 60 от горловины и центр 89 от оси; ближний край 300 + 89 − 40 = 349. Зона начинается со 140: 152 внутри
    expect(offsetText(place({ x_mm: 349, y_mm: 152, width_mm: 80, height_mm: 60 }))).toBe('60 мм от шва горловины, 49 мм от центра');
  });

  it('швы не измерены — прежний текст и ни одного нового ключа', () => {
    forgetSeams();
    const p = place({ x_mm: 360, y_mm: 552 });
    expect(offsetText(p)).toBe('460 мм от шва горловины');
    expect(p.layout).not.toHaveProperty('offsets');
  });

  it('бока не измерены — только вертикаль', () => {
    rememberTestSeams(FLAT, { sides: [] });
    expect(offsetText(place({ x_mm: 360, y_mm: 552 }))).toBe('60 мм от низа изделия');
  });

  it('штаны, шопер, служебная зона — прежний отсчёт', () => {
    const pants = flat({ garment_type: 'pants' });
    expect(offsetText(place({ y_mm: 552 }, pants, 'pants'))).toBe('460 мм от верхнего края');
    const shopper = flat({ garment_type: 'shopper', views: [frontView({ anchors: { center_axis_x: 300 } })] });
    expect(offsetText(place({ y_mm: 552 }, shopper, 'accessories'))).toBe('412 мм от верхнего края');
    const back = FLAT.views[1];
    expect(seamOffsets(back, back.print_areas[1], rotatedAabb({ x: 280, y: 55, w: 40, h: 20 }, 0), 'tshirt')).toBeNull();
  });
});

describe('устаревшие отступы не печатаются', () => {
  it('ширина или колонка отступа поменялись мимо холста — прежний текст', () => {
    const p = place({ x_mm: 360, y_mm: 552 });
    expect(printOffsets(p)).not.toBeNull();
    expect(offsetText({ ...p, width_mm: 90 })).toBe('460 мм от шва горловины');
    expect(offsetText({ ...p, height_mm: 70 })).toBe('460 мм от шва горловины');
    expect(offsetText({ ...p, offset_mm: 100 })).toBe('100 мм от шва горловины');
    expect(offsetText({ ...p, layout: null })).toBe('460 мм от шва горловины');
  });

  it('размещение несёт действующие отступы; правка на холсте пересчитывает их', () => {
    const p = place({ x_mm: 360, y_mm: 552 });
    const pl = placementOf(p, FLAT)!;
    expect(pl.offsets?.v).toEqual({ from: 'hem', mm: 60 });
    const moved = applyPlacement(p, { ...pl, x_mm: 250, y_mm: 192 }, { flat: FLAT, zonesCatalog: ZONES, category: 'tshirts' });
    expect(offsetText(moved)).toBe('100 мм от шва горловины, по центру');
  });
});

describe('parseLayout — ключ offsets', () => {
  const good = () => place({ x_mm: 360, y_mm: 552 }).layout as Record<string, unknown>;
  it('по форме — остаётся; лишнее внутри — прочь', () => {
    const l = good();
    const o = l.offsets as Record<string, unknown>;
    expect(parseLayout({ ...l, offsets: { ...o, href: 'x' } })?.offsets).toEqual({
      at: [100, 80, 460], v: { from: 'hem', mm: 60 }, h: { from: 'side', mm: 40, side: 1 },
    });
  });

  it.each([
    ['строка', 'x'], ['массив', []], ['опора не из перечня', { at: [1, 1, 1], v: { from: 'sleeve', mm: 1 }, h: null }],
    ['дробные мм', { at: [1, 1, 1], v: { from: 'hem', mm: 1.5 }, h: null }],
    ['мм за границей', { at: [1, 1, 1], v: { from: 'hem', mm: 90000 }, h: null }],
    ['бок без стороны', { at: [1, 1, 1], v: { from: 'hem', mm: 1 }, h: { from: 'side', mm: 1, side: 0 } }],
    ['сторона не из перечня', { at: [1, 1, 1], v: { from: 'hem', mm: 1 }, h: { from: 'side', mm: 1, side: 2 } }],
    ['нет размеров', { v: { from: 'hem', mm: 1 }, h: null }],
  ])('%s — отступы отброшены, размещение цело', (_n, offsets) => {
    const parsed = parseLayout({ ...good(), offsets });
    expect(parsed).not.toBeNull();
    expect(parsed).not.toHaveProperty('offsets');
  });
});
