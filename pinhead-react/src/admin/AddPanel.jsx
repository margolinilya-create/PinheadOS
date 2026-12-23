import { useState } from 'react';
import { emailError } from '../components/auth/authForm';
import { ROLE_LABELS } from '../data/roles';
import { inviteUrl } from '../erp/utils/invite';
import { useErpStore } from '../erp/store/useErpStore';
import { assignableRoles } from '../erp/utils/profileAccess';
import { setSalesStaff } from '../orderstudio/api/salesStaff';
import { useAuthStore } from '../store/useAuthStore';
import { confirm } from '../store/useConfirmStore';
import { toast } from '../store/useToastStore';
import { validatePassword } from '../utils/validate';
import { Drawer } from '../ui/Drawer';
import { Icon } from '../ui/Icon';
import { Seg, Select } from '../ui/kit';
import kit from '../ui/kit.module.css';
import ui from '../ui/theme.module.css';
import { accessLabel, dayLabel, isBoss, withRole } from './accessModel';
import { PASSWORD_SHORT, PasswordField } from './NewPassword';
import { copyText } from './copyText';
import { AccessFields, Field, JobFields, NoAccess, Warn } from './parts';
import styles from './Admin.module.css';

const MODES = [
  { value: 'link', label: 'По\u00a0ссылке', hint: 'Человек откроет ссылку и\u00a0сам придумает пароль.' },
  { value: 'password', label: 'С\u00a0паролем', hint: 'Вы задаёте почту и\u00a0пароль, человек сразу может войти.' },
  { value: 'nologin', label: 'Без входа', hint: 'Для работников цеха, которые не\u00a0заходят в\u00a0систему.' },
];
const EMPTY = { name: '', email: '', password: '', notes: '', hours: '72', role: 'manager', sales: false, ms: false, er: null, dept: '' };
const START = withRole(EMPTY, EMPTY.role, true);

