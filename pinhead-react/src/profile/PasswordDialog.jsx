import { useId, useRef, useState } from 'react';
import { focusFirstError } from '../components/auth/authForm';
import { useAuthStore } from '../store/useAuthStore';
import { validatePassword } from '../utils/validate';
import { Dialog } from '../ui/Drawer';
import { Icon } from '../ui/Icon';
import kit from '../ui/kit.module.css';
import ui from '../ui/theme.module.css';
import styles from './dialogs.module.css';

/** Сменить свой пароль: дважды, с возможностью посмотреть набранное */
export function PasswordDialog({ onClose }) {
  const id = useId();
  const form = useRef(null);
  const busy = useAuthStore((s) => s.savingPassword);
  const [values, setValues] = useState({ first: '', second: '' });
  const [errors, setErrors] = useState({});
  const [shown, setShown] = useState(false);

  const submit = async (e, close) => {
    e.preventDefault();
    if (busy) return;
    const found = {
      ...(!validatePassword(values.first).valid && { first: 'Не\u00a0меньше 6\u00a0знаков' }),
      ...(values.first !== values.second && { second: 'Пароли не\u00a0совпадают' }),
    };
    setErrors(found);
    if (Object.keys(found).length) { focusFirstError(form.current, found); return; }
    if (await useAuthStore.getState().completePasswordReset(values.first)) close(true);
    else setErrors({ form: useAuthStore.getState().error ?? 'Не\u00a0удалось сменить пароль' });
  };

  const field = (name, label) => (
    <label className={kit.field}>
      {label}
      <input
        className={kit.input} name={name} type={shown ? 'text' : 'password'} autoComplete="new-password" autoFocus={name === 'first'}
        value={values[name]} aria-invalid={Boolean(errors[name])} aria-describedby={errors[name] ? `${id}-${name}` : undefined}
        onChange={(e) => { setValues({ ...values, [name]: e.target.value }); setErrors({ ...errors, [name]: undefined }); }}
      />
      {errors[name] && <span id={`${id}-${name}`} className={kit.fieldError}>{errors[name]}</span>}
    </label>
  );

  return (
    <Dialog title="Сменить пароль" form locked={busy} onClose={onClose}>
      {(close) => (
        <form ref={form} className={styles.form} noValidate onSubmit={(e) => submit(e, close)}>
          {field('first', 'Новый пароль, от 6 знаков')}
          {field('second', 'Ещё раз')}
          <button type="button" className={`${ui.btn} ${ui.sm} ${styles.start}`} onClick={() => setShown(!shown)}>
            <Icon name={shown ? 'eyeOff' : 'eye'} />{shown ? 'Скрыть пароль' : 'Показать пароль'}
          </button>
          {errors.form && <p role="alert" className={`${kit.note} ${kit.noteErr}`}>{errors.form}</p>}
          <div className={styles.answers}>
            <button type="button" className={ui.btn} disabled={busy} onClick={close}>Отмена</button>
            <button type="submit" className={`${ui.btn} ${ui.primary}`} disabled={busy}>{busy ? 'Сохраняем…' : 'Сохранить'}</button>
          </div>
        </form>
      )}
    </Dialog>
  );
}
