import { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { EMPLOYEE_ROLE_LABELS, ERP_PERMISSION_LABELS } from '../erp/types';
import { useErpStore } from '../erp/store/useErpStore';
import { isAllowed } from '../erp/utils/permissions';
import { useAuthStore } from '../store/useAuthStore';
import { confirm } from '../store/useConfirmStore';
import { toast, useToastStore } from '../store/useToastStore';
import { typograph } from '../utils/typograph';
import { Icon } from '../ui/Icon';
import { Empty, PageSkeleton, Seg, Select } from '../ui/kit';
import kit from '../ui/kit.module.css';
import ui from '../ui/theme.module.css';
import shared from '../orderstudio/admin/admin.module.css';
import { changesToStandard, EDITABLE_JOBS, isChanged, LAUNCH_PERMISSIONS, launchLosers, peopleWithJob, PERMISSION_GROUPS } from './rightsModel';
import styles from './Admin.module.css';

const label = (p) => typograph(ERP_PERMISSION_LABELS[p] ?? p);
const names = (people) => people.map((p) => p.name).join(', ');
const cannot = (people) => `Запускать заказы в производство больше не ${people.length > 1 ? 'смогут' : 'сможет'}: ${names(people)}.`;
const when = (at) => new Date(at).toLocaleString('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

/** Вкладка «Права»: что разрешает каждая должность. Меняется сразу, каждое изменение можно вернуть */
export function Rights({ people, canEdit, onOpen }) {
  const { matrix, trail, loaded, error, load } = useErpStore(useShallow((s) => ({
    matrix: s.permissionMatrix, trail: s.permissionTrail, loaded: s.permissionsLoaded, error: s.permissionsError, load: s.loadPermissions,
  })));
  const [by, setBy] = useState('job');
  const [last, setLast] = useState({});

  if (error) {
    // Стандартный набор вместо настоящего здесь обманул бы: по нему решают, что человеку уже разрешено
    return (
      <div className={kit.card}>
        <Empty alert title="Права не загрузились" text="Проверьте связь и попробуйте ещё раз."><button type="button" className={ui.btn} onClick={load}>Загрузить снова</button></Empty>
      </div>
    );
  }
  if (!loaded) return <PageSkeleton />;

  const write = async (role, permission, allowed) => {
    const ok = await useErpStore.getState().setRolePermission(role, permission, allowed);
    if (ok) setLast((prev) => ({ ...prev, [role]: { permission, allowed, updated_at: new Date().toISOString(), updated_by: useAuthStore.getState().user?.id } }));
    return ok;
  };
  const writeAll = async (role, patch) => {
    for (const { permission, allowed } of patch) if (!(await write(role, permission, allowed))) return false;
    return true;
  };

  const flip = async (role, permission, allowed) => {
    const losers = launchLosers(people, matrix, role, [{ permission, allowed }]);
    if (losers.length && !(await confirm({
      title: 'Выключить право?', message: cannot(losers), confirmLabel: 'Выключить', variant: 'danger',
    }))) return;
    if (!(await write(role, permission, allowed))) return;
    useToastStore.getState().offer(
      `${EMPLOYEE_ROLE_LABELS[role]}: ${allowed ? 'включено' : 'выключено'} «${label(permission)}»`,
      { label: 'Вернуть', run: () => void write(role, permission, !allowed) },
    );
  };

  const reset = async (role) => {
    const patch = changesToStandard(matrix, role);
    const losers = launchLosers(people, matrix, role, patch);
    const list = (allowed) => patch.filter((p) => p.allowed === allowed).map((p) => `«${ERP_PERMISSION_LABELS[p.permission]}»`).join(', ');
    const ok = await confirm({
      title: 'Вернуть стандартные права?',
      message: [
        `Должность «${EMPLOYEE_ROLE_LABELS[role]}».`,
        list(true) && `Включится: ${list(true)}.`,
        list(false) && `Выключится: ${list(false)}.`,
        losers.length > 0 && cannot(losers),
      ].filter(Boolean).join(' '),
      confirmLabel: 'Вернуть',
      variant: losers.length ? 'danger' : 'default',
    });
    if (ok && await writeAll(role, patch)) toast.success('Стандартные права вернулись');
  };

  const row = (role, permission, title, sub) => (
    <label key={`${role}:${permission}`} className={styles.perm}>
      <span>{title}{sub && <small>{sub}</small>}</span>
      {isChanged(matrix, role, permission) && <span className={ui.badge}>Изменено</span>}
      <input
        type="checkbox" role="switch" className={`${shared.switch} ${styles.switch}`} disabled={!canEdit}
        checked={isAllowed(matrix, role, permission)} onChange={(e) => flip(role, permission, e.target.checked)}
      />
    </label>
  );

  return (
    <>
      <div className={styles.bar}>
        <Seg label="Как показать права" value={by} onChange={setBy} options={[{ value: 'job', label: 'По\u00a0должности' }, { value: 'permission', label: 'Кому что можно' }]} />
        <p className={kit.muted}>{canEdit ? 'Меняются сразу, каждое изменение можно вернуть.' : 'Права меняет администратор.'}</p>
      </div>
      {by === 'job'
        ? <ByJob people={people} matrix={matrix} trail={trail} last={last} row={row} canEdit={canEdit} onReset={reset} onOpen={onOpen} />
        : <ByPermission people={people} matrix={matrix} row={row} />}
      <p className={`${kit.muted} ${styles.foot}`}>У&nbsp;директора и&nbsp;админа есть все права, у&nbsp;сотрудника без должности нет никаких. Это не&nbsp;меняется.</p>
    </>
  );
}

function ByJob({ people, matrix, trail, last, row, canEdit, onReset, onOpen }) {
  const used = EDITABLE_JOBS.filter((r) => peopleWithJob(people, r).length > 0);
  const free = EDITABLE_JOBS.filter((r) => !used.includes(r));
  const [role, setRole] = useState(used[0] ?? free[0]);
  const men = peopleWithJob(people, role);
  const change = last[role] ?? trail.find((t) => t.role === role);
  const item = (r) => {
    const count = peopleWithJob(people, r).length;
    return (
      <button key={r} type="button" aria-pressed={r === role} onClick={() => setRole(r)}>
        {EMPLOYEE_ROLE_LABELS[r]}{count > 0 && <small>{count}&nbsp;чел.</small>}
      </button>
    );
  };

  return (
    <div className={styles.columns}>
      <nav className={`${kit.card} ${styles.aside}`} aria-label="Должности">
        {used.map(item)}
        {free.length > 0 && <p>Никому не&nbsp;назначены</p>}
        {free.map(item)}
      </nav>
      <label className={`${kit.field} ${styles.pick}`}>
        Должность
        <Select value={role} onChange={(e) => setRole(e.target.value)}>
          {[...used, ...free].map((r) => <option key={r} value={r}>{EMPLOYEE_ROLE_LABELS[r]}</option>)}
        </Select>
      </label>
      <div className={`${kit.card} ${kit.block}`}>
        <div className={styles.rightsHead}>
          <div>
            <h2>{EMPLOYEE_ROLE_LABELS[role]}</h2>
            {men.length > 0 ? (
              <div className={styles.men}>{men.map((p) => <button key={p.id} type="button" className={`${ui.btn} ${ui.sm}`} onClick={() => onOpen(p.id)}>{p.name}</button>)}</div>
            ) : <p className={kit.muted}>Никому не&nbsp;назначена</p>}
            {change && (
              <p className={kit.muted}>
                Последнее изменение: {people.find((p) => p.id === change.updated_by)?.name ?? 'неизвестно кто'}, {when(change.updated_at)}, {change.allowed ? 'включено' : 'выключено'} «{label(change.permission)}»
              </p>
            )}
          </div>
          {canEdit && changesToStandard(matrix, role).length > 0 && (
            <button type="button" className={`${ui.btn} ${ui.sm}`} onClick={() => onReset(role)}><Icon name="undo" />Вернуть стандартные</button>
          )}
        </div>
        {PERMISSION_GROUPS.map((g, i) => (
          <section key={g.title}>
            {i === 1 && <p className={kit.note}>Раздел «Производство» пока закрыт. Права ниже пригодятся, когда он&nbsp;откроется.</p>}
            <h3 className={styles.permTitle}>{typograph(g.title)}</h3>
            {i === 0 && <p className={kit.hint}>Нужны оба, чтобы запускать заказы в&nbsp;производство.</p>}
            {g.items.map((p) => row(role, p, label(p)))}
          </section>
        ))}
      </div>
    </div>
  );
}

function ByPermission({ people, matrix, row }) {
  const [permission, setPermission] = useState(LAUNCH_PERMISSIONS[0]);
  // Порядок считается при выборе права: строка не должна прыгать из-под пальца после переключения
  const sorted = (p) => {
    const rank = (r) => (isAllowed(matrix, r, p) ? 0 : 2) + (peopleWithJob(people, r).length ? 0 : 1);
    return [...EDITABLE_JOBS].sort((a, b) => rank(a) - rank(b));
  };
  const [order, setOrder] = useState(() => sorted(permission));
  const pick = (p) => { setPermission(p); setOrder(sorted(p)); };

  return (
    <div className={styles.columns}>
      <nav className={`${kit.card} ${styles.aside}`} aria-label="Права">
        {PERMISSION_GROUPS.map((g) => (
          <div key={g.title} role="group" aria-label={g.title}>
            <p>{typograph(g.title)}</p>
            {g.items.map((p) => <button key={p} type="button" aria-pressed={p === permission} onClick={() => pick(p)}>{label(p)}</button>)}
          </div>
        ))}
      </nav>
      <label className={`${kit.field} ${styles.pick}`}>
        Право
        <Select value={permission} onChange={(e) => pick(e.target.value)}>
          {PERMISSION_GROUPS.map((g) => (
            <optgroup key={g.title} label={g.title}>{g.items.map((p) => <option key={p} value={p}>{ERP_PERMISSION_LABELS[p]}</option>)}</optgroup>
          ))}
        </Select>
      </label>
      <div className={`${kit.card} ${kit.block}`}>
        <div className={styles.rightsHead}>
          <div>
            <h2>{label(permission)}</h2>
            <p className={kit.muted}>{LAUNCH_PERMISSIONS.includes(permission) ? 'Без этого права заказ в\u00a0производство не\u00a0запустить.' : 'Пригодится, когда откроется раздел «Производство».'}</p>
          </div>
        </div>
        <div>{order.map((r) => row(r, permission, EMPLOYEE_ROLE_LABELS[r], names(peopleWithJob(people, r))))}</div>
      </div>
    </div>
  );
}
