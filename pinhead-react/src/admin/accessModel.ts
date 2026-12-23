import { ROLE_LABELS } from '../data/roles';
import { resolveErpRole } from '../erp/utils/permissions';
import { EMPLOYEE_ROLE_LABELS } from '../erp/types';
import type { EmployeeRole, ErpDepartment, ErpEmployee, ErpInvite } from '../erp/types';
import type { StaffProfile } from '../erp/store/types';
import type { SalesStaffRow } from '../orderstudio/api/salesStaff';

/** Человек в «Людях»: учётная запись с должностью либо работник цеха без входа */
export interface Person {
  /** id профиля, а без входа — id сотрудника */
  id: string;
  employeeId: string | null;
  name: string;
  email: string;
  role: string;
  is_super: boolean;
  me: boolean;
  nologin: boolean;
  active: boolean;
  approved: boolean;
  sales: boolean;
  ms: boolean;
  /** Должность; null — строки сотрудника нет, и сервер берёт запасную по роли */
  er: EmployeeRole | null;
  dept: string;
  notes: string;
}

/** Может ли должность запускать заказы: обе проверки `order_v4_launch_check` */
export type CanLaunch = (role: EmployeeRole) => boolean;

type Marks = Pick<Person, 'role' | 'sales' | 'ms'>;

const BOSS = ['admin', 'director'];
export const isBoss = (role: string): boolean => BOSS.includes(role);

interface Sources {
  profiles: StaffProfile[];
  employees: ErpEmployee[];
  staff: SalesStaffRow[];
  meId?: string;
}

/**
 * Один список из трёх источников. Чужие профили сервер отдаёт только админу, поэтому
 * директору недостающих людей добавляет `sales_staff_list`.
 */
export function buildPeople({ profiles, employees, staff, meId }: Sources): Person[] {
  const marks = new Map(staff.map((s) => [s.id, s]));
  const jobs = new Map(employees.filter((e) => e.profile_id).map((e) => [e.profile_id, e]));
  const known = new Set(profiles.map((p) => p.id));
  const accounts = [...profiles, ...staff.filter((s) => !known.has(s.id))];
  return [
    ...accounts.map((p): Person => {
      const job = jobs.get(p.id);
      return {
        id: p.id, employeeId: job?.id ?? null, name: p.name || p.email || 'Без имени', email: p.email ?? '',
        role: p.role, is_super: 'is_super' in p && p.is_super === true, me: p.id === meId, nologin: false,
        active: p.active !== false, approved: p.approved === true,
        sales: marks.get(p.id)?.is_sales ?? false, ms: marks.get(p.id)?.is_ms ?? false,
        er: job?.role ?? null, dept: job?.department_id ?? '', notes: job?.notes ?? '',
      };
    }),
    ...employees.filter((e) => !e.profile_id).map((e): Person => ({
      id: e.id, employeeId: e.id, name: e.full_name, email: '', role: '', is_super: false, me: false, nologin: true,
      active: e.active, approved: true, sales: false, ms: false, er: e.role, dept: e.department_id ?? '', notes: e.notes ?? '',
    })),
  ];
}

/** Что человек видит в «Оформлении заказа»; пусто — после входа попадёт на «Разделы закрыты» */
export function accessLabel({ role, sales, ms }: Marks): string {
  if (isBoss(role) || role === 'rop') return 'Все заказы';
  if (sales && ms) return 'Свои заказы и запуск';
  if (sales) return 'Свои заказы';
  return ms ? 'Запуск заказов' : '';
}

export const isWaiting = (p: Person): boolean => p.active && !p.approved;
/** Входит в систему, но не видит ни одного раздела */
export const isBlind = (p: Person): boolean => p.active && p.approved && !p.nologin && !accessLabel(p);

/** Отметка «Запускает» есть, а прав у должности нет: сервер откажет в запуске */
export function cannotLaunch(p: Pick<Person, 'role' | 'ms' | 'er'>, canLaunch: CanLaunch): boolean {
  return p.ms && !isBoss(p.role) && !canLaunch(resolveErpRole(p.role, p.er));
}

export interface Flag { text: string; warn: boolean }

/** Метка в списке — только у исключений */
export function personFlag(p: Person, canLaunch: CanLaunch): Flag | null {
  if (!p.active) return { text: 'Отключён', warn: false };
  if (p.nologin) return { text: 'Без входа', warn: false };
  if (isBlind(p)) return { text: 'Нет доступа', warn: true };
  return p.approved && cannotLaunch(p, canLaunch) ? { text: 'Не может запускать', warn: true } : null;
}

export type PeopleFilter = 'all' | 'none' | 'nologin' | 'off';

const FILTERS: { id: PeopleFilter; label: string; has: (p: Person) => boolean }[] = [
  { id: 'all', label: 'Действующие', has: (p) => p.active && p.approved },
  { id: 'none', label: 'Нет доступа', has: isBlind },
  { id: 'nologin', label: 'Без входа', has: (p) => p.nologin && p.active },
  { id: 'off', label: 'Отключённые', has: (p) => !p.active },
];

