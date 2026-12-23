import { DEFAULT_PERMISSIONS, isAllowed, resolveErpRole } from '../erp/utils/permissions';
import { ERP_PERMISSIONS } from '../erp/permissionKeys';
import type { PermissionMatrix } from '../erp/utils/permissions';
import type { EmployeeRole, ErpPermission } from '../erp/types';
import { cannotLaunch, type CanLaunch, type Person } from './accessModel';

/** Оба права проверяет `order_v4_launch_check` */
export const LAUNCH_PERMISSIONS: ErpPermission[] = ['order.manage', 'tz.manage'];

const GROUPS: { title: string; items: ErpPermission[] }[] = [
  { title: 'Действует сейчас', items: LAUNCH_PERMISSIONS },
  { title: 'Работа цеха', items: ['stage.take', 'stage.progress', 'stage.complete', 'stage.block', 'stage.defect'] },
  { title: 'Заказы в производстве', items: ['stage.priority', 'stage.move_department', 'files.manage', 'biz_task.manage'] },
  { title: 'Снабжение и склад', items: ['material.receive', 'warehouse.manage'] },
  { title: 'Планирование', items: ['plan.manage', 'plan.fact'] },
  { title: 'Каталог моделей', items: ['sku.view', 'sku.edit', 'sku.publish', 'sku.archive'] },
  { title: 'Деньги и отчёты', items: ['economics.view', 'analytics.view'] },
  { title: 'Настройка и аварийные действия', items: ['catalog.edit', 'experimental.manage', 'staff.invite', 'bypass.manage', 'stage.force_complete'] },
];
/** Новое право, которое забыли разложить, видно здесь, а не теряется */
const rest = ERP_PERMISSIONS.filter((p) => !GROUPS.some((g) => g.items.includes(p)));
export const PERMISSION_GROUPS = rest.length ? [...GROUPS, { title: 'Прочее', items: rest }] : GROUPS;

export const JOB_ORDER: EmployeeRole[] = [
  'director', 'production_head', 'dispatcher', 'manager', 'technologist', 'foreman', 'worker', 'dtf', 'silkscreen',
  'embroidery', 'designer', 'purchaser', 'storekeeper', 'hr', 'pending',
];
/** У директора есть всё, без должности — ничего: эти два набора не правят */
export const EDITABLE_JOBS = JOB_ORDER.filter((r) => r !== 'director' && r !== 'pending');

export const launchCheck = (matrix: PermissionMatrix | null): CanLaunch =>
  (role) => LAUNCH_PERMISSIONS.every((p) => isAllowed(matrix, role, p));

const isStandard = (role: EmployeeRole, p: ErpPermission): boolean => DEFAULT_PERMISSIONS[role].includes(p);

export const isChanged = (matrix: PermissionMatrix | null, role: EmployeeRole, p: ErpPermission): boolean =>
  isAllowed(matrix, role, p) !== isStandard(role, p);

/** Права должности, которые отличаются от стандартных, и какими станут */
export const changesToStandard = (matrix: PermissionMatrix | null, role: EmployeeRole): { permission: ErpPermission; allowed: boolean }[] =>
  ERP_PERMISSIONS.filter((p) => isChanged(matrix, role, p)).map((p) => ({ permission: p, allowed: isStandard(role, p) }));

/** Кто перестанет запускать заказы, если у должности станут такие права */
export function launchLosers(
  people: Person[], matrix: PermissionMatrix | null, role: EmployeeRole, patch: { permission: ErpPermission; allowed: boolean }[],
): Person[] {
  const next: PermissionMatrix = {
    ...matrix, [role]: { ...matrix?.[role], ...Object.fromEntries(patch.map((p) => [p.permission, p.allowed])) },
  };
  return people.filter((p) => p.active && p.approved && !p.nologin && resolveErpRole(p.role, p.er) === role
    && !cannotLaunch(p, launchCheck(matrix)) && cannotLaunch(p, launchCheck(next)));
}

/** Люди с этой должностью; запасная должность по роли не считается — её никто не назначал */
export const peopleWithJob = (people: Person[], role: EmployeeRole): Person[] => people.filter((p) => p.active && p.er === role);
