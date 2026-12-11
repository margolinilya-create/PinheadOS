// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { ICONS } from '../erp/components/icons';
import { DESIGN_ICONS } from '../orderstudio/design/ui/designIcons';
import { FLAT_ICONS } from '../orderstudio/admin/flats/flatIcons';

/**
 * Три набора иконок — один стиль (12.12). Эталон — ERP `icons.js`; наборы Order
 * («Дизайн», редактор флэта) не импортируют ERP (бюджет чанков), поэтому иконки
 * с тем же смыслом — копии рисунка. Сторож ловит расхождение копии с эталоном.
 * Имя Order → имя ERP.
 */
const DESIGN_TO_ERP = {
  download: 'download',
  undo: 'undo',
  chevronUp: 'chevronUp',
  chevronDown: 'chevronDown',
  eyeOff: 'eyeOff',
  close: 'x',
  warning: 'alert',
} as const;

const FLAT_TO_ERP = {
  plus: 'plus',
  trash: 'trash',
  arrowUp: 'arrowUp',
  arrowDown: 'arrowDown',
  close: 'x',
  warning: 'alert',
} as const;

describe('наборы иконок — один стиль с ERP', () => {
  it('иконки «Дизайна» с тем же смыслом нарисованы как в ERP', () => {
    for (const [own, erp] of Object.entries(DESIGN_TO_ERP)) {
      expect(DESIGN_ICONS[own as keyof typeof DESIGN_ICONS], own).toEqual(ICONS[erp]);
    }
  });

  it('иконки редактора флэта с тем же смыслом нарисованы как в ERP', () => {
    for (const [own, erp] of Object.entries(FLAT_TO_ERP)) {
      expect(FLAT_ICONS[own as keyof typeof FLAT_ICONS], own).toEqual(ICONS[erp]);
    }
  });

  it('одноимённая с ERP иконка Order не может разойтись с ним незаметно', () => {
    const mapped = new Set<string>([...Object.keys(DESIGN_TO_ERP), ...Object.keys(FLAT_TO_ERP)]);
    const sameName = [...Object.keys(DESIGN_ICONS), ...Object.keys(FLAT_ICONS)].filter((n) => n in ICONS);
    expect(sameName.filter((n) => !mapped.has(n))).toEqual([]);
  });
});
