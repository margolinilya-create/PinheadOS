/**
 * Схемы притачивания с чертежом: шесть стандартных схем живут в коде вместе с картинками
 * (`catalog/schemes/<id>.svg`), остальные — в библиотеке бирок `app_config.labelLibrary`.
 *
 * Схема с тем же id в библиотеке важнее: название и «в продаже» правят
 * в «Справочниках заказа». Пока её там нет, действует запись отсюда, поэтому
 * новые схемы видны без правки рабочей базы.
 */
import type { AttachScheme, LabelLibrary } from './types';

export const DRAWN_SCHEMES: readonly AttachScheme[] = [
  { id: 'left-hem', name: 'Левый нижний срез', active: true },
  { id: 'right-hem', name: 'Правый нижний срез', active: true },
  { id: 'left-sleeve', name: 'Левый рукав', active: true },
  { id: 'right-sleeve', name: 'Правый рукав', active: true },
  { id: 'waist-left', name: 'Пояс слева', active: true },
  { id: 'waist', name: 'Пояс худи или низ футболки', active: true },
];

/** Схемы библиотеки и стандартные, которых в ней ещё нет */
export function attachSchemes(lib: Pick<LabelLibrary, 'schemes'> | null | undefined): AttachScheme[] {
  const own = lib?.schemes ?? [];
  return [...own, ...DRAWN_SCHEMES.filter((d) => !own.some((s) => s.id === d.id))];
}

/** Чертёж стандартной схемы в модели ТЗ: не путь в бакете, а `scheme:<id>` */
const PICTURE_PREFIX = 'scheme:';

export const schemePictureRef = (id: string): string | null =>
  (DRAWN_SCHEMES.some((s) => s.id === id) ? `${PICTURE_PREFIX}${id}` : null);

/** `scheme:<id>` → id; обычный путь файла — `null` */
export const schemeOfPicture = (ref: string): string | null =>
  (ref.startsWith(PICTURE_PREFIX) ? ref.slice(PICTURE_PREFIX.length) : null);
