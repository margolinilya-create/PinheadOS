import { afterEach, beforeEach, describe, it, expect } from 'vitest';
import { ZONES_CATALOG_DEFAULT } from '../../../../data/constants';
import { newSalesPrint } from '../../../model/factory';
import { flat as makeFlat, CENTER_X, NECKLINE_Y } from '../../fixtures.testutil';
import { newPlacedPrint, placementOf } from '../../model/layout';
import { offsetText } from '../../../model/printOffset';
import { forgetSeams } from '../../geometry/seams';
import { rememberTestSeams } from '../../seams.testutil';
import { SLEEVE_BOTTOM_Y, SLEEVE_CENTER_X, sleevedFlat } from '../../fixtures5b.testutil';
import {
  duplicateLayer, horizontalOffset, moveLayer, patchPrint, placeGeometry, presetsFor, resized, rotated, sideField, verticalField,
  verticalLabel, verticalOffset, viewPlacements, whereOf, withHorizontalOffset, withPreset, withVerticalOffset,
} from './panelOps';

const FLAT = makeFlat();
const ORDER = '0b6c1f0e-1d2a-4c3b-8e4f-5a6b7c8d9e0f';
const ASSET = { type: 'png' as const, source_file: 'logo.png', intrinsic_w_mm: 120, intrinsic_h_mm: 80, size_estimated: false, has_preview: false };
const ctx = { flat: FLAT, zonesCatalog: ZONES_CATALOG_DEFAULT, category: 'tshirts' };
const placed = (view: 'front' | 'back' = 'front', area = view === 'front' ? 'chest' : 'back') => newPlacedPrint(
  ASSET, `orders/${ORDER}/logo/${view}.png`, area, { ...ctx, view, itemKind: 'sku', method: 'dtf' },
)!;
const plOf = (p: ReturnType<typeof placed>) => placementOf(p, FLAT)!;

describe('panelOps — геометрия инспектора', () => {
  it('Ш с замком: В по пропорции, центр на месте; мм и цена — в стандартных полях', () => {
    const p = placed();
    const pl = plOf(p);
    const g = resized(pl, { width: 60 }, true);
    expect(g.width_mm).toBe(60);
    expect(g.height_mm).toBeCloseTo(40);
    expect(g.x_mm + g.width_mm / 2).toBeCloseTo(pl.x_mm + pl.width_mm / 2);
    const next = placeGeometry([p], p.key, g, ctx)!;
    expect(next[0].width_mm).toBe(60);
    expect(next[0].height_mm).toBe(40);
  });

  it('Ш с замком: пропорция — файла, а не округлённых до мм сторон (e2e 18.10: 51 × 25 → 200 × 98)', () => {
    // Логотип 600 × 300 px при 300 dpi — 50,8 × 25,4 мм; в нанесении мм целые: 51 × 25
    const asset = { ...ASSET, intrinsic_w_mm: 50.8, intrinsic_h_mm: 25.4 };
    const pl = { ...plOf(placed()), width_mm: 51, height_mm: 25, asset };
    expect(resized(pl, { width: 200 }, true).height_mm).toBeCloseTo(100);
    expect(resized(pl, { height: 100 }, true).width_mm).toBeCloseTo(200);
  });

  it('Ш с замком после свободной правки — держит нынешнюю пропорцию, а не файла', () => {
    const pl = { ...plOf(placed()), width_mm: 120, height_mm: 40 };
    expect(resized(pl, { width: 60 }, true).height_mm).toBeCloseTo(20);
  });

  it('Ш без замка — В прежняя', () => {
    const g = resized(plOf(placed()), { width: 60 }, false);
    expect(g.height_mm).toBe(80);
  });

  it('отступ от горловины: прочитать и задать', () => {
    const p = placed();
    const { view, area } = whereOf(plOf(p), ctx)!;
    const g = withVerticalOffset(view, area, plOf(p), 50);
    expect(verticalOffset(view, area, g)).toBeCloseTo(50);
    expect(g.y_mm).toBeCloseTo(NECKLINE_Y + 50);
    const next = placeGeometry([p], p.key, g, ctx)!;
    expect(next[0].offset_mm).toBe(50);
    expect(next[0].offset_from).toBe('neck_seam');
  });

  it('смещение от центра: плюс — вправо', () => {
    const pl = plOf(placed());
    const { view, area } = whereOf(pl, ctx)!;
    const g = withHorizontalOffset(view, area, pl, 30);
    expect(g.x_mm + g.width_mm / 2).toBeCloseTo(CENTER_X + 30);
    expect(horizontalOffset(view, area, g)).toBeCloseTo(30);
  });

  it('пресеты по виду; центр спины от горловины спинки', () => {
    const front = whereOf(plOf(placed()), ctx)!;
    expect(presetsFor(front.view, front.area).map((x) => x.label)).toEqual(['Центр груди', 'Левая грудь', 'Центр зоны']);
    const backPl = plOf(placed('back'));
    const back = whereOf(backPl, ctx)!;
    expect(presetsFor(back.view, back.area).map((x) => x.label)).toEqual(['Центр спины', 'Центр зоны']);
    const label = back.view.print_areas.find((a) => a.id === 'label')!;
    expect(presetsFor(back.view, label).map((x) => x.key)).toEqual(['center-zone']);
    expect(withPreset(back.view, back.area, backPl, 'back-standard').y_mm).toBe(40 + 75);
  });

  it('подписи опоры: горловина, пояс у штанов, верх зоны у этикетки', () => {
    const { view, area } = whereOf(plOf(placed()), ctx)!;
    expect(verticalLabel(view, area, 'tshirts')).toBe('От горловины, мм');
    expect(verticalLabel(view, area, 'pants')).toBe('От пояса, мм');
    expect(verticalLabel(view, { ...area, zone_id: null }, 'tshirts')).toBe('От верха зоны, мм');
  });

  it('поворот шагом 90° в пределах 0…360', () => {
    const pl = plOf(placed());
    expect(rotated(pl, -90).rotation_deg).toBe(270);
    expect(rotated(rotated(pl, 90), 270).rotation_deg).toBe(0);
  });
});

