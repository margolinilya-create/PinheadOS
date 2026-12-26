import { describe, expect, it } from 'vitest';
import seed from '../seed/garmentFlats.seed.json';
import type { DesignView, GarmentFlat } from '../types';
import { frameOnFront, shownOn, sleeveOnFront, toFront, toSleeve, viewFor } from './sleeveOnFront';

const flats = seed.flats as unknown as GarmentFlat[];
const FLAT = flats.find((f) => f.id === 'hoodie-regular')!;
const OWN = { ...FLAT, id: 'svoy-siluet' };

describe('рукав на рисунке переда', () => {
  it('точка туда и обратно — та же, низ рукава встает на свое место', () => {
    for (const kind of ['sleeve_left', 'sleeve_right'] as DesignView[]) {
      const s = sleeveOnFront(FLAT, kind)!;
      expect(toFront(s, s.from)).toEqual(s.to);
      const back = toSleeve(s, toFront(s, { x: 12, y: 340 }));
      expect(back.x).toBeCloseTo(12);
      expect(back.y).toBeCloseTo(340);
    }
  });

  it('рамка макета: размер прежний, поворот — вместе с рукавом', () => {
    const s = sleeveOnFront(FLAT, 'sleeve_left')!;
    const g = frameOnFront(s, { x_mm: s.from.x - 35, y_mm: s.from.y - 100, width_mm: 70, height_mm: 35, rotation_deg: 90 });
    expect(g).toMatchObject({ width_mm: 70, height_mm: 35, rotation_deg: 90 + s.deg });
  });

  it('макет рукава виден на переде и на своем виде, на спине — нет', () => {
    expect(['front', 'sleeve_left', 'back', 'sleeve_right'].map((v) => shownOn(FLAT, 'sleeve_left', v as DesignView))).toEqual([true, true, false, false]);
    expect(shownOn(FLAT, 'back', 'front')).toBe(false);
  });

  it('открыть рукав: видимый остается, со спины — перед; силуэта нет в таблице — свой вид', () => {
    expect(viewFor(FLAT, 'sleeve_left', 'sleeve_left')).toBe('sleeve_left');
    expect(viewFor(FLAT, 'sleeve_left', 'back')).toBe('front');
    expect(viewFor(OWN, 'sleeve_left', 'front')).toBe('sleeve_left');
    expect(viewFor(FLAT, 'back', 'front')).toBe('back');
  });
});
