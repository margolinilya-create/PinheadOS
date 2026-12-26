/**
 * Строки чек-листа для «Итога»: сам чек-лист (`sendChecklist`) не меняется, здесь только показ.
 *
 * - имя изделия — заголовком группы, а не в каждой строке;
 * - пункты об одном и том же с одним местом правки — одной строкой («Макеты нанесений 1, 3»);
 * - незнакомый пункт остаётся своим текстом: молча ничего не пропадает.
 *
 * Счётчики («осталось N», «N из M») считают эти же строки — `readiness`.
 */
import type { SalesOrder } from '../../model/types';
import type { CheckItem } from './sendChecklist';
import { itemName } from './sendGlyphs';

export interface ChecklistRow {
  key: string;
  /** Вид пункта: `id` чек-листа до двоеточия; ткань и цвет — один вид */
  kind: string;
  blocking: boolean;
  text: string;
  href: string | null;
}

export interface ChecklistGroup {
  key: string;
  /** Имя изделия; пусто — пункты заказа */
  title: string;
  rows: ChecklistRow[];
}

/** Виды, которые внутри группы называются коротко; `n` — номера нанесений или бирок */
const SHORT: Record<string, (n: string[]) => string> = {
  model: () => 'Модель или\u00a0лекало',
  fabric: () => 'Ткань',
  color: () => 'Цвет',
  grid: () => 'Размеры и\u00a0тираж',
  custom: () => 'Превью кастомного изделия',
  grommet: () => 'Цвет люверсов',
  'brand-price': () => 'Цена кастомной бирки',
  artwork: (n) => (n.length > 1 ? `Макеты нанесений ${n.join(', ')}` : `Макет нанесения\u00a0${n[0]}`),
  mm: (n) => (n.length > 1 ? `Размеры нанесений ${n.join(', ')} в\u00a0мм` : `Размер нанесения\u00a0${n[0]} в\u00a0мм`),
  label: (n) => (n.length > 1 ? `Превью бирок ${n.join(', ')} или\u00a0отметка «бланк»` : `Превью бирки\u00a0${n[0]} или\u00a0отметка «бланк»`),
};

const kindOf = (id: string): string => id.split(':')[0];
const numberOf = (id: string): string => id.split(':')[1] ?? '';

/** Полный текст без имени изделия: оно стоит заголовком группы */
const withoutName = (text: string, name: string): string => {
  const cut = text.replace(new RegExp(`\\s(?:у\\s)?(?:изделия\\s)?«${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}»`), '');
  return cut.charAt(0).toUpperCase() + cut.slice(1);
};

function rowsOf(items: readonly CheckItem[], name: string): ChecklistRow[] {
  const rows: ChecklistRow[] = [];
  const merged = new Map<string, CheckItem[]>();
  for (const i of items) {
    const kind = kindOf(i.id);
    // У пункта без ссылки (менеджер сопровождения) текст и есть всё, что он узнает
    if (!name || !SHORT[kind] || !i.href) {
      rows.push({ key: i.id, kind, blocking: i.blocking, text: name ? withoutName(i.text, name) : i.text, href: i.href });
      continue;
    }
    const group = kind === 'color' ? 'fabric' : kind;
    const same = merged.get(group);
    if (same) {
      same.push(i);
      continue;
    }
    merged.set(group, [i]);
    rows.push({ key: i.id, kind: group, blocking: i.blocking, text: '', href: i.href });
  }
  return rows.map((row) => {
    const same = merged.get(row.kind);
    if (!same || row.text) return row;
    const kinds = new Set(same.map((i) => kindOf(i.id)));
    const text = kinds.size > 1 ? 'Ткань и\u00a0цвет' : SHORT[kindOf(same[0].id)](same.map((i) => numberOf(i.id)));
    return { ...row, text };
  });
}

const blockingFirst = (rows: ChecklistRow[]): ChecklistRow[] => [...rows.filter((r) => r.blocking), ...rows.filter((r) => !r.blocking)];

/** Незакрытые пункты: сначала заказ, затем изделия по порядку, в конце — подсказки по заказу */
export function checklistGroups(order: Pick<SalesOrder, 'items'>, checklist: readonly CheckItem[]): ChecklistGroup[] {
  const open = checklist.filter((i) => !i.ok);
  const own = order.items.map((item) => ({ item, checks: open.filter((i) => i.id.split(':').includes(item.key)) }));
  const taken = new Set(own.flatMap((g) => g.checks));
  const common = rowsOf(open.filter((i) => !taken.has(i)), '');
  return [
    { key: 'order', title: '', rows: common.filter((r) => r.blocking) },
    ...own.map(({ item, checks }) => ({ key: item.key, title: itemName(item), rows: blockingFirst(rowsOf(checks, itemName(item))) })),
    { key: 'hints', title: '', rows: common.filter((r) => !r.blocking) },
  ].filter((g) => g.rows.length > 0);
}

/** Сколько строк ещё держат отправку */
export function blockingRows(order: Pick<SalesOrder, 'items'>, checklist: readonly CheckItem[]): ChecklistRow[] {
  return checklistGroups(order, checklist).flatMap((g) => g.rows).filter((r) => r.blocking);
}