describe('panelOps — слои', () => {
  it('выше/ниже меняют порядок среди нанесений вида; строка без холста на месте', () => {
    const a = placed();
    const row = newSalesPrint({ zone: 'Рукав' });
    const b = placed();
    const back = placed('back');
    const prints = [a, row, back, b];
    const up = moveLayer(prints, a.key, 1, ctx)!;
    expect(up.map((p) => p.key)).toEqual([b.key, row.key, back.key, a.key]);
    expect(moveLayer(prints, b.key, 1, ctx)).toBeNull();
    expect(moveLayer(prints, row.key, 1, ctx)).toBeNull();
    expect(viewPlacements(up, ctx, 'front').map((x) => x.print.key)).toEqual([b.key, a.key]);
  });

  it('дубль: новый ключ сразу после исходного, сдвиг на 10 мм', () => {
    const a = placed();
    const res = duplicateLayer([a], a.key, ctx)!;
    expect(res.prints).toHaveLength(2);
    expect(res.prints[1].key).toBe(res.key);
    expect(res.key).not.toBe(a.key);
    expect(plOf(res.prints[1]).x_mm).toBeCloseTo(plOf(a).x_mm + 10);
    expect(duplicateLayer([newSalesPrint()], 'x', ctx)).toBeNull();
  });

  it('поля строки: без изменений — null', () => {
    const a = placed();
    expect(patchPrint([a], a.key, { method: a.method })).toBeNull();
    expect(patchPrint([a], a.key, { method: 'dtg' })![0].method).toBe('dtg');
    expect(patchPrint([a], 'nope', { method: 'dtg' })).toBeNull();
  });
});

