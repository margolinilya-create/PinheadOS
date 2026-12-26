/** Факты заказа для карточки доски и строки списка — только из строки списка и справочников */
import { mockupSrc } from '../../../components/steps/garment/garmentMockup';
import type { SkuItem } from '../../../types/catalog';
import { pluralize } from '../../../utils/i18n';
import { skuGarmentType } from '../../../utils/garmentType';
import { sanitizeHex } from '../../../utils/sanitizeHex';
import type { SalesListItem, SalesOrderListRow } from '../../api/salesOrders';
import { dueDay } from '../../model/dueDate';
import { paletteHex, type TextileCatalogs } from '../../model/garmentTextile';
import { itemColor, itemQty } from '../../workplace/itemSummary';
import { daysLeft, stageOf } from '../salesListFilter';
import type { Readiness } from './useDraftReadiness';

export interface OrderCatalogs extends TextileCatalogs {
  skuCatalog: readonly SkuItem[];
}

/** Цвет силуэта, когда цвета ткани нет в палитре — нейтральный серый, как в заказе */
const NEUTRAL_HEX = '#d9d9d9';
/** Сколько дней до срока карточка предупреждает о нём */
const DUE_SOON_DAYS = 3;

/** Силуэт изделия в цвете ткани; без модели каталога силуэта нет */
export function itemPicture(item: Pick<SalesListItem, 'sku_code' | 'fabric_code' | 'size_grid'>, catalogs: OrderCatalogs): string {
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

/** «17 окт»; год — только у далекого дня */
export const fmtDay = (d: string | null): string => (d && dueDay(d, 'short')) || '—';

export interface ReadyCell { pct: number; text: string }

/**
 * Готовность строки списка: черновик — чек-лист «Итога», отправленный его уже прошел, сданный закончен.
 * В производстве — `null`: готовность там считают цеха, а раздел скрыт.
 */
export function readyCell(row: Pick<SalesOrderListRow, 'status'>, ready: Readiness | undefined): ReadyCell | null {
  if (row.status === 'done') return { pct: 100, text: 'заказ сдан' };
  if (row.status === 'ready_to_launch') return { pct: 100, text: 'все заполнено, ждет запуска' };
  if (row.status !== 'draft' || !ready) return null;
  // Вниз: 100 % — только когда не осталось ни одного пункта
  return { pct: Math.floor((ready.done / ready.total) * 100), text: `готово ${ready.done} из ${ready.total}` };
}

export interface DueText { text: string; tone: '' | 'late' | 'over' }

export function dueText(row: SalesOrderListRow): DueText {
  if (stageOf(row.status) === 'done') return { text: 'сдан', tone: '' };
  const left = daysLeft(row);
  if (left === null || !row.due_date) return { text: 'без\u00a0срока', tone: '' };
  if (left < 0) return { text: `просрочен на\u00a0${-left}\u00a0${pluralize(-left, 'день', 'дня', 'дней')}`, tone: 'over' };
  return { text: `до\u00a0${dueDay(row.due_date, 'short')}`, tone: left <= DUE_SOON_DAYS ? 'late' : '' };
}
