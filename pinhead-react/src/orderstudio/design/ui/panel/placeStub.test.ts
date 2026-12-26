import { describe, it, expect } from 'vitest';
import { ZONES_CATALOG_DEFAULT } from '../../../../data/constants';
import type { ZoneDefinition } from '../../../../types/catalog';
import { newSalesPrint } from '../../../model/factory';
import { flat } from '../../fixtures.testutil';
import type { AssetMeta } from '../../types';
import { placementOf, type NewPlacedCtx } from '../../model/layout';
import { placeArtwork } from '../../model/placeArtwork';
import { placedEntries } from '../../export/maketPages';
import { viewZone } from '../../geometry/view';
import { placeStub } from './placeStub';

const FLAT = flat();
const CTX: NewPlacedCtx = {
  flat: FLAT, zonesCatalog: ZONES_CATALOG_DEFAULT as unknown as ZoneDefinition[], category: 'tshirts', view: 'front', itemKind: 'sku', method: 'dtf',
};
const asset = (w: number, h: number): AssetMeta => ({ type: 'png', source_file: 'logo.png', intrinsic_w_mm: w, intrinsic_h_mm: h, size_estimated: false, has_preview: false });
const PATH = 'orders/o/logo/a.png';

describe('placeStub — место без файла', () => {
  it('стоит по стандарту зоны, с техникой, без файла; в PDF макета не идет', () => {
    const { prints, key } = placeStub([], 'chest', CTX)!;
    expect(prints[0]).toMatchObject({ key, width_mm: 250, height_mm: 125, method: 'dtf', artwork_path: '', zone: 'Грудь (перед)', offset_from: 'neck_seam' });
    expect(placementOf(prints[0], FLAT)).toMatchObject({ view: 'front', area_id: 'chest' });
    expect(placedEntries({ prints }, FLAT)).toEqual([]);
  });

  it('служебная зона — рамка не больше зоны', () => {
    const { prints } = placeStub([], 'label', { ...CTX, view: 'back' })!;
    const { zone } = viewZone(FLAT.views[1], undefined, 'label');
    expect(prints[0].width_mm).toBeLessThanOrEqual(zone.zw);
    expect(prints[0].height_mm).toBeLessThanOrEqual(zone.zh);
  });

  it('свободная строка зоны занимается, а не дублируется: размер, техника и поля ее', () => {
    const row = newSalesPrint({ zone: 'Грудь (перед)', method: 'embroidery', width_mm: 90, height_mm: 60, comment: 'тон в тон' });
    const { prints, key } = placeStub([row], 'chest', CTX)!;
    expect(prints).toHaveLength(1);
    expect(key).toBe(row.key);
    expect(prints[0]).toMatchObject({ method: 'embroidery', width_mm: 90, height_mm: 60, comment: 'тон в тон' });
  });

  it('в зоне ждет строка с файлом или зоны нет — null', () => {
    expect(placeStub([newSalesPrint({ zone: 'Грудь (перед)', artwork_path: PATH })], 'chest', CTX)).toBeNull();
    expect(placeStub([], 'нет', CTX)).toBeNull();
  });
});

describe('placeArtwork — файл в заглушку', () => {
  it('то же нанесение: ширина, техника и верх прежние, высота — по файлу', () => {
    const { prints, key } = placeStub([], 'chest', CTX)!;
    const res = placeArtwork(prints, asset(50, 50), PATH, 'chest', { ...CTX, method: 'silkscreen' })!;
    expect(res.key).toBe(key);
    expect(res.prints).toHaveLength(1);
    expect(res.prints[0]).toMatchObject({ width_mm: 250, height_mm: 250, method: 'dtf', artwork_path: PATH, offset_mm: prints[0].offset_mm });
  });

  it('высокий макет ужимается и остается в зоне, по оси', () => {
    const { prints } = placeStub([], 'chest', CTX)!;
    const before = placementOf(prints[0], FLAT)!;
    const pl = placementOf(placeArtwork(prints, asset(50, 400), PATH, 'chest', CTX)!.prints[0], FLAT)!;
    const { zone } = viewZone(FLAT.views[0], undefined, 'chest');
    expect(pl.y_mm).toBeGreaterThanOrEqual(zone.zy);
    expect(pl.y_mm + pl.height_mm).toBeLessThanOrEqual(zone.zy + zone.zh + 1);
    expect(Math.abs(pl.x_mm + pl.width_mm / 2 - (before.x_mm + before.width_mm / 2))).toBeLessThanOrEqual(1);
  });

  it('из двух заглушек файл получает выбранная; занятая зона дает новое нанесение', () => {
    const one = placeStub([], 'chest', CTX)!;
    const two = { ...one.prints[0], key: 'second' };
    const res = placeArtwork([one.prints[0], two], asset(50, 25), PATH, 'chest', CTX, { selectedKey: 'second' })!;
    expect(res.key).toBe('second');
    expect(res.prints[0].artwork_path).toBe('');
    const full = placeArtwork(one.prints, asset(50, 25), PATH, 'chest', CTX)!;
    expect(placeArtwork(full.prints, asset(50, 25), PATH, 'chest', CTX)!.prints).toHaveLength(2);
  });
});
