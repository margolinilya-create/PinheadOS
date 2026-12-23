import { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useAuthStore } from '../../store/useAuthStore';
import { validatePassword } from '../../utils/validate';
import ui from '../../ui/theme.module.css';
import { AuthError, AuthForm, AuthHead, AuthLayout, PasswordField } from './AuthLayout';
import { focusFirstError } from './authForm';

/**
 * Новый пароль по ссылке из письма.
 *
 * Ссылка восстановления не «открывает форму» — она ВХОДИТ человека: Supabase
 * выдаёт сессию и присылает `PASSWORD_RECOVERY`. Поэтому экран поднимается
 * в `App` ПЕРЕД проверкой пользователя и перекрывает оболочку: иначе человек
 * оказался бы просто внутри, так и не задав пароль, и в следующий раз снова
 * пришёл бы за ссылкой — с тем же результатом.
 */
export default function NewPasswordScreen() {
  const { completePasswordReset, savingPassword, error } = useAuthStore(
    useShallow((s) => ({
      completePasswordReset: s.completePasswordReset,
      savingPassword: s.savingPassword,
      error: s.error,
    })),
  );

  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [errors, setErrors] = useState({});

  const onSubmit = async (e) => {
    e.preventDefault();
    const checked = validatePassword(password);
    const found = {
      ...(!checked.valid && { password: checked.error }),
      ...(checked.valid && password !== repeat && { repeat: 'Пароли не\u00a0совпадают' }),
    };
    setErrors(found);
    focusFirstError(e.currentTarget, found);
    if (Object.keys(found).length === 0) await completePasswordReset(password);
  };

  return (
    <AuthLayout>
      <AuthHead title="Новый пароль" />
      <AuthError>{error}</AuthError>
      <AuthForm onSubmit={onSubmit}>
        <PasswordField
          id="new-password" name="password" label="Новый пароль" value={password} error={errors.password}
          hint="Не короче 6&nbsp;символов" onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" autoFocus
        />
        <PasswordField
          id="new-password-repeat" name="repeat" label="Повторите пароль" value={repeat} error={errors.repeat}
          onChange={(e) => setRepeat(e.target.value)} autoComplete="new-password"
        />
        <button type="submit" className={`${ui.btn} ${ui.primary}`} disabled={savingPassword}>
          {savingPassword ? 'Сохраняем...' : 'Сохранить и войти'}
        </button>
      </AuthForm>
    </AuthLayout>
  );
}
