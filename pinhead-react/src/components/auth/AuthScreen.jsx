import { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useAuthStore } from '../../store/useAuthStore';
import { Seg } from '../../ui/kit';
import ui from '../../ui/theme.module.css';
import { AuthError, AuthForm, AuthHead, AuthLayout, AuthMessage, PasswordField, TextField } from './AuthLayout';
import { checkAccount, emailError, focusFirstError } from './authForm';
import styles from './AuthLayout.module.css';

const TABS = [{ value: 'login', label: 'Вход' }, { value: 'register', label: 'Регистрация' }];

export default function AuthScreen() {
  const [tab, setTab] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [errors, setErrors] = useState({});
  const {
    login, register, error, loading, clearError,
    awaitingEmailConfirm, resendConfirmation, resendingConfirm, clearEmailConfirm,
    requestPasswordReset, sendingReset, resetSentTo, clearPasswordReset,
  } = useAuthStore(
    useShallow((s) => ({
      login: s.login, register: s.register, error: s.error, loading: s.loading, clearError: s.clearError,
      awaitingEmailConfirm: s.awaitingEmailConfirm,
      resendConfirmation: s.resendConfirmation,
      resendingConfirm: s.resendingConfirm,
      clearEmailConfirm: s.clearEmailConfirm,
      requestPasswordReset: s.requestPasswordReset,
      sendingReset: s.sendingReset,
      resetSentTo: s.resetSentTo,
      clearPasswordReset: s.clearPasswordReset,
    })),
  );

  const switchTab = (next) => {
    setTab(next);
    setErrors({});
    clearError();
  };

  /** Ошибки — под полями, фокус — в первое из них; `true` — можно отправлять */
  const accept = (form, found) => {
    setErrors(found);
    focusFirstError(form, found);
    return Object.keys(found).length === 0;
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    const found = {
      ...(emailError(email) && { email: emailError(email) }),
      ...(!password && { password: 'Введите пароль' }),
    };
    if (accept(e.currentTarget, found)) await login(email, password);
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    if (!accept(e.currentTarget, checkAccount({ name, email, password }))) return;
    const outcome = await register(name, email, password);
    // 'confirm_email' — экран подтверждения адреса поднимает стор (он же нужен
    // и при входе в неподтверждённый аккаунт), 'failed' — причина уже в `error`.
    if (outcome === 'signed_in') setTab('pending');
  };

  const handleForgot = (e) => {
    const wrong = !email ? 'Введите email — на\u00a0него уйдёт ссылка' : emailError(email);
    if (accept(e.currentTarget.form, wrong ? { email: wrong } : {})) requestPasswordReset(email);
  };

  // Экран, а не сообщение внизу: человек уходит в почту и, вернувшись, должен видеть, куда ушло письмо
  if (resetSentTo) {
    return (
      <AuthLayout>
        <AuthMessage
          icon="mail"
          title="Ссылка отправлена"
          error={error}
          actions={<button type="button" className={ui.btn} onClick={clearPasswordReset}>Вернуться ко входу</button>}
        >
          <p>Письмо со&nbsp;ссылкой на&nbsp;смену пароля ушло на&nbsp;адрес <strong>{resetSentTo}</strong></p>
          <p>Откройте ссылку из&nbsp;письма и&nbsp;задайте новый пароль. Письма нет&nbsp;— проверьте папку «Спам».</p>
        </AuthMessage>
      </AuthLayout>
    );
  }

  // Поднимается и после регистрации, и при входе в аккаунт, адрес которого не подтверждён
  if (awaitingEmailConfirm) {
    const backToLogin = () => {
      clearEmailConfirm();
      setTab('login');
    };
    return (
      <AuthLayout>
        <AuthMessage
          icon="mail"
          title="Подтвердите адрес почты"
          error={error}
          actions={(
            <>
              <button type="button" className={`${ui.btn} ${ui.primary}`} onClick={() => resendConfirmation()} disabled={resendingConfirm}>
                {resendingConfirm ? 'Отправляем...' : 'Отправить письмо повторно'}
              </button>
              <button type="button" className={ui.btn} onClick={backToLogin}>Вернуться ко входу</button>
            </>
          )}
        >
          <p>Мы&nbsp;отправили письмо со&nbsp;ссылкой на&nbsp;адрес <strong>{awaitingEmailConfirm}</strong></p>
          <p>Откройте ссылку из&nbsp;письма&nbsp;— только после этого можно войти. Письма нет&nbsp;— проверьте папку «Спам».</p>
        </AuthMessage>
      </AuthLayout>
    );
  }

  if (tab === 'pending') {
    return (
      <AuthLayout>
        <AuthMessage icon="clock" title="Ожидание подтверждения">
          <p>Ваша заявка отправлена. Администратор подтвердит доступ в&nbsp;ближайшее время.</p>
        </AuthMessage>
      </AuthLayout>
    );
  }

  const emailField = (id, autoFocus) => (
    <TextField
      id={id} name="email" label="Email" type="email" value={email} error={errors.email} autoFocus={autoFocus}
      onChange={(e) => setEmail(e.target.value)} placeholder="email@example.com" autoComplete="email" maxLength={254}
    />
  );

  return (
    <AuthLayout>
      <AuthHead title={tab === 'login' ? 'Вход' : 'Регистрация'}>
        {tab === 'register' && <>Доступ откроет администратор.</>}
      </AuthHead>
      <div className={styles.tabs}>
        <Seg label="Вход или регистрация" value={tab} options={TABS} onChange={switchTab} disabled={loading} />
      </div>
      <AuthError>{error}</AuthError>

      {tab === 'login' ? (
        <AuthForm key="login" onSubmit={handleLogin}>
          {emailField('auth-login-email', true)}
          <PasswordField
            id="auth-login-password" name="password" label="Пароль" value={password} error={errors.password}
            onChange={(e) => setPassword(e.target.value)} autoComplete="current-password"
          />
          <button type="submit" className={`${ui.btn} ${ui.primary}`} disabled={loading}>
            {loading ? 'Вход...' : 'Войти'}
          </button>
          <button type="button" className={styles.linkBtn} disabled={sendingReset} onClick={handleForgot}>
            {sendingReset ? 'Отправляем...' : 'Забыли пароль?'}
          </button>
        </AuthForm>
      ) : (
        <AuthForm key="register" onSubmit={handleRegister}>
          <TextField
            id="auth-reg-name" name="name" label="Имя и фамилия" value={name} error={errors.name} autoFocus
            onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={100}
          />
          {emailField('auth-reg-email', false)}
          <PasswordField
            id="auth-reg-password" name="password" label="Пароль" value={password} error={errors.password}
            hint="Не короче 6&nbsp;символов" onChange={(e) => setPassword(e.target.value)} autoComplete="new-password"
          />
          <button type="submit" className={`${ui.btn} ${ui.primary}`} disabled={loading}>
            {loading ? 'Регистрация...' : 'Зарегистрироваться'}
          </button>
        </AuthForm>
      )}
    </AuthLayout>
  );
}
