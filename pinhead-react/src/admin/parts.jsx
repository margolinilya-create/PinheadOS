import { useId } from 'react';
import { ROLE_LABELS } from '../data/roles';
import { EMPLOYEE_ROLE_LABELS } from '../erp/types';
import { Icon } from '../ui/Icon';
import { Select } from '../ui/kit';
import kit from '../ui/kit.module.css';
import { useMenu } from '../ui/useMenu';
import shared from '../orderstudio/admin/admin.module.css';
import { cannotLaunch, isBoss, jobSummary, withLaunch, withRole } from './accessModel';
import { EDITABLE_JOBS, JOB_ORDER } from './rightsModel';
import styles from './Admin.module.css';

/** Предупреждение: что не так и что с этим делать */
export function Warn({ icon = 'eyeOff', title, children }) {
  return (
    <div className={styles.warn}>
      <Icon name={icon} />
      <span><b>{title}</b><small>{children}</small></span>
    </div>
  );
}

export const NoAccess = () => (
  <Warn title="Нет доступа">Включите работу с&nbsp;заказами, иначе человек увидит «Разделы закрыты».</Warn>
);

export function Toggle({ title, hint, ...input }) {
  const id = useId();
  return (
    <label className={styles.toggle}>
      <span><b id={id}>{title}</b><small id={`${id}-hint`}>{hint}</small></span>
      <input type="checkbox" role="switch" aria-labelledby={id} aria-describedby={`${id}-hint`} className={`${shared.switch} ${styles.switch}`} {...input} />
    </label>
  );
}

/** Поле с подписью и ошибкой под ним */
export function Field({ label, error, ...input }) {
  const id = useId();
  return (
    <div className={kit.field}>
      <label htmlFor={id}>{label}</label>
      <input id={id} className={kit.input} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined} {...input} />
      {error && <span id={`${id}-error`} className={kit.fieldError}>{error}</span>}
    </div>
  );
}

/**
 * Роль и работа с заказами. `roles` — что можно выдать, `lockRole` — почему роль закрыта.
 * `marks: false` — отметки сейчас поставить нельзя (ссылка-приглашение их не хранит).
 */
export function AccessFields({ draft, onChange, roles, fresh = false, lockRole = '', disabled = false, canSetJob = true, marks = true, canLaunch }) {
  const { role } = draft;
  const fact = isBoss(role) ? 'Видит и\u00a0запускает все заказы' : role === 'rop' ? 'Видит заказы всех менеджеров' : '';
  const stuck = marks && !disabled && cannotLaunch(draft, canLaunch);
  return (
    <section className={styles.sect}>
      <h3>Доступ</h3>
      <label className={kit.field}>
        Роль
        <Select value={role} disabled={disabled || Boolean(lockRole)} onChange={(e) => onChange(withRole(draft, e.target.value, fresh && marks))}>
          {roles.map((r) => <option key={r} value={r}>{draft.is_super ? 'Супер-админ' : ROLE_LABELS[r]}</option>)}
        </Select>
      </label>
      {lockRole && <p className={kit.hint}>{lockRole}</p>}
      {fact && <p className={kit.note}>{fact}</p>}
      {marks && !isBoss(role) && (
        <div className={styles.stack}>
          {role !== 'rop' && (
            <Toggle
              title="Ведёт заказы" hint="Заводит заказы и&nbsp;видит свои" checked={draft.sales} disabled={disabled}
              onChange={(e) => onChange({ ...draft, sales: e.target.checked, auto: false })}
            />
          )}
          <Toggle
            title="Запускает в производство" hint="Видит готовые заказы и&nbsp;запускает их" checked={draft.ms} disabled={disabled}
            onChange={(e) => onChange(withLaunch(draft, e.target.checked, canLaunch, canSetJob))}
          />
        </div>
      )}
      {draft.autoEr && draft.er === 'manager' && (
        <p className={kit.hint}>Должность станет «{EMPLOYEE_ROLE_LABELS.manager}»: без неё сервер не&nbsp;даст запустить заказ.</p>
      )}
      {stuck && (
        <Warn title="Запустить заказ не&nbsp;получится">
          {draft.er && draft.er !== 'pending' ? `У\u00a0должности «${EMPLOYEE_ROLE_LABELS[draft.er]}» нет нужных прав.` : 'Не\u00a0назначена должность.'}
          {' '}Подойдут: {EDITABLE_JOBS.filter(canLaunch).map((r) => EMPLOYEE_ROLE_LABELS[r]).join(', ') || 'никакие, проверьте «Права»'}.
        </Warn>
      )}
    </section>
  );
}

/** Цех и должность: свёрнутой строкой либо сразу открыто (`flat`) */
export function JobFields({ draft, onChange, departments, disabled = false, flat = false, open, onToggle }) {
  const fields = (
    <>
      <p className={kit.hint}>Раздел «Производство» пока закрыт. Можно заполнить заранее.</p>
      <div className={kit.fields}>
        <label className={kit.field}>
          Цех
          <Select value={draft.dept} disabled={disabled} onChange={(e) => onChange({ ...draft, dept: e.target.value })}>
            <option value="">Без цеха</option>
            {departments.filter((d) => d.active || d.id === draft.dept).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </Select>
        </label>
        <label className={kit.field}>
          Должность
          <Select value={draft.er ?? 'pending'} disabled={disabled} onChange={(e) => onChange({ ...draft, er: e.target.value, autoEr: undefined })}>
            {JOB_ORDER.map((r) => <option key={r} value={r}>{r === 'pending' ? 'Не\u00a0назначена' : EMPLOYEE_ROLE_LABELS[r]}</option>)}
          </Select>
        </label>
      </div>
    </>
  );
  if (flat) return <section className={styles.sect}><h3>Цех и&nbsp;должность</h3>{fields}</section>;
  return (
    <section className={styles.sect}>
      <button type="button" className={styles.fold} aria-expanded={open} onClick={onToggle}>
        <span><b>Цех и&nbsp;должность</b><small>{jobSummary(draft.dept, draft.er, departments) || 'Не\u00a0заполнено'}</small></span>
        <Icon name={open ? 'chevronUp' : 'chevronDown'} />
      </button>
      {open && fields}
    </section>
  );
}

/** «Ещё» у крестика панели или у строки: `items` — `[{ icon, label, danger?, run(close) }]`; `name` — чьё меню, если их на экране несколько */
export function MoreMenu({ items, close, name }) {
  const { open, setOpen, rootRef } = useMenu();
  return (
    <div ref={rootRef} className={styles.more}>
      <button type="button" className={kit.iconBtn} aria-label={name ? `Ещё: ${name}` : 'Ещё'} title="Ещё" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}><Icon name="more" /></button>
      {open && (
        <div className={styles.moreMenu} role="menu" aria-label="Ещё">
          {items.map((i) => (
            <button key={i.label} type="button" role="menuitem" className={i.danger ? styles.red : ''} onClick={() => { setOpen(false); rootRef.current.querySelector('[aria-haspopup]').focus(); void i.run(close); }}>
              <Icon name={i.icon} />{i.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
