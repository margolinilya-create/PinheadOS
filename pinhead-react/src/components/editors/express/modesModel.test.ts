/**
 * Режимы экспресса «Нанесение», «Обработки», «Ткань на тираж»: числа литералами, из прайса и справочников по умолчанию.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { printQuote, type PrintForm } from './printModel';
import { worksQuote } from './worksModel';
import { fabricPlan } from './fabricModel';
import { quote, INITIAL_PRINT } from './expressModel';
import { useStore } from '../../../store/useStore';
import type { SkuItem } from '../../../types/catalog';
import { SKU_CATALOG_DEFAULT, FABRICS_CATALOG_DEFAULT, TRIM_CATALOG_DEFAULT, EXTRAS_CATALOG_DEFAULT } from '../../../data';

const sku = (code: string) => SKU_CATALOG_DEFAULT.find((s) => s.code === code) as SkuItem;
const fabric = (code: string) => FABRICS_CATALOG_DEFAULT.find((f) => f.code === code)!;
const print = (patch: Partial<PrintForm> = {}, entry: Partial<PrintForm['entry']> = {}) =>
  printQuote({ ...INITIAL_PRINT, ...patch, entry: { ...INITIAL_PRINT.entry, ...entry } });

beforeEach(() => {
  useStore.setState({ usdRate: 90 });
});

describe('Нанесение', () => {
  it('шелкография A4, 1 цвет, 100 шт: 115 ₽/шт', () => {
    expect(print()).toMatchObject({ unit: 115, total: 11500, problem: null });
  });
  it('футер и цветная ткань: берётся большая надбавка ×1,5', () => {
    expect(print({ futer: true }, { textile: 'color' }).unit).toBe(173);
  });
  it('шелкография меньше 50 шт: подсказка про первую ступень', () => {
    expect(print({ qty: 30 }).belowMin).toBe(50);
    expect(print({ qty: 50 }).belowMin).toBeNull();
  });
  it('DTF A4, 100 шт: раскладка тиража', () => {
    expect(print({}, { tech: 'dtf' })).toMatchObject({ unit: 288, total: 28800 });
  });
  it('вышивка считается по ширине и высоте; меньше 50 шт: по согласованию', () => {
    expect(print({ width: 80, height: 60 }, { tech: 'embroidery' })).toMatchObject({ unit: 158.4, total: 15840, belowMin: null });
    expect(print({ qty: 10 }, { tech: 'embroidery' }).belowMin).toBe(50);
  });
  it('без тиража или размера вышивки цены нет', () => {
    expect(print({ qty: 0 }).problem).toBe('qty');
    expect(print({ height: 0 }, { tech: 'embroidery' }).problem).toBe('size');
  });
  it('формата нет в прайсе: «нет цены», а не ноль', () => {
    expect(print({}, { fmt: 'A9' }).problem).toBe('noprice');
  });
});

describe('Обработки', () => {
  const picked = ['hanger-loop', 'double-stitch'];
  const works = (qty: number) => worksQuote({ sku: sku('T-003'), qty, selected: picked, extrasCatalog: EXTRAS_CATALOG_DEFAULT });

  it('45 ₽ работ с накладными и наценкой 70 %: 130,05 ₽/шт', () => {
    expect(works(100)).toMatchObject({ works: 45, unit: 130.05, total: 13005 });
  });
  it('совпадает с разницей расчётов изделия с обработками и без', () => {
    const cost = (extras: string[]) => quote({
      sku: sku('T-003'), fabric: fabric('medas-kulirnaya-100-160'), qty: 40, zones: {}, extras, usdRate: 90,
      fabricsCatalog: FABRICS_CATALOG_DEFAULT, trimCatalog: TRIM_CATALOG_DEFAULT, extrasCatalog: EXTRAS_CATALOG_DEFAULT,
    }).base;
    expect(Math.abs(cost(picked) - cost([]) - works(40).unit)).toBeLessThanOrEqual(1);
  });
  it('обработка, включённая в пошив, не прибавляет', () => {
    const own = { ...sku('T-003'), includedExtras: ['hanger-loop'] };
    expect(worksQuote({ sku: own, qty: 100, selected: picked, extrasCatalog: EXTRAS_CATALOG_DEFAULT }).works).toBe(30);
  });
});

describe('Ткань на тираж', () => {
  const plan = (code: string, fabricCode: string | null, qty: number, big = {}) => fabricPlan({
    sku: sku(code), fabric: fabricCode ? fabric(fabricCode) : null, qty, big, trimCatalog: TRIM_CATALOG_DEFAULT, usdRate: 90,
  });

  it('основное полотно с запасом 5 %, отделка без запаса', () => {
    const [main, trim] = plan('T-003', 'medas-kulirnaya-100-160', 100);
    expect(main).toMatchObject({ unit: 'm', amount: 84, cost: 25798 });
    expect(main.kg).toBeCloseTo(25.53, 2);
    expect(trim).toMatchObject({ name: 'Рибана 1×1', amount: 2, kg: 1, cost: 1200 });
  });
  it('большие размеры прибавляют метры, но не больше тиража', () => {
    expect(plan('T-003', 'medas-kulirnaya-100-160', 100, { '3XL': 10, '5XL': 4 })[0].amount).toBeCloseTo(85.155, 3);
    expect(plan('T-003', null, 10, { '6XL': 99 })[0].amount).toBeCloseTo(10.5, 3);
    // Вместе — тоже: 100 + 100 при тираже 100 считаются как 50 + 50
    expect(plan('T-003', null, 100, { '3XL': 100, '4XL': 100 })[0].amount).toBeCloseTo(91.875, 3);
  });
  it('без ткани или без метров в килограмме: прочерк, не ноль', () => {
    expect(plan('T-003', null, 100)[0]).toMatchObject({ kg: null, cost: null });
    const bare = { ...fabric('medas-kulirnaya-100-160'), mPerKg: null, priceRub: null };
    const [main] = fabricPlan({ sku: sku('T-003'), fabric: bare, qty: 100, big: {}, trimCatalog: TRIM_CATALOG_DEFAULT, usdRate: 90 });
    expect(main).toMatchObject({ kg: null, cost: null });
  });
  it('воротник считается в штуках', () => {
    const polo = { ...sku('T-003'), trimCode: 'collar-cotton', trimUsage: 1 };
    const [, collar] = fabricPlan({ sku: polo, fabric: null, qty: 100, big: {}, trimCatalog: TRIM_CATALOG_DEFAULT, usdRate: 90 });
    expect(collar).toMatchObject({ unit: 'pcs', amount: 100, kg: null, cost: 3710 });
  });
});
