import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ZONES_CATALOG_DEFAULT } from '../../../../data/constants';
import type { ZoneDefinition } from '../../../../types/catalog';
import type { SalesPrint } from '../../../model/types';
import { newSalesPrint } from '../../../model/factory';
import seed from '../../seed/garmentFlats.seed.json';
import type { DesignView, GarmentFlat } from '../../types';
import { placementOf } from '../../model/layout';
import { useDesignStore } from '../../store/useDesignStore';
import { viewsOf } from '../useItemFlat';
import { addPlace, openPlace, placesOf, type Place, type PlacesTab } from './places';
import { boundsOf, defaultSpot, sleeveToFront } from './spots';

const flatOf = (id: string) => (seed.flats as unknown as GarmentFlat[]).find((f) => f.id === id)!;
const FLAT = flatOf('tshirt-regular');
const tab = (flat = FLAT, over: Partial<PlacesTab> = {}): PlacesTab => ({
  flat, ctx: { flat, zonesCatalog: ZONES_CATALOG_DEFAULT as unknown as ZoneDefinition[], category: 'tshirts' },
  views: viewsOf(flat), view: 'front', selectedKey: null, addBlocked: false, category: 'tshirts', rules: null, textile: 'white', ...over,
});

let prints: SalesPrint[];
const names = (d: PlacesTab, readOnly = false) => placesOf(d, { prints }, readOnly).map((p) => p.name);
const place = (d: PlacesTab, name: string): Place => placesOf(d, { prints }, false).find((p) => p.name === name)!;

beforeEach(() => {
  prints = [];
  useDesignStore.getState().reset();
  // Заказ здесь — только список нанесений
  vi.spyOn(useDesignStore.getState(), 'commit').mockImplementation((_label, fn) => {
    const next = fn({ prints, kind: 'sku' } as never);
    if (next?.prints) prints = next.prints;
    return !!next;
  });
});

describe('места изделия', () => {
  it('порядок прототипа: грудь, левая грудь, правый и левый рукав, спина', () => {
    expect(names(tab())).toEqual(['Грудь (перед)', 'Левая грудь', 'Правый рукав', 'Левый рукав', 'Спина']);
  });

  it('чертежа рукава нет — нет и места; у шоппера и штанов левой груди нет', () => {
    const bare = { ...FLAT, views: FLAT.views.filter((v) => !v.kind.startsWith('sleeve_')) };
    expect(names(tab(bare))).toEqual(['Грудь (перед)', 'Левая грудь', 'Спина']);
    expect(names(tab(flatOf('shopper-classic')))).not.toContain('Левая грудь');
    expect(names(tab(flatOf('pants-regular')))).not.toContain('Левая грудь');
  });

  it('«Левая грудь» — свое место: стандарт 90 мм, грудь остается свободной, зона в заказе прежняя', () => {
    addPlace(tab(), place(tab(), 'Левая грудь'));
    expect(prints).toHaveLength(1);
    expect(prints[0]).toMatchObject({ width_mm: 90, zone: 'Грудь (перед)' });
    expect(place(tab(), 'Левая грудь').keys).toEqual([prints[0].key]);
    expect(place(tab(), 'Грудь (перед)').keys).toEqual([]);
    addPlace(tab(), place(tab(), 'Грудь (перед)'));
    expect(prints).toHaveLength(2);
    expect(place(tab(), 'Грудь (перед)').keys).toEqual([prints[1].key]);
    expect(names(tab(), true)).toEqual(['Грудь (перед)', 'Левая грудь']);
  });

  it('строка со своим размером встает на левую грудь и размер не теряет', () => {
    prints = [newSalesPrint({ zone: 'Грудь (перед)', width_mm: 60, height_mm: 60 })];
    addPlace(tab(), place(tab(), 'Левая грудь'));
    expect(prints).toHaveLength(1);
    expect(prints[0]).toMatchObject({ width_mm: 60, height_mm: 60 });
    expect(place(tab(), 'Левая грудь').keys).toHaveLength(1);
  });

  it('рукав: нанесение на своем виде, отступ от низа рукава; на переде место открывается здесь же, со спины — на переде', () => {
    addPlace(tab(), place(tab(), 'Правый рукав'));
    expect(prints[0]).toMatchObject({ width_mm: 70, zone: 'Правый рукав', offset_from: 'part_seam' });
    expect(placementOf(prints[0], FLAT)?.view).toBe('sleeve_right');
    useDesignStore.getState().setView('front');
    openPlace(tab(), place(tab(), 'Правый рукав'));
    expect(useDesignStore.getState()).toMatchObject({ view: 'front', selectedPrintKey: prints[0].key });
    openPlace(tab(FLAT, { view: 'back' }), place(tab(), 'Правый рукав'));
    expect(useDesignStore.getState().view).toBe('front');
    const own = { ...FLAT, id: 'svoy-siluet' };
    openPlace(tab(own), { ...place(tab(), 'Правый рукав') });
    expect(useDesignStore.getState().view).toBe('sleeve_right');
  });
});

describe('рукав на рисунке переда', () => {
  const at = (kind: DesignView, flat = FLAT) => {
    const view = flat.views.find((v) => v.kind === kind)!;
    return sleeveToFront(flat, kind)!(defaultSpot(view, { area: view.print_areas[0] }));
  };

  it('левый рукав — справа, правый — слева, наклон зеркальный, рамка внутри рисунка', () => {
    const [l, r] = [at('sleeve_left'), at('sleeve_right')];
    const axis = FLAT.views[0].anchors.center_axis_x!;
    expect(l.cx - axis).toBeCloseTo(axis - r.cx, 1);
    expect(l.cx).toBeGreaterThan(axis);
    expect(l.deg).toBeCloseTo(-r.deg);
    expect(boundsOf(r).x).toBeGreaterThan(0);
    expect(boundsOf(l).x + boundsOf(l).w).toBeLessThan(814.8);
  });

  it('силуэта нет в таблице — на переде рукав не показывается', () => {
    expect(sleeveToFront({ ...FLAT, id: 'svoy-siluet' }, 'sleeve_left')).toBeNull();
  });
});
