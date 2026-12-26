import { describe, it, expect } from 'vitest';
import { newSalesPrint } from '../../../model/factory';
import { minQtyOf, techFacts, techLimit, techNotes } from './techFacts';

const plain = (s: string | string[]) => [s].flat().join(' | ').replace(/\u00a0/g, ' ');
const print = (over = {}) => newSalesPrint({ method: 'silkscreen', width_mm: 200, height_mm: 100, ...over });

describe('условия выбранной техники', () => {
  it.each([
    ['silkscreen', 'от 50 шт, до 8 цветов, 7 рабочих дней | размер до 400 × 500 мм'],
    ['embroidery', 'от 50 шт, 7 рабочих дней | размер до 300 × 300 мм'],
    ['dtf', '3 рабочих дня | размер до 450 × 600 мм'],
    ['heat_transfer', 'до 3 цветов, 3 рабочих дня | размер до 400 × 500 мм'],
    ['dtg', '3 рабочих дня | размер до 400 × 450 мм'],
    ['sublimation', '5 рабочих дней'],
    ['patch', '10 рабочих дней'],
    ['other', 'срок по договоренности'],
  ] as const)('%s', (method, text) => {
    expect(plain(techFacts(print({ method }), null))).toBe(text);
  });

  it('на подряде — срок подрядчика; предел снят только у вышивки', () => {
    const emb = print({ method: 'embroidery', contractor: 'Цех', contractor_days: 3 });
    expect(plain(techFacts(emb, null))).toBe('от 50 шт, у подрядчика 3 дня | на подряде, размер без предела');
    expect(plain(techFacts({ ...emb, contractor_days: null }, null))).toContain('срок у подрядчика не указан');
    expect(plain(techFacts(print({ method: 'dtg', contractor: 'Цех' }), null))).toContain('размер до 400 × 450 мм');
  });

  it('минимум вышивки — из прайса', () => {
    expect(minQtyOf('embroidery', { embTiers: [30, 100] })).toBe(30);
    expect(minQtyOf('dtf', null)).toBeNull();
  });
});

describe('чем не подходит невыбранная техника', () => {
  it('малый тираж, размер и ручная цена', () => {
    expect(plain(techLimit('silkscreen', print(), 30, null))).toBe('мал тираж, от 50 шт');
    expect(plain(techLimit('embroidery', print({ width_mm: 350 }), 30, null))).toBe('мал тираж, от 50 шт, больше 300 × 300 мм');
    expect(plain(techLimit('patch', print(), 100, null))).toBe('цена вручную');
    expect(techLimit('dtf', print(), 1, null)).toBe('');
    // Тиража еще нет — не ругаемся
    expect(techLimit('silkscreen', print(), 0, null)).toBe('');
  });
});

describe('предупреждения под списком', () => {
  it('в норме — пусто', () => {
    expect(techNotes(print(), 50, null)).toEqual([]);
  });

  it('крупно — ширина, при которой входит; рамку можно повернуть', () => {
    const wide = techNotes(print({ method: 'embroidery', width_mm: 400, height_mm: 200 }), 50, null);
    expect(wide).toHaveLength(1);
    expect(wide[0]).toMatchObject({ id: 'size', fitWidth: 300 });
    expect(techNotes(print({ width_mm: 600, height_mm: 300 }), 50, null)[0].fitWidth).toBe(500);
    expect(techNotes(print({ method: 'embroidery', width_mm: 400, height_mm: 200, contractor: 'Цех' }), 50, null)).toEqual([]);
  });

  it('мельче предела — текст правила без кнопки', () => {
    const [note] = techNotes(print({ width_mm: 4, height_mm: 3 }), 50, null);
    expect(note.text).toContain('меньшая сторона — от 5 мм');
    expect(note.fitWidth).toBeUndefined();
  });

  it('Pantone больше числа цветов — только у печати по цветам', () => {
    const pantone = ['186 C', 'Black C'];
    expect(techNotes(print({ colors: 1, pantone }), 50, null)[0].id).toBe('pantone');
    expect(techNotes(print({ colors: 2, pantone }), 50, null)).toEqual([]);
    expect(techNotes(print({ method: 'embroidery', colors: 1, pantone }), 50, null)).toEqual([]);
  });

  it('малый тираж', () => {
    expect(plain(techNotes(print({ method: 'embroidery' }), 49, null)[0].text)).toBe('Малый тираж: вышивка от 50 шт. Меньший тираж согласуйте с производством.');
  });
});
