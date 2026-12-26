import { describe, it, expect } from 'vitest';
import { readiness } from './readiness';
import type { CheckItem } from './sendChecklist';
import { newSalesItem, newSalesLabel, newSalesOrder, newSalesPrint } from '../../model/factory';

const check = (id: string, patch: Partial<CheckItem> = {}): CheckItem => ({ id, ok: false, blocking: true, text: id, href: null, ...patch });

/** Клиент, срок и изделие; у изделия модель, ткань с цветом, тираж, макеты и размеры нанесений, бирки */
const order = newSalesOrder({
  items: [newSalesItem({
    key: 'a',
    prints: [newSalesPrint({ method: 'silkscreen' }), newSalesPrint({ method: 'other' })],
    labels: [newSalesLabel(), newSalesLabel({ blank: true })],
  })],
});

describe('readiness — полоса готовности «Итога»', () => {
  it('пустой заказ: клиент, срок, изделие', () => {
    expect(readiness(newSalesOrder(), [check('client'), check('due'), check('items')])).toEqual({ done: 0, total: 3, left: 3 });
  });

  it('всё закрыто; «прочее» и бирка-бланк не считаются', () => {
    expect(readiness(order, [])).toEqual({ done: 9, total: 9, left: 0 });
  });

  it('несколько пунктов одной строки — один шаг, как в списке', () => {
    expect(readiness(order, [
      check('fabric:a', { href: '#fabric' }), check('color:a', { href: '#fabric' }),
      check('artwork:1:a', { href: '#prints' }), check('artwork:2:a', { href: '#prints' }),
    ])).toEqual({ done: 7, total: 9, left: 2 });
  });

  it('подсказки и закрытые пункты готовность не снижают; пункт вне плана добавляется к общему числу', () => {
    expect(readiness(order, [
      check('model:a'),
      check('flat:a'),
      check('margin', { blocking: false }),
      check('client', { ok: true }),
    ])).toEqual({ done: 8, total: 10, left: 2 });
  });
});
