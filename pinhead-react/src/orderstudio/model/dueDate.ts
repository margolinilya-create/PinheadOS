/** Срок сдачи заказа: год с опечаткой и подпись дня */
import { diffDays, factoryToday, parseDateLocal } from '../../utils/date';

/** Раньше этого года заказов в системе нет: год недописан («0026») или набран с ошибкой */
const FIRST_YEAR = 2020;
/** На сколько лет вперёд срок ещё похож на правду */
const YEARS_AHEAD = 2;
/** Ближе этого «4 марта» читается без года однозначно */
const CLEAR_DAYS = 300;

const thisYear = (): number => Number(factoryToday().slice(0, 4));

/** Последний допустимый день — граница календаря у поля */
export const dueMax = (): string => `${thisYear() + YEARS_AHEAD}-12-31`;

export function dueYearWrong(due: string | null | undefined): boolean {
  const year = parseDateLocal(due)?.getFullYear();
  return year !== undefined && (year < FIRST_YEAR || year > thisYear() + YEARS_AHEAD);
}

export const DUE_YEAR_TEXT = 'Проверьте год в\u00a0сроке сдачи';

export const dueError = (due: string): string => (dueYearWrong(due) ? DUE_YEAR_TEXT : '');

/** «4 марта» или «4 мар»; год — только у далёкого срока */
export function dueDay(due: string, month: 'long' | 'short'): string {
  const date = parseDateLocal(due);
  if (!date) return '';
  const day = date.toLocaleDateString('ru-RU', { day: 'numeric', month }).replace('.', '');
  const clear = Math.abs(diffDays(factoryToday(), due.slice(0, 10))) < CLEAR_DAYS;
  return (clear ? day : `${day} ${date.getFullYear()}`).replaceAll(' ', '\u00a0');
}
