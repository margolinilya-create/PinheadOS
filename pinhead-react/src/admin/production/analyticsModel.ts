import type { AnalyticsSeriesRow, AnalyticsSnapshot } from '../../erp/store/types';
import { addDays, diffDays, parseDateLocal } from '../../utils/date';

export type Period = '7' | '30' | 'month' | 'own';
export interface Range { from: string; to: string }
export type Bucket = 'day' | 'week';

export function periodRange(period: Period, own: Range, today: string): Range {
  if (period === 'own') return own;
  if (period === 'month') return { from: `${today.slice(0, 8)}01`, to: today };
  return { from: addDays(today, 1 - Number(period)), to: today };
}

/** Год до 2000 — ещё не допечатанное поле даты: такой запрос не уходит */
export function rangeError({ from, to }: Range): string {
  if (from < '2000' || to < '2000') return 'Укажите обе даты';
  return from > to ? 'Начало позже конца' : '';
}

export const rangeDays = ({ from, to }: Range): number => diffDays(from, to) + 1;

export function dayLabel(iso: string): string {
  return parseDateLocal(iso)?.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' }).replace(' ', '\u00a0') ?? iso;
}

/** Сводка по моделям не принимает изделие, а по цехам — цех: эти строки режутся здесь */
export function cutSnapshot(data: AnalyticsSnapshot, product: string, dept: string): AnalyticsSnapshot {
  return {
    ...data,
    bySku: product ? data.bySku.filter((r) => r.product_type === product) : data.bySku,
    byDept: dept ? data.byDept.filter((r) => r.department_id === dept) : data.byDept,
  };
}

/** Выпуск бывает нулевым при работающем цехе (закрой), поэтому смотрим и на сдачи, и на ткань */
export function hasData({ overview, byDept, fabricBySku }: AnalyticsSnapshot): boolean {
  return Boolean(overview && (overview.released > 0 || overview.fabric_m > 0))
    || fabricBySku.length > 0
    || byDept.some((r) => r.done_qty > 0 || r.defect > 0 || r.rework > 0);
}

/** Столбики: сервер отдаёт только дни и недели с отчётами, пустые между ними — нулевые */
export function columns(series: AnalyticsSeriesRow[], { from, to }: Range, bucket: Bucket): { date: string; released: number }[] {
  const released = new Map(series.map((r) => [r.bucket, r.released]));
  const step = bucket === 'week' ? 7 : 1;
  // Неделя у сервера начинается с понедельника
  const start = bucket === 'week' ? addDays(from, -(((parseDateLocal(from)?.getDay() ?? 1) + 6) % 7)) : from;
  return Array.from({ length: Math.floor(diffDays(start, to) / step) + 1 }, (_, i) => {
    const date = addDays(start, i * step);
    return { date, released: released.get(date) ?? 0 };
  });
}

export const num = (v: number | null | undefined, digits = 1): string =>
  v === null || v === undefined ? '—' : Number(v).toLocaleString('ru-RU', { maximumFractionDigits: digits });
