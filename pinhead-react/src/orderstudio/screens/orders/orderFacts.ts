/** Факты заказа для карточки доски и строки списка — только из строки списка и справочников */
import { mockupSrc } from '../../../components/steps/garment/garmentMockup';
import type { SkuItem } from '../../../types/catalog';
import { parseDateLocal } from '../../../utils/date';
import { pluralize } from '../../../utils/i18n';
import { skuGarmentType } from '../../../utils/garmentType';
import { sanitizeHex } from '../../../utils/sanitizeHex';
import type { SalesListItem, SalesOrderListRow } from '../../api/salesOrders';
import { paletteHex, type TextileCatalogs } from '../../model/garmentTextile';
import { itemColor, itemQty } from '../../workplace/itemSummary';
import { daysLeft, stageOf } from '../salesListFilter';

export interface OrderCatalogs extends TextileCatalogs {
  skuCatalog: readonly SkuItem[];
}

/** Цвет силуэта, когда цвета ткани нет в палитре — нейтральный серый, как в заказе */
const NEUTRAL_HEX = '#d9d9d9';
/** Сколько дней до срока карточка предупреждает о нём */
const DUE_SOON_DAYS = 3;

/** Силуэт изделия в цвете ткани; без модели каталога силуэта нет */
export function itemPicture(item: SalesListItem, catalogs: OrderCatalogs): string {
  const sku = catalogs.skuCatalog.find((s) => s.code === item.sku_code);
  if (!sku) return '';
  const color = itemColor(item);
  const hex = color ? paletteHex(color, catalogs, item.fabric_code) : null;
  return mockupSrc(skuGarmentType(sku), hex && sanitizeHex(hex) === hex ? hex : NEUTRAL_HEX);
}

export const orderQty = (row: SalesOrderListRow): number => row.order_items.reduce((sum, it) => sum + itemQty(it), 0);

/** «Мария Константинова» → «Мария К.» — в узкой карточке; полное имя — в подсказке */
export function shortName(name: string): string {
  const [first, second] = name.trim().split(/\s+/);
  return second ? `${first}\u00a0${second[0]}.` : first;
}

export const itemsText = (n: number): string => `${n}\u00a0${pluralize(n, 'изделие', 'изделия', 'изделий')}`;

export const fmtDay = (d: string | null): string => parseDateLocal(d)?.toLocaleDateString('ru-RU') ?? '—';

export interface DueText { text: string; tone: '' | 'late' | 'over' }

export function dueText(row: SalesOrderListRow): DueText {
  if (stageOf(row.status) === 'done') return { text: 'сдан', tone: '' };
  const left = daysLeft(row);
  const date = parseDateLocal(row.due_date);
  if (left === null || !date) return { text: 'без\u00a0срока', tone: '' };
  if (left < 0) return { text: `просрочен на\u00a0${-left}\u00a0${pluralize(-left, 'день', 'дня', 'дней')}`, tone: 'over' };
  const day = date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }).replace('.', '').replace(' ', '\u00a0');
  return { text: `до\u00a0${day}`, tone: left <= DUE_SOON_DAYS ? 'late' : '' };
}
