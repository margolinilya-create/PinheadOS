/**
 * Маленькое изделие по чертежу модели — для ленты изделий и карточек доски.
 * Тот же чертеж и цвет, что у большого превью (`design/preview/FlatViews`), но без
 * нанесений и только перед. Модуль ленивый: санитайзер и справочник чертежей не едут
 * в первый показ раздела.
 *
 * Картинка — украшение, поэтому сбой молчит (`quiet`): вызывающий оставит общий силуэт.
 * Неудача не кэшируется — следующий показ попробует снова.
 */
import { registerAppReset } from '../../../store/appReset';
import type { SkuItem } from '../../../types/catalog';
import { downloadFlatSvg } from '../../api/garmentFlatsRead';
import type { Supplier } from '../../catalog/types';
import { garmentHexOf } from '../../design/assets/garmentHex';
import { flatAtVersion, itemFlatVersion } from '../../design/catalog/flatVersion';
import { pickFlat } from '../../design/catalog/pickFlat';
import { loadFlatsCatalog } from '../../design/catalog/useFlatsCatalog';
import { clipRibHatching } from '../../design/export/clipRibs';
import { recolorGarment } from '../../design/export/flatMarkup';
import { resolveFlat } from '../../design/export/resolveFlat';
import type { FlatView } from '../../design/types';
import type { SalesGrid, SalesPrint } from '../../model/types';

export interface PictureItem {
  sku_code: string;
  flat_id?: string;
  fit?: string;
  size_grid: SalesGrid;
  prints?: SalesPrint[];
}

const markups = new Map<string, Promise<string | null>>();
const urls = new Map<string, string>();

async function readMarkup(view: FlatView): Promise<string | null> {
  const text = await downloadFlatSvg(view.svg_path, { quiet: true });
  const flat = text === null ? null : resolveFlat(text, view);
  return flat && clipRibHatching(flat.markup);
}

function markupOf(view: FlatView): Promise<string | null> {
  const hit = markups.get(view.svg_path);
  if (hit) return hit;
  const request = readMarkup(view);
  markups.set(view.svg_path, request);
  const forget = () => { if (markups.get(view.svg_path) === request) markups.delete(view.svg_path); };
  request.then((markup) => { if (markup === null) forget(); }, forget);
  return request;
}

/** Адрес картинки изделия; `null` — чертежа у модели нет или он не открылся */
export async function flatPicture(item: PictureItem, sku: SkuItem | null, suppliers: readonly Supplier[]): Promise<string | null> {
  const loaded = await loadFlatsCatalog();
  if (!loaded) return null;
  const { flat } = pickFlat({ sku_code: item.sku_code, flat_id: item.flat_id ?? '', fit: item.fit ?? '' }, sku, loaded.catalog);
  if (!flat) return null;
  const version = item.prints ? itemFlatVersion(item.prints, flat).version : flat.version;
  const view = (flatAtVersion(flat, version) ?? flat).views.find((v) => v.kind === 'front');
  if (!view) return null;
  const hex = garmentHexOf(item, suppliers);
  const key = `${view.svg_path}|${hex}`;
  const markup = urls.has(key) ? '' : await markupOf(view);
  if (markup === null) return null;
  // Пока файл ехал, ту же картинку могла собрать соседняя плитка
  const url = urls.get(key) ?? URL.createObjectURL(new Blob([recolorGarment(markup, hex)], { type: 'image/svg+xml' }));
  urls.set(key, url);
  return url;
}

registerAppReset(() => {
  urls.forEach((url) => URL.revokeObjectURL(url));
  urls.clear();
  markups.clear();
});
