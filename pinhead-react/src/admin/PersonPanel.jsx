import { useState } from 'react';
import { emailError } from '../components/auth/authForm';
import { useErpStore } from '../erp/store/useErpStore';
import { assignableRoles, canManageProfile, profileLockReason } from '../erp/utils/profileAccess';
import { useAuthStore } from '../store/useAuthStore';
import { confirm, confirmThreeWay, confirmWithInput } from '../store/useConfirmStore';
import { toast } from '../store/useToastStore';
import { Drawer } from '../ui/Drawer';
import { Icon } from '../ui/Icon';
import { useMenu } from '../ui/useMenu';
import kit from '../ui/kit.module.css';
import ui from '../ui/theme.module.css';
import { accessLabel, draftChanges, isWaiting, withRole } from './accessModel';
import { NewPassword } from './NewPassword';
import { AccessFields, Field, JobFields, NoAccess, Warn } from './parts';
import { closeAccess, savePerson } from './savePerson';
import styles from './Admin.module.css';

/** Новичку-менеджеру заказы включаются сразу, ничего не нажимая */
const startDraft = (p) => (isWaiting(p) ? withRole(p, p.role, true) : p);

/**
 * Панель сотрудника. `person` — живая строка списка: после частичной неудачи в ней уже
 * записанное, а в `draft` остаётся набранное. `canEdit` — смотрит администратор: роль, имя
 * и должность сервер принимает только от него, директору остаются отметки заказов.
 */
