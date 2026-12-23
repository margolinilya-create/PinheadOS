/**
 * Фильтры списка заказов v4: поиск по клиенту и номеру, этап, менеджер, оплата,
 * срок, сортировка. Всё живёт в адресе (`?q=&status=&mine=1&mgr=&pay=&due=&sort=due`): пресет
 * «К запуску» (веха 6+7, К22) — ссылка `/sales?status=ready_to_launch&sort=due`.
 */
import type { SalesOrderListRow } from '../api/salesOrders';
import type { PaidKind, SalesOrderStatus } from '../model/types';
import { diffDays, factoryToday } from '../../utils/date';

/**
 * Этапы доски — колонки слева направо. Статусы согласования и отмены своей
 * колонки не имеют: переходов в них нет, но заказ с таким статусом не пропадает.
 */
export const STAGES = [
  { key: 'draft', label: 'Черновики', statuses: ['draft', 'price_review', 'quoted'] },
  { key: 'ready_to_launch', label: 'К запуску', statuses: ['ready_to_launch'] },
  { key: 'production', label: 'В производстве', statuses: ['production', 'cancel_requested'] },
  { key: 'done', label: 'Сданы', statuses: ['done', 'archived'] },
] as const satisfies readonly { key: SalesOrderStatus; label: string; statuses: readonly SalesOrderStatus[] }[];

export type StageKey = (typeof STAGES)[number]['key'];

export const stageOf = (status: SalesOrderStatus): StageKey =>
  STAGES.find((s) => (s.statuses as readonly string[]).includes(status))?.key ?? 'draft';

export type PayState = 'none' | PaidKind | 'override';

export const PAY_LABELS: Record<PayState, string> = {
  none: 'Оплата не\u00a0отмечена',
  p30: 'Предоплата 30\u00a0%',
  prepaid: 'Предоплата',
  p70: 'Предоплата 70\u00a0%',
  full: 'Оплачен',
  post: 'Постоплата',
  override: 'Без\u00a0оплаты (разрешено)',
};

export function payState(row: SalesOrderListRow): PayState {
  if (row.paid_kind) return row.paid_kind;
  return row.paid_override_reason ? 'override' : 'none';
}

export type DueFilter = 'late' | 'week' | 'none';

export const DUE_LABELS: Record<DueFilter, string> = {
  late: 'Просрочен',
  week: 'Сдать за\u00a07\u00a0дней',
  none: 'Без\u00a0срока',
};

/** Дней до срока сдачи (минус — просрочен); срока нет или заказ сдан — null */
export function daysLeft(row: SalesOrderListRow, today = factoryToday()): number | null {
  return row.due_date && stageOf(row.status) !== 'done' ? diffDays(today, row.due_date.slice(0, 10)) : null;
}

function dueMatches(row: SalesOrderListRow, due: DueFilter): boolean {
  if (due === 'none') return !row.due_date && stageOf(row.status) !== 'done';
  const left = daysLeft(row);
  if (left === null) return false;
  return due === 'late' ? left < 0 : left >= 0 && left <= 7;
}

/** `updated` — сначала недавно изменённые (как отдаёт база); `due` — по сроку, без срока в конце */
export type SalesListSort = 'due' | 'updated';

export interface SalesListFilter {
  query: string;
  /** Пусто — любой статус */
  status: string;
  /** Только заказы, заведённые мной (у руководства) */
  mine: boolean;
  /** «Менеджер» шапки заказа (у руководства) */
  manager: string;
  pay: PayState | '';
  due: DueFilter | '';
  /** Порядок строк; нет — `updated` */
  sort?: SalesListSort;
}

export const EMPTY_FILTER: SalesListFilter = { query: '', status: '', mine: false, manager: '', pay: '', due: '', sort: 'updated' };

/** Статусы, которые можно выбрать адресом; прочее значение — «любой» */
const STATUSES: readonly SalesOrderStatus[] = [
  'draft', 'price_review', 'quoted', 'ready_to_launch', 'production', 'done', 'cancel_requested', 'archived',
];

/** Фильтр из адреса. «Мои» — только у руководства (у продавца список и так свой) */
export function filterFromParams(params: URLSearchParams, lead: boolean): SalesListFilter {
  const status = params.get('status') ?? '';
  const pay = params.get('pay') ?? '';
  const due = params.get('due') ?? '';
  return {
    query: params.get('q') ?? '',
    status: (STATUSES as readonly string[]).includes(status) ? status : '',
    mine: lead && params.get('mine') === '1',
    manager: lead ? params.get('mgr') ?? '' : '',
    pay: Object.hasOwn(PAY_LABELS, pay) ? pay as PayState : '',
    due: Object.hasOwn(DUE_LABELS, due) ? due as DueFilter : '',
    sort: params.get('sort') === 'due' ? 'due' : 'updated',
  };
}

const norm = (s: string | null | undefined) => (s ?? '').toLocaleLowerCase('ru-RU').replace(/ё/g, 'е').trim();

/** Номер без префикса и ведущих нулей: «PH-0102», «0102» и «102» находят одно */
const digits = (s: string) => s.replace(/\D/g, '').replace(/^0+/, '');

function matches(row: SalesOrderListRow, query: string): boolean {
  const q = norm(query);
  if (!q) return true;
  if (norm(row.customer).includes(q) || norm(row.order_number).includes(q)) return true;
  const qd = digits(q);
  return qd !== '' && digits(row.order_number ?? '').includes(qd);
}

/** Сравнение строк ISO */
const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** Новая копия в порядке `sort`; при равном сроке — недавно изменённые выше */
export function sortSalesList(rows: SalesOrderListRow[], sort: SalesListSort): SalesOrderListRow[] {
  const byUpdated = (a: SalesOrderListRow, b: SalesOrderListRow) => cmp(b.updated_at ?? '', a.updated_at ?? '');
  if (sort === 'updated') return [...rows].sort(byUpdated);
  return [...rows].sort((a, b) => {
    const da = a.due_date ?? '';
    const db = b.due_date ?? '';
    if (!da !== !db) return da ? -1 : 1;
    return cmp(da, db) || byUpdated(a, b);
  });
}

export function filterSalesList(rows: SalesOrderListRow[], f: SalesListFilter, uid: string | null): SalesOrderListRow[] {
  const hit = rows.filter((r) => (!f.status || (stageOf(r.status) === f.status) || r.status === f.status)
    && (!f.mine || (uid !== null && r.created_by === uid))
    && (!f.manager || r.manager_name === f.manager)
    && (!f.pay || payState(r) === f.pay)
    && (!f.due || dueMatches(r, f.due))
    && matches(r, f.query));
  return f.sort === 'due' ? sortSalesList(hit, 'due') : hit;
}

/** Сортировка фильтром не считается: «Сбросить фильтры» её не требует */
export const isFiltered = (f: SalesListFilter): boolean => !!(f.query.trim() || f.status || f.mine || f.manager || f.pay || f.due);
