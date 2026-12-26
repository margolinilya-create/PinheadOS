/**
 * Тексты экрана «ТЗ и цена» (веха 6+7, задача 5): подпись группы ТЗ,
 * свежесть возврата менеджеру.
 */
import { gridQty } from '../../model/factory';
import { fabricDisplayName } from '../../../utils/displayNames';
import { pluralize } from '../../../utils/i18n';
import { itemColors } from '../model/tzDocument';
import type { TzCatalogs } from '../model/tzDocTypes';
import type { TzGroup } from '../model/tzGroups';

/** Модель группы: «Футболка FreeFit» */
export function groupModel(g: TzGroup): string {
  const first = g.items[0];
  return first.product_type.trim() || first.client_pattern.trim() || 'Изделие';
}

const colorsOf = (g: TzGroup): string[] => [...new Set(g.items.flatMap(itemColors))];

/** Цвета группы — по ним различают ТЗ одной модели; кода краски в подписи нет */
export function groupColors(g: TzGroup): string {
  return colorsOf(g).map((c) => c.replace(/\s*\([^)]*\)$/, '')).join(', ');
}

/** «Кулирная гладь — 3 цвета, 150 шт» */
export function groupNote(g: TzGroup, cat: TzCatalogs | null): string {
  const first = g.items[0];
  const fabric = !first.client_fabric && first.fabric_code
    ? fabricDisplayName(first.fabric_code, (cat?.fabricsCatalog ?? []) as { code: string }[]) || first.main_fabric.trim()
    : first.main_fabric.trim();
  const colors = colorsOf(g).length;
  const qty = g.items.reduce((n, it) => n + gridQty(it.size_grid), 0);
  const tail = [colors > 0 ? `${colors} ${pluralize(colors, 'цвет', 'цвета', 'цветов')}` : '', `${qty.toLocaleString('ru-RU')} шт`].filter(Boolean).join(', ');
  return [fabric, tail].filter(Boolean).join(' — ');
}

/** Возврат новее отправки: причину показываем, пока заказ не отправлен снова */
export function isFreshReturn(note: { at: string } | null | undefined, sentAt: string | null | undefined): boolean {
  if (!note) return false;
  if (!sentAt) return true;
  return new Date(note.at).getTime() > new Date(sentAt).getTime();
}
