import { ALL_ROLES } from '../../data/roles';

interface Person { id: string; role?: string | null; is_super?: boolean }

/**
 * Зеркало `profiles_super_guard`: администраторов назначает и снимает только
 * супер-администратор, а его самого не меняет никто.
 */
export function canManageProfile(me: Person | null | undefined, p: Person): boolean {
  if (!me) return false;
  if (p.id === me.id) return true;
  if (p.is_super) return false;
  return p.role !== 'admin' || me.is_super === true;
}

/** Роли, которые можно выдать; `current` остаётся в списке, чтобы выбор показал её */
export function assignableRoles(me: Person | null | undefined, current?: string | null): string[] {
  return ALL_ROLES.filter((r) => r !== 'admin' || me?.is_super === true || current === 'admin');
}

/** Почему строка закрыта; пусто — правка доступна */
export function profileLockReason(me: Person | null | undefined, p: Person): string {
  if (canManageProfile(me, p)) return '';
  return p.is_super ? 'Запись супер-администратора изменить нельзя' : 'Администраторами управляет супер-администратор';
}
