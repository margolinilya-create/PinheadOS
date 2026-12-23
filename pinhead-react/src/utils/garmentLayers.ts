/**
 * Порядок каталога по слоям одежды: первый слой, второй, остальное.
 *
 * Олимпийка в каталоге лежит в категории `polo`, но это кофта на молнии: показываем её рядом
 * с зип-худи и предлагаем их ткани. Сама категория модели не меняется — по ней считаются
 * обработки, зоны, силуэт и наценка.
 */
import type { SkuItem } from '../types/catalog';

export const GARMENT_LAYERS: readonly { id: string; name: string; categories: readonly string[] }[] = [
  { id: 'first', name: 'Первый слой', categories: ['tshirts', 'longsleeves', 'polo'] },
  { id: 'second', name: 'Второй слой', categories: ['sweatshirts', 'halfzips', 'hoodies', 'ziphoodies'] },
  { id: 'other', name: 'Верхняя одежда, низ и\u00a0аксессуары', categories: ['bombers', 'pants', 'shorts', 'accessories'] },
];

/** Названия групп, где показ расходится с категорией каталога */
export const SHELF_NAMES: Readonly<Record<string, string>> = {
  polo: 'Поло и\u00a0регбийки',
  ziphoodies: 'Зип-худи и\u00a0олимпийки',
};

const isOlympic = (sku: Pick<SkuItem, 'code' | 'category'>) => sku.category === 'polo' && sku.code.startsWith('OL-');

/** Группа, в которой модель показывают и чьи ткани ей предлагают */
export function shelfOf(sku: Pick<SkuItem, 'code' | 'category'>): string {
  return isOlympic(sku) ? 'ziphoodies' : sku.category;
}
