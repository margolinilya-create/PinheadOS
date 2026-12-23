import { useState } from 'react';
import { useErpStore } from '../erp/store/useErpStore';
import { validatePassword } from '../utils/validate';
import { Dialog } from '../ui/Drawer';
import kit from '../ui/kit.module.css';
import ui from '../ui/theme.module.css';
import { makePassword } from './accessModel';
import { Field } from './parts';
import styles from './Admin.module.css';

/** Поле пароля с кнопкой «Придумать»: пароль виден, его передают сотруднику */
export function PasswordField({ value, error, onChange, ...input }) {
  return (
    <div className={styles.password}>
      <Field label="Пароль, от 6 знаков" autoComplete="off" spellCheck={false} value={value} error={error} onChange={(e) => onChange(e.target.value)} {...input} />
      <button type="button" className={ui.btn} onClick={() => onChange(makePassword())}>Придумать</button>
    </div>
  );
}

export const PASSWORD_SHORT = 'Не\u00a0меньше 6\u00a0знаков';

/** Новый пароль сотруднику задаёт администратор */
export function NewPassword({ person, onClose }) {
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e, close) => {
    e.preventDefault();
    if (busy) return;
    if (!validatePassword(value).valid) { setError(PASSWORD_SHORT); return; }
    setBusy(true);
    const ok = await useErpStore.getState().setUserPassword(person.id, value);
    setBusy(false);
    if (ok) close(true);
  };

  return (
    <Dialog title="Новый пароль" form locked={busy} onClose={onClose}>
      {(close) => (
        <form className={styles.sect} noValidate onSubmit={(e) => submit(e, close)}>
          <PasswordField autoFocus value={value} error={error} onChange={(v) => { setValue(v); setError(''); }} />
          <p className={kit.hint}>{person.name}: прежний пароль перестанет работать. Запишите новый и&nbsp;передайте сотруднику, потом его не&nbsp;посмотреть.</p>
          <div className={styles.answers}>
            <button type="button" className={ui.btn} disabled={busy} onClick={close}>Отмена</button>
            <button type="submit" className={`${ui.btn} ${ui.primary}`} disabled={busy}>{busy ? 'Сохраняем…' : 'Сохранить'}</button>
          </div>
        </form>
      )}
    </Dialog>
  );
}
