import type { ClientError, OldOrder } from './journalApi';

const NBSP = '\u00a0';
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** Строки по ключу; порядок групп — по первой строке */
export function groupBy<T>(rows: T[], keyOf: (row: T) => string): [string, T[]][] {
  const groups = new Map<string, T[]>();
  for (const row of rows) groups.set(keyOf(row), [...(groups.get(keyOf(row)) ?? []), row]);
  return [...groups];
}

/** «Сегодня», «Вчера», «21 декабря»; у прошлых лет — с годом */
export function dayName(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const ago = Math.round((startOfDay(now) - startOfDay(d)) / 86_400_000);
  if (ago === 0) return 'Сегодня';
  if (ago === 1) return 'Вчера';
  const year = d.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' as const };
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', ...year }).replaceAll(' ', NBSP);
}
export const timeOf = (iso: string) => new Date(iso).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
export const whenOf = (iso: string) => `${dayName(iso)}, ${timeOf(iso)}`;
export const dateOf = (iso: string) => new Date(iso).toLocaleDateString('ru-RU');

/** Виды отчёта (`lib/errorReport`) */
export const SOURCE_LABELS: Record<string, string> = {
  render: 'Экран упал',
  window: 'Ошибка скрипта',
  promise: 'Необработанный запрос',
  'erp-supabase': 'Отказ базы',
};
export const sourceLabel = (source: string) => SOURCE_LABELS[source] ?? source;

export interface ErrorGroup { key: string; source: string; message: string; cases: ClientError[]; people: number }

/** Одинаковые вид и текст — одна строка. Порядок и время — по последнему случаю */
export function groupErrors(rows: ClientError[]): ErrorGroup[] {
  return groupBy(rows, (r) => `${r.source}|${r.message}`).map(([key, cases]) => ({
    key, cases, source: cases[0].source, message: cases[0].message,
    people: new Set(cases.map((c) => c.profile?.name).filter(Boolean)).size,
  }));
}

const BROWSERS: [RegExp, string][] = [[/YaBrowser/, 'Яндекс Браузер'], [/Edg\//, 'Edge'], [/Firefox|FxiOS/, 'Firefox'], [/Chrome|CriOS/, 'Chrome'], [/Safari/, 'Safari']];
const SYSTEMS: [RegExp, string][] = [[/iPhone/, 'iPhone'], [/iPad/, 'iPad'], [/Android/, 'Android'], [/Windows/, 'Windows'], [/Mac OS/, 'macOS']];

/** «Chrome, macOS» из строки браузера; незнакомая — пусто */
export const browserOf = (agent: string) => [BROWSERS, SYSTEMS]
  .map((list) => list.find(([mark]) => mark.test(agent))?.[1])
  .filter(Boolean)
  .join(', ');

/** Адрес без своего домена */
export const screenOf = (url: string) => (url.startsWith(location.origin) ? url.slice(location.origin.length) : url);

/** Случай целиком — разработчику */
export const errorText = (e: ClientError) => [
  `${sourceLabel(e.source)}: ${e.message}`,
  `Когда: ${dateOf(e.created_at)}, ${timeOf(e.created_at)}`,
  `У кого: ${e.profile?.name || 'без профиля'}`,
  e.url && `Экран: ${e.url}`,
  e.release && `Сборка: ${e.release}`,
  e.user_agent && `Браузер: ${e.user_agent}`,
  e.stack && `\n${e.stack}`,
].filter(Boolean).join('\n');

const VALUES = {
  number: (o: OldOrder) => o.order_number ?? '',
  client: (o: OldOrder) => o.name ?? '',
  qty: (o: OldOrder) => o.total_qty,
  sum: (o: OldOrder) => o.total_sum,
  date: (o: OldOrder) => o.created_at,
};
export type SortKey = keyof typeof VALUES;

/** `sort` — «sum-desc»; пусто или незнакомое — как пришло: сначала новые */
export function sortOrders(orders: OldOrder[], sort: string): OldOrder[] {
  const [key, dir] = sort.split('-');
  if (!(key in VALUES)) return orders;
  const value = VALUES[key as SortKey];
  const sign = dir === 'desc' ? -1 : 1;
  return [...orders].sort((a, b) => {
    const [x, y] = [value(a), value(b)];
    return sign * (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'ru'));
  });
}

/** По возрастанию, по убыванию, без сортировки */
export const nextSort = (sort: string, key: SortKey) => ({ [`${key}-asc`]: `${key}-desc`, [`${key}-desc`]: '' })[sort] ?? `${key}-asc`;

export function findOrders(orders: OldOrder[], query: string, status: string): OldOrder[] {
  const q = query.trim().toLowerCase();
  return orders.filter((o) => (!status || o.status === status) && `${o.order_number ?? ''} ${o.name ?? ''}`.toLowerCase().includes(q));
}