/** Пустых фильтров нет, кроме первого */
export function peopleFilters(people: Person[]): { id: PeopleFilter; label: string; count: number }[] {
  return FILTERS.map(({ id, label, has }) => ({ id, label, count: people.filter(has).length }))
    .filter((f) => f.id === 'all' || f.count > 0);
}

export const matches = (query: string, name: string, email?: string | null): boolean =>
  `${name} ${email ?? ''}`.toLowerCase().includes(query.trim().toLowerCase());

/** Сначала те, кому не включили доступ, дальше по алфавиту */
export function filterPeople(people: Person[], filter: PeopleFilter, query: string): Person[] {
  const has = FILTERS.find((f) => f.id === filter)?.has ?? FILTERS[0].has;
  return people
    .filter((p) => has(p) && matches(query, p.name, p.email))
    .sort((a, b) => Number(isBlind(b)) - Number(isBlind(a)) || a.name.localeCompare(b.name, 'ru'));
}

export const roleLabel = (p: Pick<Person, 'role' | 'is_super'>): string =>
  (p.is_super ? 'Супер-админ' : ROLE_LABELS[p.role as keyof typeof ROLE_LABELS] ?? p.role);

export const jobLabel = (er: EmployeeRole | null): string => (er && er !== 'pending' ? EMPLOYEE_ROLE_LABELS[er] : 'Должность не назначена');

/** «Швейный цех, мастер цеха»; аббревиатура (МС, ДТФ) остаётся заглавной */
export function jobSummary(dept: string, er: EmployeeRole | null, departments: Pick<ErpDepartment, 'id' | 'name'>[]): string {
  const place = departments.find((d) => d.id === dept)?.name;
  const job = er && er !== 'pending' ? jobLabel(er) : '';
  const tail = place && job && !/^[А-ЯA-Z]{2}/.test(job) ? job[0].toLowerCase() + job.slice(1) : job;
  return [place, tail].filter(Boolean).join(', ');
}

/** Поля, которые правит панель */
export type PersonDraft = Pick<Person, 'name' | 'email' | 'role' | 'sales' | 'ms' | 'er' | 'dept' | 'notes'>
  & { auto?: boolean; autoEr?: { was: EmployeeRole | null } };

/** Что поменялось; служебные `auto` и `autoEr` не считаются */
export function draftChanges(base: PersonDraft, draft: PersonDraft): (keyof PersonDraft)[] {
  const text = (v: unknown) => (typeof v === 'string' ? v.trim() : v);
  return (['name', 'email', 'role', 'sales', 'ms', 'er', 'dept', 'notes'] as const)
    .filter((k) => text(base[k]) !== text(draft[k]));
}

/** Новому менеджеру заказы включаются сразу; сменили роль — отметка снимается, если её не трогали руками */
export function withRole<T extends PersonDraft>(draft: T, role: string, fresh: boolean): T {
  if (fresh && role === 'manager' && !draft.sales && !draft.ms) return { ...draft, role, sales: true, auto: true };
  return draft.auto && role !== 'manager' ? { ...draft, role, sales: false, auto: false } : { ...draft, role };
}

/** Без должности сервер не даст запустить заказ, поэтому с отметкой ставится «МС». Чужую должность не меняем */
export function withLaunch<T extends PersonDraft>(draft: T, on: boolean, canLaunch: CanLaunch, canSetJob: boolean): T {
  if (!on) return draft.autoEr ? { ...draft, ms: false, er: draft.autoEr.was, autoEr: undefined } : { ...draft, ms: false };
  const next = { ...draft, ms: true };
  const vacant = !draft.er || draft.er === 'pending';
  return canSetJob && vacant && cannotLaunch(next, canLaunch) ? { ...next, er: 'manager', autoEr: { was: draft.er } } : next;
}

const PASSWORD_CHARS = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789';

/** Десять знаков без похожих друг на друга: пароль диктуют голосом */
export function makePassword(): string {
  return [...crypto.getRandomValues(new Uint32Array(10))].map((n) => PASSWORD_CHARS[n % PASSWORD_CHARS.length]).join('');
}

export const inviteName = (i: Pick<ErpInvite, 'note' | 'email'>): string => i.note || i.email || 'Без имени';

/** Почему ссылка больше не работает; пусто — действует */
export function inviteEnd(i: ErpInvite, now: number): string {
  if (i.used_at) return 'Использована';
  if (i.revoked_at) return 'Отозвана';
  return new Date(i.expires_at).getTime() <= now ? 'Срок вышел' : '';
}

/** «27 декабря» */
export const dayLabel = (at: string): string =>
  new Date(at).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' }).replace(' ', '\u00a0');
