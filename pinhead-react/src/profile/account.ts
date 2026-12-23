import { ROLE_LABELS } from '../data/roles';
import { useAuthStore } from '../store/useAuthStore';
import { confirm } from '../store/useConfirmStore';
import type { User } from '../types/auth';

const LEAD_ROLES = ['admin', 'director', 'rop'];

/** Кем человек работает: руководству — роль, остальным — что им включено */
export function roleCaption(user: User | null | undefined): string {
  if (!user) return '';
  if (user.is_super) return 'Супер-админ';
  const role = ROLE_LABELS[user.role as keyof typeof ROLE_LABELS] ?? user.role ?? '';
  if (LEAD_ROLES.includes(user.role)) return role;
  if (user.is_ms) return 'Менеджер сопровождения';
  return user.is_sales ? 'Менеджер продаж' : role;
}

/** Выход переспрашивает: промах пальцем стоил бы сессии и набранного в формах */
export async function askLogout(): Promise<void> {
  const ok = await confirm({
    title: 'Выйти из системы?',
    message: 'Несохранённые правки в открытых формах будут потеряны.',
    confirmLabel: 'Выйти',
  });
  if (ok) void useAuthStore.getState().logout();
}
