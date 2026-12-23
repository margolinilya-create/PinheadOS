import { describe, expect, it } from 'vitest';
import { DEFAULT_PERMISSIONS } from '../erp/utils/permissions';
import { ERP_PERMISSIONS } from '../erp/permissionKeys';
import { resolveTab, visibleSections } from './adminTabs';
import { buildPeople, cannotLaunch, draftChanges, inviteEnd, personFlag, withLaunch, withRole, type Person } from './accessModel';
import { changesToStandard, launchCheck, launchLosers, PERMISSION_GROUPS } from './rightsModel';
import type { ErpInvite } from '../erp/types';

const person = (patch: Partial<Person>): Person => ({
  id: 'p', employeeId: null, name: 'Олег', email: 'oleg@pinhead.ru', role: 'manager', is_super: false, me: false, nologin: false,
  active: true, approved: true, sales: false, ms: false, er: null, dept: '', notes: '', ...patch,
});
const standard = launchCheck(null);

describe('люди и доступ', () => {
  it('директору, которому сервер отдаёт только свой профиль, остальных добавляет список продаж', () => {
    const people = buildPeople({
      profiles: [{ id: 'd', name: 'Директор', email: 'd@x.ru', role: 'director', approved: true, active: true }],
      employees: [],
      staff: [
        { id: 'd', name: 'Директор', email: 'd@x.ru', role: 'director', approved: true, active: true, is_sales: false, is_ms: false },
        { id: 'm', name: 'Мария', email: 'm@x.ru', role: 'manager', approved: true, active: true, is_sales: true, is_ms: false },
      ],
      meId: 'd',
    });
    expect(people.map((p) => [p.name, p.me, p.sales])).toEqual([['Директор', true, false], ['Мария', false, true]]);
  });

  it('метка — только у исключений', () => {
    expect(personFlag(person({ sales: true }), standard)).toBeNull();
    expect(personFlag(person({}), standard)?.text).toBe('Нет доступа');
    expect(personFlag(person({ ms: true, er: 'worker' }), standard)?.text).toBe('Не может запускать');
    // Менеджер без строки сотрудника получает запасную должность, и сервер запуск разрешает
    expect(personFlag(person({ ms: true }), standard)).toBeNull();
  });

  it('«Запускает» ставит должность только на пустое место, снятие возвращает прежнюю', () => {
    const on = withLaunch(person({ er: 'pending' }), true, standard, true);
    expect([on.ms, on.er]).toEqual([true, 'manager']);
    expect(draftChanges(person({ er: 'pending' }), withLaunch(on, false, standard, true))).toEqual([]);
    expect(withLaunch(person({ er: 'worker' }), true, standard, true).er).toBe('worker');
    expect(withLaunch(person({ er: 'pending' }), true, standard, false).er).toBe('pending');
  });

  it('новому менеджеру заказы включаются сами и снимаются вместе с ролью', () => {
    const manager = withRole(person({ role: 'designer' }), 'manager', true);
    expect(manager.sales).toBe(true);
    expect(withRole(manager, 'designer', true).sales).toBe(false);
    expect(withRole(person({ role: 'designer' }), 'manager', false).sales).toBe(false);
  });

  it('почему ссылка больше не работает', () => {
    const invite = (patch: Partial<ErpInvite>) => ({ expires_at: '2026-12-27T10:00:00Z', used_at: null, revoked_at: null, ...patch }) as ErpInvite;
    const now = Date.parse('2026-12-24T10:00:00Z');
    expect(inviteEnd(invite({}), now)).toBe('');
    expect(inviteEnd(invite({ used_at: '2026-12-24T09:00:00Z' }), now)).toBe('Использована');
    expect(inviteEnd(invite({ revoked_at: '2026-12-24T09:00:00Z' }), now)).toBe('Отозвана');
    expect(inviteEnd(invite({ expires_at: '2026-12-24T10:00:00Z' }), now)).toBe('Срок вышел');
  });
});

describe('права должностей', () => {
  it('каждое право разложено по группам ровно один раз', () => {
    expect(PERMISSION_GROUPS.flatMap((g) => g.items).sort()).toEqual([...ERP_PERMISSIONS].sort());
  });

  it('называет тех, кто перестанет запускать заказы', () => {
    const people = [person({ id: '1', name: 'Ирина', ms: true, er: 'manager' }), person({ id: '2', name: 'Пётр', er: 'manager' }), person({ id: '3', name: 'Админ', role: 'admin', ms: true })];
    expect(launchLosers(people, null, 'manager', [{ permission: 'tz.manage', allowed: false }]).map((p) => p.name)).toEqual(['Ирина']);
    expect(launchLosers(people, null, 'manager', [{ permission: 'plan.fact', allowed: false }])).toEqual([]);
    expect(cannotLaunch(people[0], launchCheck({ manager: { 'tz.manage': false } }))).toBe(true);
  });

  it('стандартные права возвращаются только там, где отличаются', () => {
    expect(changesToStandard(null, 'manager')).toEqual([]);
    expect(DEFAULT_PERMISSIONS.manager).toContain('order.manage');
    expect(changesToStandard({ manager: { 'order.manage': false } }, 'manager')).toEqual([{ permission: 'order.manage', allowed: true }]);
  });
});

describe('вкладки', () => {
  it('прежние ссылки ведут на новое место', () => {
    const all = visibleSections(() => true, true);
    const at = (tab: string | null) => resolveTab(all, tab)?.section.id;
    expect(['users', 'roles', 'depts', 'capacity', 'dicts', 'bypass', 'analytics', 'sku', 'legacy', 'errors', 'studio'].map(at)).toEqual([
      'people', 'rights', 'production', 'production', 'production', 'production', 'production', 'production', 'production', 'journal', 'journal',
    ]);
    expect(at(null)).toBe('people');
    expect(at('нет-такой')).toBe('people');
  });

  it('без права вкладки нет; пустой подряд скрыт', () => {
    const sections = visibleSections((p) => p === 'sku.view' || p === 'order.manage', false);
    expect(sections.map((s) => [s.id, s.parts.map((p) => p.id)])).toEqual([['production', ['sku']], ['journal', ['studio']]]);
  });
});
