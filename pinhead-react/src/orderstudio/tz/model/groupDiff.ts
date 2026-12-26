/**
 * Расхождения внутри группы ТЗ (раунд 1 ревью T2). Ключ группы (К3) не содержит
 * бирок, упаковки, подрядчика, эффектов, отступа, «на крое / на готовом» и размеров
 * нанесения — документ берёт их у ПЕРВОЙ позиции группы. Если у копии в другом
 * цвете они другие, разница в ТЗ не попадёт; чек-лист называет это пунктом.
 * Нанесения сравниваются по ключу группы (`alignPrints`), не по номеру строки.
 */
import type { SalesItem, SalesPrint } from '../../model/types';
import { alignPrints } from './tzGroups';
import { offsetText } from '../../model/printOffset';
import { parseLayout, printOffsets } from '../../design/model/layoutMark';

const trim = (s: string | null | undefined): string => (s ?? '').trim();

function labelsSig(item: SalesItem): string {
  return JSON.stringify(item.labels.map((l) => [
    l.label_type, l.variant_id, trim(l.place), trim(l.size), trim(l.comment), l.blank, trim(l.attach_scheme), !!l.attach_image_path,
  ]));
}

function packSig(item: SalesItem): string {
  const own = !!item.packaging && item.packaging !== 'inherit';
  // «Как у заказа» — размеры и примечание берутся у заказа, поля позиции не печатаются
  return JSON.stringify(own
    ? [item.packaging, item.packaging_width_mm ?? null, item.packaging_height_mm ?? null, trim(item.packaging_note), trim(item.packaging_size)]
    : ['inherit', trim(item.packaging_size)]);
}

const PRINT_FIELDS: [string, (p: SalesPrint) => unknown][] = [
  ['подрядчик', (p) => [trim(p.contractor), p.contractor_days ?? null]],
  ['эффекты', (p) => [trim(p.special), p.effects.map(trim).filter(Boolean)]],
  ['отступ', (p) => [p.offset_mm ?? null, p.offset_from, p.offset_dir, trim(p.offset_note)]],
  ['нанесение на крое или готовом', (p) => p.on],
  ['размеры нанесения', (p) => [...p.sizes].sort()],
];

const placeSig = (p: SalesPrint): string | null => {
  const l = parseLayout(p.layout);
  return l && JSON.stringify([l.flat_id, l.flat_version, l.view, l.x_mm, l.y_mm, l.rotation_deg]);
};

/**
 * Отступы от швов печатаются по-разному. Есть только у одной позиции (у второй прежняя раскладка) —
 * сравнивается место макета: `offset_*` не знают расстояния вбок. Нет у обеих — судим по `offset_*`.
 */
function seamsDiffer(p: SalesPrint, q: SalesPrint): boolean {
  const [a, b] = [!!printOffsets(p), !!printOffsets(q)];
  if ((!a && !b) || offsetText(p) === offsetText(q)) return false;
  if (a && b) return true;
  const place = placeSig(p);
  return place === null || place !== placeSig(q);
}

/** Что у позиций группы различается вне ключа — подписи по-русски, в постоянном порядке; пусто — всё как у первой */
export function groupDivergence(items: readonly SalesItem[]): string[] {
  const [first, ...rest] = items;
  if (!first || rest.length === 0) return [];
  const found = new Set<string>();
  for (const item of rest) {
    if (labelsSig(item) !== labelsSig(first)) found.add('бирки');
    if (packSig(item) !== packSig(first)) found.add('упаковка');
    const aligned = alignPrints(first, item);
    first.prints.forEach((p, i) => {
      const q = aligned[i];
      if (!q) return;
      for (const [name, pick] of PRINT_FIELDS) {
        if (JSON.stringify(pick(p)) !== JSON.stringify(pick(q))) found.add(name);
      }
      if (seamsDiffer(p, q)) found.add('отступ');
    });
  }
  return ['бирки', 'упаковка', ...PRINT_FIELDS.map(([n]) => n)].filter((n) => found.has(n));
}