/** Новый сотрудник тремя способами. С паролем и без входа заводит только администратор (`canEdit`) */
export function AddPanel({ people, departments, canLaunch, canEdit, reloadStaff, onClose }) {
  const me = useAuthStore((s) => s.user);
  const [mode, setMode] = useState('link');
  const [draft, setDraft] = useState(START);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [jobOpen, setJobOpen] = useState(false);
  const [done, setDone] = useState(null);

  const link = mode === 'link';
  const nologin = mode === 'nologin';
  const modes = canEdit ? MODES : MODES.slice(0, 1);
  // Работник без входа почти всегда из цеха; у остальных должность не угадываем
  const er = draft.er ?? (nologin ? 'worker' : 'pending');
  const change = (next) => { setDraft(next); setErrors({}); };
  const text = (key) => ({ value: draft[key], error: errors[key], onChange: (e) => change({ ...draft, [key]: e.target.value }) });

  const check = () => {
    const email = draft.email.trim();
    const badEmail = !email ? (mode === 'password' ? 'Укажите почту' : '') : emailError(email) ? 'Проверьте адрес почты'
      : people.some((p) => p.email.toLowerCase() === email.toLowerCase()) ? 'Сотрудник с\u00a0такой почтой уже есть' : '';
    return {
      ...(!draft.name.trim() && { name: 'Укажите имя' }),
      ...(!nologin && badEmail && { email: badEmail }),
      ...(mode === 'password' && !validatePassword(draft.password).valid && { password: PASSWORD_SHORT }),
    };
  };

  const createLogin = async (name) => {
    const erp = useErpStore.getState();
    const email = draft.email.trim().toLowerCase();
    const ok = await erp.createUserAccount({
      name, email, password: draft.password, profile_role: draft.role, employee_role: er, department_id: draft.dept || null,
    });
    if (!ok) return;
    // Отметки ставятся отдельно: их хранит профиль, который только что завёл сервер
    const id = useErpStore.getState().profilesList.find((p) => p.email?.toLowerCase() === email)?.id;
    const marks = isBoss(draft.role) ? [] : ['sales', 'ms'].filter((kind) => draft[kind] && !(kind === 'sales' && draft.role === 'rop'));
    let marked = marks.length === 0 || Boolean(id);
    for (const kind of marks) marked = marked && await setSalesStaff(id, kind, true);
    await reloadStaff();
    setDone({ email, password: draft.password, marked });
  };

  const create = async (close) => {
    if (busy) return;
    const found = check();
    setErrors(found);
    if (Object.keys(found).length) return;
    const erp = useErpStore.getState();
    const name = draft.name.trim();
    setBusy(true);
    try {
      if (link) {
        const invite = await erp.createInvite({
          profile_role: draft.role, employee_role: er, department_id: draft.dept || null, email: draft.email, note: name, expiresInHours: Number(draft.hours),
        });
        if (invite) setDone({ invite, url: inviteUrl(invite.code) });
      } else if (nologin) {
        const row = await erp.createEmployee({ full_name: name, role: er, department_id: draft.dept || null, notes: draft.notes.trim() || null });
        if (row) { toast.success('Сотрудник добавлен'); close(true); }
      } else {
        await createLogin(name);
      }
    } finally {
      setBusy(false);
    }
  };

  const guard = async () => {
    const filled = draft.name || draft.email || draft.password || draft.notes;
    return Boolean(done) || !filled || confirm({
      title: 'Закрыть форму?', message: 'Введённые данные не сохранятся.', confirmLabel: 'Закрыть', cancelLabel: 'Продолжить',
    });
  };

  const copyResult = () => copyText(
    done.url ?? `Адрес: ${window.location.origin}\nПочта: ${done.email}\nПароль: ${done.password}`,
    () => toast.success(done.url ? 'Ссылка скопирована' : 'Данные скопированы'),
    () => toast.error('Браузер не\u00a0дал скопировать. Выделите текст и\u00a0скопируйте вручную'),
  );

  if (done) {
    const facts = done.url
      ? [['Для кого', [done.invite.note, done.invite.email].filter(Boolean).join(', ')], ['Роль', ROLE_LABELS[done.invite.profile_role]], ['Действует до', dayLabel(done.invite.expires_at)]]
      : [['Адрес', window.location.host], ['Почта', done.email], ['Пароль', done.password]];
    return (
      <Drawer
        key="done" narrow form title={done.url ? 'Ссылка готова' : 'Сотрудник добавлен'} onClose={onClose}
        foot={(close) => (
          <>
            <button type="button" className={ui.btn} onClick={close}>Готово</button>
            <button type="button" className={`${ui.btn} ${ui.primary}`} onClick={copyResult}><Icon name="copy" />{done.url ? 'Скопировать ссылку' : 'Скопировать данные'}</button>
          </>
        )}
      >
        <section className={styles.sect}>
          {done.url && <Field label="Ссылка" readOnly value={done.url} onFocus={(e) => e.target.select()} />}
          <dl className={styles.facts}>{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
          <p className={kit.hint}>
            {done.url
              ? <>Отправьте ссылку сотруднику. Она сработает один раз, пароль он&nbsp;придумает сам.</>
              : <>Передайте эти данные сотруднику. Пароль потом не&nbsp;посмотреть, можно только задать новый.</>}
          </p>
          {done.url && !accessLabel({ role: done.invite.profile_role, sales: false, ms: false }) && <LinkNote />}
          {done.marked === false && <Warn title="Доступ к&nbsp;заказам не&nbsp;включился">Сотрудник создан. Откройте его в&nbsp;списке и&nbsp;включите работу с&nbsp;заказами ещё раз.</Warn>}
        </section>
      </Drawer>
    );
  }

  return (
    <Drawer
      key="form" narrow form title="Новый сотрудник" locked={busy} guard={guard} onClose={onClose}
      foot={(close) => (
        <>
          <button type="button" className={ui.btn} disabled={busy} onClick={close}>Отмена</button>
          <button type="button" className={`${ui.btn} ${ui.primary}`} disabled={busy} onClick={() => create(close)}>{busy ? 'Создаём…' : link ? 'Создать ссылку' : 'Добавить'}</button>
        </>
      )}
    >
      <section className={styles.sect}>
        {modes.length > 1 && <Seg label="Как добавить" value={mode} options={modes} onChange={(m) => { setMode(m); setErrors({}); }} />}
        <p className={kit.hint}>{MODES.find((m) => m.value === mode).hint}</p>
        <div className={kit.fields}>
          <Field label="Имя" maxLength={80} {...text('name')} />
          {link && (
            <label className={kit.field}>
              Ссылка действует
              <Select value={draft.hours} onChange={(e) => change({ ...draft, hours: e.target.value })}>
                <option value="24">Сутки</option><option value="72">3&nbsp;дня</option><option value="168">Неделю</option>
              </Select>
            </label>
          )}
          {mode === 'password' && <Field label="Почта для входа" type="email" autoComplete="off" {...text('email')} />}
          {nologin && <Field label="Заметка, необязательно" {...text('notes')} />}
        </div>
        {link && (
          <>
            <Field label="Почта, необязательно" type="email" autoComplete="off" {...text('email')} />
            <p className={kit.hint}>Если указать почту, зарегистрироваться можно будет только с&nbsp;неё.</p>
          </>
        )}
        {mode === 'password' && <PasswordField value={draft.password} error={errors.password} onChange={(password) => change({ ...draft, password })} />}
      </section>
      {!nologin && (
        <AccessFields draft={{ ...draft, er }} onChange={(next) => change({ ...next, er: next.er === er ? draft.er : next.er })} fresh marks={!link} canLaunch={canLaunch} roles={assignableRoles(me)} />
      )}
      {mode === 'password' && !accessLabel(draft) && <NoAccess />}
      {link && !accessLabel({ ...draft, sales: false, ms: false }) && <LinkNote />}
      <JobFields draft={{ ...draft, er }} onChange={change} departments={departments} flat={nologin} open={jobOpen} onToggle={() => setJobOpen(!jobOpen)} />
    </Drawer>
  );
}

/** Ссылка не хранит отметок «Ведёт заказы» и «Запускает»: их включают в панели, когда человек появится в списке */
const LinkNote = () => (
  <p className={`${kit.note} ${styles.linkNote}`}>Заказы включите после регистрации: человек появится в&nbsp;списке с&nbsp;меткой «Нет доступа».</p>
);
