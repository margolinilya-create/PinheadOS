import type { ErpPermission } from '../erp/types';

export interface AdminPart {
  /** Значение `?tab=`: прежние ссылки на вкладки старой админки продолжают работать */
  id: string;
  label: string;
  needs: ErpPermission;
  onlyWhenLegacy?: boolean;
}

export interface AdminSection { id: string; label: string; parts: AdminPart[] }

export const ADMIN_SECTIONS: AdminSection[] = [
  { id: 'people', label: 'Люди', parts: [{ id: 'users', label: 'Люди', needs: 'staff.invite' }] },
  { id: 'rights', label: 'Права', parts: [{ id: 'roles', label: 'Права', needs: 'staff.invite' }] },
  {
    id: 'production', label: 'Производство', parts: [
      { id: 'depts', label: 'Участки', needs: 'catalog.edit' },
      { id: 'capacity', label: 'Мощность', needs: 'plan.manage' },
      { id: 'dicts', label: 'Справочники', needs: 'catalog.edit' },
      { id: 'bypass', label: 'Проверки', needs: 'bypass.manage' },
      { id: 'analytics', label: 'Аналитика', needs: 'analytics.view' },
      { id: 'sku', label: 'Модели', needs: 'sku.view' },
      { id: 'legacy', label: 'Подряд без маршрута', needs: 'order.manage', onlyWhenLegacy: true },
    ],
  },
  {
    id: 'journal', label: 'Журнал', parts: [
      { id: 'errors', label: 'Ошибки', needs: 'staff.invite' },
      { id: 'access', label: 'Кто менял доступ', needs: 'staff.invite' },
      { id: 'studio', label: 'Старые заказы', needs: 'order.manage' },
    ],
  },
];

/** Вкладки, на которые есть право; пустые разделы не показываются */
export function visibleSections(can: (p: ErpPermission) => boolean, hasLegacy: boolean): AdminSection[] {
  return ADMIN_SECTIONS
    .map((s) => ({ ...s, parts: s.parts.filter((p) => can(p.needs) && (!p.onlyWhenLegacy || hasLegacy)) }))
    .filter((s) => s.parts.length > 0);
}

/** Раздел и вкладка по адресу; незнакомая или закрытая — первая доступная */
export function resolveTab(sections: AdminSection[], tab: string | null): { section: AdminSection; part: AdminPart } | null {
  const found = sections.flatMap((section) => section.parts.map((part) => ({ section, part })));
  return found.find((f) => f.part.id === tab) ?? found[0] ?? null;
}
