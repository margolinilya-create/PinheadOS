import { describe, expect, it } from 'vitest';
import { specFiles } from './itemSpec';

const path = 'orders/o-1/pack.png';

describe('specFiles — макет упаковки', () => {
  it('у ЗИП пакета с печатью и у кастомной упаковки файл идёт в ТЗ, у прочих видов — нет', () => {
    expect(specFiles({ packaging: 'zip', spec: { pack_print: true, pack_art: path } })).toEqual([{ key: 'pack_art', title: 'Макет на пакет', path }]);
    expect(specFiles({ packaging: 'other', spec: { pack_art: path } })).toEqual([{ key: 'pack_art', title: 'Макет упаковки', path }]);
    expect(specFiles({ packaging: 'inherit', spec: { pack_art: path } })).toEqual([]);
  });
});
