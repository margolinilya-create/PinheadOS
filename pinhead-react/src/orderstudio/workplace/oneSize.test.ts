import { beforeEach, describe, expect, it } from 'vitest';
import { bindBuffer, loadItemIntoBuffer } from './itemBuffer';
import { useStore } from '../../store/useStore';
import { newSalesItem } from '../model/factory';
import type { SalesItem } from '../model/types';
import type { WizardCatalogs } from '../wizard/wizardAdapter';
import { SKU_CATALOG_DEFAULT } from '../../data/skuCatalog';
import { FABRICS_CATALOG_DEFAULT } from '../../data/fabricsCatalog';
import { ZONES_CATALOG_DEFAULT } from '../../data/constants';
import { SUPPLIERS_SEED } from '../catalog/seeds';

/**
 * Изделие без размерного ряда (шопер): тираж лежит в колонке `ONE` — той же,
 * что печатает ТЗ. До 23.12 писалась `ONE SIZE`: при возврате к изделию она
 * уезжала в «свои размеры», поле показывало 1, а правка прибавлялась к скрытому.
 */
const CAT = {
  skuCatalog: SKU_CATALOG_DEFAULT,
  fabricsCatalog: FABRICS_CATALOG_DEFAULT,
  zonesCatalog: ZONES_CATALOG_DEFAULT,
  suppliers: SUPPLIERS_SEED,
} as unknown as WizardCatalogs;
const skuOf = (code: string) => CAT.skuCatalog.find((s) => s.code === code)!;

function open(patch: Partial<SalesItem>) {
  let item = newSalesItem({ sku_code: 'BAG-001', product_type: 'Шоппер', ...patch });
  loadItemIntoBuffer(item, CAT);
  const off = bindBuffer(() => item, CAT, (next) => { item = next; });
  return { get: () => item, off };
}
const grid = (sizes: Record<string, number>) => ({ sizes: Object.keys(sizes), rows: [{ color: '', sizes }] });

beforeEach(() => { useStore.getState().resetItemFields(); });

describe('тираж изделия без размеров', () => {
  it('пишется в колонку ONE и переживает уход с изделия и возврат', () => {
    const first = open({});
    useStore.getState().setOneSizeQty(50);
    expect(first.get().size_grid).toEqual({ sizes: ['ONE'], rows: [{ color: '', sizes: { ONE: 50 } }] });
    first.off();

    const again = open({ size_grid: first.get().size_grid });
    expect(useStore.getState().sizes).toEqual({ 'ONE SIZE': 50 });
    expect(useStore.getState().customSizes).toEqual([]);
    useStore.getState().setOneSizeQty(51);
    expect(again.get().size_grid.rows[0].sizes).toEqual({ ONE: 51 });
    again.off();
  });

  it('старая запись ONE SIZE читается, при правке переходит в ONE вместе с размерами нанесений', () => {
    const old = newSalesItem({ prints: [{ sizes: ['ONE SIZE'] } as never] }).prints;
    const it0 = open({ size_grid: grid({ 'ONE SIZE': 50 }), prints: old });
    expect(useStore.getState().sizes).toEqual({ 'ONE SIZE': 50 });
    expect(it0.get().size_grid.rows[0].sizes).toEqual({ 'ONE SIZE': 50 });
    useStore.getState().setOneSizeQty(70);
    expect(it0.get().size_grid).toEqual({ sizes: ['ONE'], rows: [{ color: '', sizes: { ONE: 70 } }] });
    expect(it0.get().prints[0].sizes).toEqual(['ONE']);
    it0.off();
  });

  it('футболку сменили на шопер — тираж сохраняется одним числом', () => {
    const tee = open({ sku_code: CAT.skuCatalog[2].code, size_grid: grid({ S: 10, M: 20, 134: 5 }) });
    useStore.getState().selectSku(skuOf('BAG-001'));
    expect(tee.get().size_grid).toEqual({ sizes: ['ONE'], rows: [{ color: '', sizes: { ONE: 35 } }] });
    tee.off();
  });

  it('шопер сменили на футболку — скрытого тиража без размера не остаётся', () => {
    const bag = open({ size_grid: grid({ ONE: 50 }) });
    useStore.getState().selectSku(CAT.skuCatalog[2]);
    expect(bag.get().size_grid.rows[0].sizes).toEqual({});
    useStore.getState().setSize('M', 5);
    expect(bag.get().size_grid.rows[0].sizes).toEqual({ M: 5 });
    bag.off();
  });
});