export function PersonPanel({ person, departments, canLaunch, canEdit, mark, onDeleted, onClose }) {
  const me = useAuthStore((s) => s.user);
  const [start, setStart] = useState(() => startDraft(person));
  const [draft, setDraft] = useState(start);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [jobOpen, setJobOpen] = useState(false);
  const [password, setPassword] = useState(false);

  const waiting = isWaiting(person);
  const off = !person.active;
  const managed = canEdit && (person.nologin || canManageProfile(me, person));
  const lock = canEdit ? profileLockReason(me, person) : 'Роль, имя и\u00a0должность меняет администратор.';
  const changed = draftChanges(person, draft).length > 0;
  const dirty = draftChanges(waiting ? start : person, draft).length > 0;
  const change = (next) => { setDraft(next); setErrors({}); };

  const run = async (action) => {
    setBusy(true);
    try {
      return await action();
    } finally {
      setBusy(false);
    }
  };

  const save = async (close, approve = false) => {
    if (busy || (!approve && !changed)) return;
    const found = {
      ...(!draft.name.trim() && { name: 'Укажите имя' }),
      ...(!person.nologin && draft.email !== person.email && emailError(draft.email) && { email: draft.email.trim() ? 'Проверьте адрес почты' : 'Укажите почту' }),
    };
    setErrors(found);
    if (Object.keys(found).length) return;
    if (person.role === 'admin' && draft.role !== 'admin') {
      const ok = await confirm({
        title: 'Снять права администратора?',
        message: `${person.name} больше не сможет управлять сотрудниками и правами.`,
        confirmLabel: 'Снять',
        variant: 'danger',
      });
      if (!ok) return;
    }
    if (!(await run(() => savePerson(person, draft, { approve, mark })))) return;
    if (person.me) void useAuthStore.getState().refreshProfile();
    toast.success(approve ? `${draft.name.trim()}: доступ открыт` : 'Сохранено');
    close(true);
  };

  const guard = async (close) => {
    if (!dirty) return true;
    const answer = await confirmThreeWay({
      title: 'Сохранить изменения?',
      message: 'Вы поменяли данные и не сохранили их.',
      cancelLabel: 'Вернуться',
      extraLabel: 'Не сохранять',
      confirmLabel: waiting ? 'Открыть доступ' : 'Сохранить',
    });
    if (answer === 'confirm') void save(close, waiting);
    return answer === 'extra';
  };

  const disable = async (close) => {
    if (await run(() => closeAccess(person))) close(true);
  };
  const restore = async (close) => {
    const { updateEmployee, updateProfile } = useErpStore.getState();
    const ok = await run(() => (person.nologin ? updateEmployee(person.id, { active: true }) : updateProfile(person.id, { active: true })));
    if (!ok) return;
    toast.success(person.nologin ? 'Возвращён в\u00a0список' : 'Возвращён. Теперь откройте доступ');
    if (person.nologin) { close(true); return; }
    const next = startDraft({ ...person, active: true, approved: false });
    setStart(next);
    setDraft(next);
  };
  const remove = async (close) => {
    const { ok, value } = await confirmWithInput({
      title: `Удалить ${person.name} навсегда?`,
      message: 'Учётная запись исчезнет, вернуть её нельзя. В истории заказов останется имя. Чтобы просто закрыть вход, выберите «Отключить». Для подтверждения впишите почту сотрудника.',
      confirmLabel: 'Удалить навсегда',
      variant: 'danger',
      prompt: { label: person.email, required: true },
    });
    if (!ok) return;
    if (value.trim().toLowerCase() !== person.email.trim().toLowerCase()) {
      toast.error('Почта не\u00a0совпала, никого не\u00a0удалили');
      return;
    }
    if (!(await run(() => useErpStore.getState().deleteUserAccount(person.id)))) return;
    await close(true);
    onDeleted(person.id);
  };

  const items = !managed || person.me || waiting ? [] : [
    ...(off || person.nologin ? [] : [{ icon: 'lock', label: 'Задать новый пароль', run: () => setPassword(true) }]),
    ...(off ? [] : [{ icon: 'power', label: 'Отключить', run: disable }]),
    ...(person.nologin ? [] : [{ icon: 'trash', label: 'Удалить навсегда', danger: true, run: remove }]),
  ];

  const foot = (close) => {
    if (off) {
      return (
        <>
          <button type="button" className={ui.btn} onClick={close}>Закрыть</button>
          {managed && <button type="button" className={`${ui.btn} ${ui.primary}`} disabled={busy} onClick={() => restore(close)}><Icon name="undo" />Вернуть</button>}
        </>
      );
    }
    if (waiting) {
      return managed ? (
        <>
          <button type="button" className={ui.btn} disabled={busy} onClick={() => disable(close)}>Отклонить</button>
          <button type="button" className={`${ui.btn} ${ui.primary}`} disabled={busy} onClick={() => save(close, true)}>{busy ? 'Открываем…' : 'Открыть доступ'}</button>
        </>
      ) : <button type="button" className={ui.btn} onClick={close}>Закрыть</button>;
    }
    return (
      <>
        <button type="button" className={ui.btn} disabled={busy} onClick={close}>Отмена</button>
        <button type="button" className={`${ui.btn} ${ui.primary}`} disabled={busy} aria-disabled={!changed || undefined} onClick={() => save(close)}>{busy ? 'Сохраняем…' : 'Сохранить'}</button>
      </>
    );
  };

  const readOnly = off || !managed;
  return (
    <>
      <Drawer
        narrow form title={person.name} sub={person.email || (person.nologin ? 'Не\u00a0входит в\u00a0систему' : undefined)}
        actions={(close) => items.length > 0 && <MoreMenu items={items} close={close} />}
        locked={busy} guard={guard} onClose={onClose} foot={foot}
      >
        {off && (
          <Warn icon="power" title="Сотрудник отключён">
            {person.nologin ? 'В\u00a0списках цеха его нет, пока не\u00a0вернёте.' : 'Войти он не\u00a0может. После возврата снова нужно открыть доступ.'}
          </Warn>
        )}
        {!off && !person.nologin && !accessLabel(draft) && <NoAccess />}
        {!person.nologin && (
          <AccessFields
            draft={draft} onChange={change} fresh={waiting} canLaunch={canLaunch} canSetJob={managed}
            roles={assignableRoles(me, person.role)} disabled={off || (waiting && !managed)}
            lockRole={off ? '' : person.me && managed ? 'Свою роль менять нельзя.' : lock}
          />
        )}
        <section className={styles.sect}>
          <h3>{person.nologin ? 'Сотрудник' : 'Имя и\u00a0вход'}</h3>
          <div className={kit.fields}>
            <Field label="Имя" value={draft.name} error={errors.name} disabled={readOnly} maxLength={80} onChange={(e) => change({ ...draft, name: e.target.value })} />
            {person.nologin
              ? <Field label="Заметка" value={draft.notes} disabled={readOnly} onChange={(e) => change({ ...draft, notes: e.target.value })} />
              : <Field label="Почта для входа" type="email" autoComplete="off" value={draft.email} error={errors.email} disabled={readOnly || person.is_super} onChange={(e) => change({ ...draft, email: e.target.value })} />}
          </div>
        </section>
        <JobFields draft={draft} onChange={change} departments={departments} disabled={off || !canEdit} flat={person.nologin} open={jobOpen} onToggle={() => setJobOpen(!jobOpen)} />
      </Drawer>
      {password && <NewPassword person={person} onClose={() => setPassword(false)} />}
    </>
  );
}

function MoreMenu({ items, close }) {
  const { open, setOpen, rootRef } = useMenu();
  return (
    <div ref={rootRef} className={styles.more}>
      <button type="button" className={kit.iconBtn} aria-label="Ещё" title="Ещё" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}><Icon name="more" /></button>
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
