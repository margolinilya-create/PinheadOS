import { describe, it, expect } from 'vitest';
import { blockingRows, checklistGroups } from './checklistRows';
import type { CheckItem } from './sendChecklist';
import { newSalesItem, newSalesOrder } from '../../model/factory';

const check = (id: string, patch: Partial<CheckItem> = {}): CheckItem => ({ id, ok: false, blocking: true, text: id, href: `#${id.split(':')[0]}`, ...patch });
const item = (key: string, color: string) => newSalesItem({ key, product_type: 'Футболка', size_grid: { sizes: ['M'], rows: [{ color, sizes: {} }] } });
const order = newSalesOrder({ items: [item('a', 'Белый'), item('b', 'Чёрный (4.0+)')] });
const plain = (list: CheckItem[]) => checklistGroups(order, list).map((g) => [g.title, ...g.rows.map((r) => r.text.replace(/\u00a0/g, ' '))]);

describe('checklistRows — строки чек-листа «Итога»', () => {
  it('пункты заказа сверху, изделия под своими именами, подсказки по заказу внизу', () => {
    expect(plain([
      check('client-info', { blocking: false, text: 'Не заполнены реквизиты' }),
      check('model:b'), check('due', { text: 'Укажите срок сдачи' }), check('grid:a'),
    ])).toEqual([
      ['', 'Укажите срок сдачи'], ['Футболка, белый', 'Размеры и тираж'], ['Футболка, чёрный (4.0+)', 'Модель или лекало'], ['', 'Не заполнены реквизиты'],
    ]);
  });

  it('одно и то же место правки — одной строкой, ссылка остаётся', () => {
    const list = [check('fabric:a'), check('color:a'), check('artwork:1:a'), check('mm:1:a'), check('artwork:3:a'), check('label:2:a')];
    expect(plain(list)).toEqual([['Футболка, белый', 'Ткань и цвет', 'Макеты нанесений 1, 3', 'Размер нанесения 1 в мм', 'Превью бирки 2 или отметка «бланк»']]);
    expect(checklistGroups(order, list)[0].rows.map((r) => r.href)).toEqual(['#fabric', '#artwork', '#mm', '#label']);
    expect(blockingRows(order, list)).toHaveLength(4);
  });

  it('только цвет не выбран — так и сказано', () => {
    expect(plain([check('color:b')])).toEqual([['Футболка, чёрный (4.0+)', 'Цвет']]);
  });

  it('незнакомый пункт не теряется: полный текст без имени изделия; подсказка ниже обязательного', () => {
    expect(plain([
      check('mm-size:1:b', { blocking: false, text: 'Нанесение 1 изделия «Футболка, чёрный (4.0+)»: больше рамки' }),
      check('glyphs:b:Комментарий к ТЗ', { text: 'Комментарий к ТЗ у «Футболка, чёрный (4.0+)»: знаки Қ не напечатаются' }),
    ])).toEqual([['Футболка, чёрный (4.0+)', 'Комментарий к ТЗ: знаки Қ не напечатаются', 'Нанесение 1: больше рамки']]);
  });

  it('закрытые пункты не показываются', () => {
    expect(checklistGroups(order, [check('due', { ok: true })])).toEqual([]);
  });
});
