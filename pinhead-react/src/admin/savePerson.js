import { useErpStore } from '../erp/store/useErpStore';
import { setSalesStaff } from '../orderstudio/api/salesStaff';
import { useToastStore } from '../store/useToastStore';
import { draftChanges } from './accessModel';

/**
 * Записывает правки панели. Это до пяти разных запросов: должность, профиль, отметки, почта, подтверждение.
 * Порядок важен: без должности отметка «Запускает» ничего не даёт, а доступ открывается последним.
 * На первом отказе останавливается: записанное уже в списке, и повтор отправит только остаток.
 * Причину отказа показывает сам стор.
 */
export async function savePerson(person, draft, { approve = false, mark }) {
  const erp = useErpStore.getState();
  const changed = new Set(draftChanges(person, draft));
  const name = draft.name.trim();

  const job = {
    ...(changed.has('er') && { role: draft.er ?? 'pending' }),
    ...(changed.has('dept') && { department_id: draft.dept || null }),
    ...(changed.has('notes') && { notes: draft.notes.trim() || null }),
    ...(changed.has('name') && person.employeeId && { full_name: name }),
  };
  if (Object.keys(job).length) {
    const saved = person.employeeId
      ? await erp.updateEmployee(person.employeeId, job)
      : await erp.createEmployee({ full_name: name, profile_id: person.id, role: draft.er ?? 'pending', department_id: draft.dept || null });
    if (!saved) return false;
  }
  if (person.nologin) return true;

  const profile = { ...(changed.has('name') && { name }), ...(changed.has('role') && { role: draft.role }) };
  if (Object.keys(profile).length && !(await erp.updateProfile(person.id, profile))) return false;

  for (const kind of ['sales', 'ms']) {
    if (!changed.has(kind)) continue;
    if (!(await setSalesStaff(person.id, kind, draft[kind]))) return false;
    mark(person.id, { [`is_${kind}`]: draft[kind] });
  }
  if (changed.has('email') && !(await erp.setUserEmail(person.id, draft.email))) return false;
  return !approve || Boolean(await erp.updateProfile(person.id, { approved: true }));
}

/** Закрывает вход; ошибку можно тут же исправить кнопкой в сообщении */
export async function closeAccess(p) {
  const { updateProfile, updateEmployee } = useErpStore.getState();
  const back = p.nologin ? { active: true } : { active: true, approved: p.approved };
  const write = (patch) => (p.nologin ? updateEmployee(p.id, patch) : updateProfile(p.id, patch));
  if (!(await write(p.nologin ? { active: false } : { active: false, approved: false }))) return false;
  const what = p.nologin ? 'отключён' : p.approved ? 'вход закрыт' : 'заявка отклонена';
  useToastStore.getState().offer(`${p.name}: ${what}`, { label: 'Вернуть', run: () => void write(back) });
  return true;
}