describe('panelOps — рукав (веха 5б): опора — низ рукава, ось — ось рукава', () => {
  const SLEEVED = sleevedFlat();
  const sctx = { ...ctx, flat: SLEEVED };
  const p = newPlacedPrint(ASSET, `orders/${ORDER}/logo/s.png`, 'sleeve-l', { ...sctx, view: 'sleeve_left', itemKind: 'sku', method: 'dtf' })!;
  const pl = placementOf(p, SLEEVED)!;
  const { view, area } = whereOf(pl, sctx)!;

  it('отступ — от низа рукава вверх до низа нанесения, как в нанесении (part_seam)', () => {
    expect(verticalLabel(view, area, 'tshirts')).toBe('От низа рукава, мм');
    expect(verticalOffset(view, area, pl)).toBeCloseTo(SLEEVE_BOTTOM_Y - (pl.y_mm + pl.height_mm));
    expect(verticalOffset(view, area, pl)).toBe(p.offset_mm);
    const g = withVerticalOffset(view, area, pl, 50);
    expect(SLEEVE_BOTTOM_Y - (g.y_mm + g.height_mm)).toBeCloseTo(50);
  });

  it('горизонталь — от оси рукава', () => {
    expect(horizontalOffset(view, area, pl)).toBeCloseTo(pl.x_mm + pl.width_mm / 2 - SLEEVE_CENTER_X);
    const g = withHorizontalOffset(view, area, pl, 10);
    expect(g.x_mm + g.width_mm / 2).toBeCloseTo(SLEEVE_CENTER_X + 10);
  });

  it('пресеты рукава — только центр зоны', () => {
    expect(presetsFor(view, area).map((x) => x.key)).toEqual(['center-zone']);
  });
});

describe('поля отступов инспектора — та же опора, что в тексте', () => {
  beforeEach(() => rememberTestSeams(FLAT));
  afterEach(forgetSeams);
  const at = (x: number, y: number) => ({ ...plOf(placed()), width_mm: 100, height_mm: 80, x_mm: x, y_mm: y, rotation_deg: 0 });
  const where = () => whereOf(plOf(placed()), ctx)!;

  it('выше середины — от горловины, ниже — от низа; число двигает макет к этой опоре', () => {
    const { view, area } = where();
    expect(verticalField(view, area, at(250, 192), ctx)).toMatchObject({ label: 'От горловины, мм', value: 100 });
    const low = verticalField(view, area, at(250, 552), ctx);
    expect(low).toMatchObject({ label: 'От низа изделия, мм', value: 60 });
    expect(low.place(50)).toMatchObject({ x_mm: 250, y_mm: 562 });
  });

  it('вбок: по центру поля нет, сдвинут — от своего шва, число двигает к нему', () => {
    const { view, area } = where();
    expect(sideField(view, area, at(250, 192), ctx)).toBeNull();
    const right = sideField(view, area, at(360, 552), ctx)!;
    expect(right).toMatchObject({ label: 'От бокового шва справа, мм', value: 40 });
    expect(right.place(10)).toMatchObject({ x_mm: 390, y_mm: 552 });
    const left = sideField(view, area, at(130, 552), ctx)!;
    expect(left).toMatchObject({ label: 'От бокового шва слева, мм', value: 30 });
    expect(left.place(10)).toMatchObject({ x_mm: 110 });
  });

  it('полочка на молнии — от молнии', () => {
    rememberTestSeams(FLAT, { zip: true });
    const { view, area } = where();
    const f = sideField(view, area, at(160, 192), ctx)!;
    expect(f).toMatchObject({ label: 'От молнии, мм', value: 40 });
    expect(f.place(20)).toMatchObject({ x_mm: 180 });
  });

  it('швы не измерены — прежнее поле от горловины, бокового нет', () => {
    forgetSeams();
    const { view, area } = where();
    expect(verticalField(view, area, at(250, 552), ctx)).toMatchObject({ label: 'От горловины, мм', value: 460 });
    expect(sideField(view, area, at(360, 552), ctx)).toBeNull();
  });

  it('дубль и правка геометрии пересчитывают отступы, чужих не несут', () => {
    const src = placed();
    const [low] = placeGeometry([src], src.key, at(360, 552), ctx)!;
    expect(offsetText(low)).toBe('60 мм от низа изделия, 40 мм от бокового шва справа');
    const dup = duplicateLayer([low], low.key, ctx)!;
    expect(offsetText(dup.prints[1])).toBe('50 мм от низа изделия, 30 мм от бокового шва справа');
    const [resizedPrint] = placeGeometry([low], low.key, { ...at(360, 552), width_mm: 60 }, ctx)!;
    expect(offsetText(resizedPrint)).toBe('60 мм от низа изделия, 80 мм от бокового шва справа');
  });
});
