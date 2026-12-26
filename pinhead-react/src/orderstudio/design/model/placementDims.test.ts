import { afterEach, beforeEach, describe, it, expect } from 'vitest';
import { CENTER_X, area, flat, frontView } from '../fixtures.testutil';
import { rememberTestSeams } from '../seams.testutil';
import { forgetSeams } from '../geometry/seams';
import { horizontalOffset, sideField, verticalField } from '../ui/panel/panelOps';
import type { FlatView, GarmentType, Placement, PrintArea } from '../types';
import { placementDims } from './placementDims';

type Geo = Pick<Placement, 'x_mm' | 'y_mm' | 'width_mm' | 'height_mm' | 'rotation_deg' | 'flip_h' | 'flip_v'>;

const FLAT = flat();
const VIEW = FLAT.views[0];
const geo = (g: Partial<Geo> = {}): Geo => ({ x_mm: 250, y_mm: 192, width_mm: 100, height_mm: 80, rotation_deg: 0, flip_h: false, flip_v: false, ...g });
const dims = (g: Partial<Geo> = {}, view: FlatView = VIEW, garment: GarmentType = 'tshirt', a: PrintArea = view.print_areas[0]) =>
  placementDims(view, a, geo(g), garment);
const texts = (g: Partial<Geo> = {}, view?: FlatView, garment?: GarmentType, a?: PrintArea) => {
  const { vertical, side } = dims(g, view, garment, a);
  return [vertical.text, side && side !== 'centered' ? side.text : side];
};

// Перед: горловина 92, ось 300, корпус 100…500, низ 692, зона 150…450 × 140…540, безопасный отступ 15
beforeEach(() => rememberTestSeams(FLAT));
afterEach(forgetSeams);

describe('placementDims — два отступа с опорой', () => {
  it('выше середины — от горловины, ниже — от низа; вбок — по центру или от ближнего шва', () => {
    expect(texts()).toEqual(['100 мм от горловины', 'centered']);
    expect(texts({ x_mm: 360, y_mm: 552 })).toEqual(['60 мм от низа', '40 мм от бокового шва']);
  });

  it('полочка на молнии: от молнии; заступ назван и опасен', () => {
    rememberTestSeams(FLAT, { zip: true });
    expect(texts({ x_mm: 330 })).toEqual(['100 мм от горловины', '30 мм от молнии']);
    const over = dims({ x_mm: 290 }).side;
    expect(over).toMatchObject({ text: '10 мм за молнией', tone: 'danger' });
  });

  it('линия идет от опоры до края макета, ее длина равна числу', () => {
    const { vertical, side } = dims({ x_mm: 360, y_mm: 552 });
    expect(vertical).toMatchObject({ from: 692, to: 632 });
    expect(side).toMatchObject({ from: 500, to: 460 });
  });

  it('швы не измерены — от центра до середины макета', () => {
    forgetSeams();
    expect(texts({ x_mm: 210 })).toEqual(['100 мм от горловины', '40 мм от центра']);
    expect(dims({ x_mm: 210 }).side).toMatchObject({ from: CENTER_X, to: 260 });
  });

  it('штаны — от пояса, шоппер и служебная зона — от верха зоны, рукав — от низа рукава', () => {
    expect(texts({}, VIEW, 'pants')[0]).toBe('100 мм от пояса');
    const bag = frontView({ anchors: { center_axis_x: CENTER_X } });
    expect(texts({}, bag, 'shopper')).toEqual(['52 мм от верха зоны', 'centered']);
    const label = area({ id: 'label', zone_id: null, safe_inset_mm: 5 });
    expect(texts({}, frontView({ print_areas: [label] }))[0]).toBe('52 мм от верха зоны');
    const sleeve = frontView({ kind: 'sleeve_left', anchors: { sleeve_bottom_y: 400, sleeve_center_x: 280 } });
    expect(texts({}, sleeve)).toEqual(['128 мм от низа рукава', '20 мм от центра']);
  });
});

describe('placementDims — те же числа, что в полях панели', () => {
  const number = (text: string) => Number(/^\d+/.exec(text)?.[0]);
  const CASES: [string, Partial<Geo>, GarmentType][] = [
    ['верх', { x_mm: 270 }, 'tshirt'],
    ['низ и сдвиг', { x_mm: 360.4, y_mm: 552.3 }, 'tshirt'],
    ['поворот', { x_mm: 180, y_mm: 260, rotation_deg: 30 }, 'tshirt'],
    ['левая грудь', { x_mm: 339, y_mm: 152, width_mm: 100 }, 'tshirt'],
    ['выше горловины', { x_mm: 210, y_mm: 60 }, 'tshirt'],
    ['штаны', { x_mm: 210, y_mm: 250 }, 'pants'],
  ];
  it.each(CASES)('%s', (_name, g, garment) => {
    const d = dims(g, VIEW, garment);
    const ctx = { flat: { ...FLAT, garment_type: garment }, category: garment === 'pants' ? 'pants' : 'tshirts' };
    const a = VIEW.print_areas[0];
    expect(number(d.vertical.text)).toBe(Math.abs(Math.round(verticalField(VIEW, a, geo(g), ctx).value)));
    const side = d.side as { text: string };
    const field = sideField(VIEW, a, geo(g), ctx)?.value ?? horizontalOffset(VIEW, a, geo(g));
    expect(number(side.text)).toBe(Math.abs(Math.round(field)));
  });
});

describe('placementDims — край зоны', () => {
  it('макет внутри безопасного отступа, в том числе вплотную, — ничего', () => {
    expect(dims().problems).toEqual([]);
    expect(dims({ x_mm: 165 }).problems).toEqual([]);
  });

  it('ближе безопасного отступа и за краем — только эта сторона', () => {
    expect(dims({ x_mm: 158 }).problems).toEqual([{ side: 'left', out: false, text: '8 мм до края зоны' }]);
    expect(dims({ x_mm: 362 }).problems).toEqual([{ side: 'right', out: true, text: '12 мм за зоной' }]);
  });

  it('отступ и так от верха зоны — предупреждает сам, число не повторяется', () => {
    const bag = frontView({ anchors: { center_axis_x: CENTER_X } });
    const d = dims({ y_mm: 145 }, bag, 'shopper');
    expect(d.vertical).toMatchObject({ text: '5 мм от верха зоны', tone: 'warn' });
    expect(d.problems).toEqual([{ side: 'top', out: false, text: null }]);
  });
});
