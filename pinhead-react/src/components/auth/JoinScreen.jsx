import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useShallow } from 'zustand/react/shallow';
import { supabase } from '../../lib/supabase';
import { useAuthStore } from '../../store/useAuthStore';
import { networkFailureMessage } from '../../utils/i18n';
import { EMPLOYEE_ROLE_LABELS } from '../../erp/types';
import kit from '../../ui/kit.module.css';
import ui from '../../ui/theme.module.css';
import { AuthError, AuthForm, AuthHead, AuthLayout, AuthMessage, PasswordField, TextField } from './AuthLayout';
import { checkAccount, focusFirstError } from './authForm';
import styles from './AuthLayout.module.css';

/**
 * Приглашение по ссылке — основной путь появления сотрудника.
 *
 * Прежний порядок был четырёхшаговым: человек регистрируется сам, подтверждает
 * адрес письмом, админ одобряет, админ назначает роль и цех. Письма шлёт
 * встроенный SMTP Supabase (лимит порядка двух в час, у gmail уходит в спам) —
 * из пяти учётных записей проекта самостоятельно регистрировались двое,
 * и застряли ОБА. Теперь админ отдаёт ссылку человеку сам, а роль и цех едут
 * в самом коде: после регистрации человек сразу внутри и сразу со своими
 * правами. Писем в этом пути нет вовсе.
 *
 * Экран лениво подгружается из `App.jsx`: он открывается один раз в жизни
 * сотрудника, и тянуть его (вместе со словарём ролей ERP) во входной чанк
 * ради этого незачем.
 */
export default function JoinScreen() {
  const [params] = useSearchParams();
  const code = params.get('code');

  const { register, error, loading, clearError } = useAuthStore(
    useShallow((s) => ({
      register: s.register, error: s.error, loading: s.loading, clearError: s.clearError,
    })),
  );

  const [invite, setInvite] = useState(null);
  /** null — ещё грузим; 'invalid' — код не действует; строка — сбой запроса */
  const [loadError, setLoadError] = useState(null);
  const [checked, setChecked] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  /** Приглашение выписали на адрес, у которого уже есть учётная запись */
  const [alreadyRegistered, setAlreadyRegistered] = useState(false);

  /**
   * Приглашение показывает серверная функция, а не выборка из таблицы: политика
   * для `anon` открыла бы ВСЕ приглашения разом — RLS не видит фильтр запроса
   * и не может ограничить выдачу одной строкой.
   */
  const loadInvite = useCallback(async () => {
    if (!code) { setChecked(true); setLoadError('invalid'); return; }
    setLoadError(null);
    setChecked(false);
    try {
      const { data, error: rpcError } = await supabase.rpc('erp_invite_preview', { p_code: code });
      if (rpcError) { setLoadError(rpcError.message); return; }
      const row = Array.isArray(data) ? data[0] : data;
      if (!row) { setLoadError('invalid'); return; }
      setInvite(row);
      if (row.email) setEmail(row.email);
    } catch (e) {
      // supabase-js БРОСАЕТ, когда ответа не было вовсе (нет сети, CORS)
      setLoadError(networkFailureMessage(e));
    } finally {
      setChecked(true);
    }
  }, [code]);

  useEffect(() => { loadInvite(); }, [loadInvite]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const found = checkAccount({ name, email, password });
    setErrors(found);
    focusFirstError(e.currentTarget, found);
    if (Object.keys(found).length > 0) return;
    clearError();
    // Дальше показывать нечего: сессия есть, профиль одобрен приглашением —
    // `App` сам отрисует рабочую оболочку.
    const outcome = await register(name, email, password, { inviteCode: code });
    // `signUp` вторую учётку на существующий адрес не создаёт, поэтому ссылка
    // не сработает НИКОГДА — сколько её ни открывай. Человеку нужен вход,
    // а не ещё одна попытка регистрации.
    if (outcome === 'already_registered') setAlreadyRegistered(true);
  };

  // Порядок состояний в проекте: ошибка → загрузка → результат
  if (loadError && loadError !== 'invalid') {
    return (
      <AuthLayout>
        <AuthMessage
          icon="alert"
          title="Не&nbsp;удалось проверить приглашение"
          actions={<button type="button" className={`${ui.btn} ${ui.primary}`} onClick={loadInvite}>Повторить</button>}
        >
          <p>{loadError}</p>
        </AuthMessage>
      </AuthLayout>
    );
  }

  if (!checked) {
    return <AuthLayout><p className={kit.muted} role="status">Проверяем приглашение…</p></AuthLayout>;
  }

  /**
   * Почему код не действует — не дело того, кто его открыл: истёк, отозван,
   * уже использован или выдан на другой адрес. Тупика при этом быть не должно,
   * поэтому рядом обычная регистрация — она осталась запасным путём.
   */
  if (loadError === 'invalid' || !invite) {
    return (
      <AuthLayout>
        <AuthMessage
          icon="link"
          title="Ссылка не&nbsp;действует"
          actions={<a className={ui.btn} href="/">Обычная регистрация</a>}
        >
          <p>Приглашение истекло, уже использовано или&nbsp;отозвано. Попросите администратора выслать новое.</p>
        </AuthMessage>
      </AuthLayout>
    );
  }

  if (alreadyRegistered) {
    return (
      <AuthLayout>
        <AuthMessage
          icon="user"
          title="Такой сотрудник уже заведён"
          actions={<a className={`${ui.btn} ${ui.primary}`} href="/">Перейти ко входу</a>}
        >
          <p>Учётная запись на&nbsp;адрес <strong>{email}</strong> уже есть, второй раз зарегистрировать её нельзя.</p>
          <p>
            Войдите обычным входом. Не&nbsp;помните пароль&nbsp;— там&nbsp;же «Забыли пароль?».
            Если вход отвечает, что доступ закрыт, попросите администратора включить его.
          </p>
        </AuthMessage>
      </AuthLayout>
    );
  }

  const roleLabel = EMPLOYEE_ROLE_LABELS[invite.employee_role] || invite.employee_role;

  return (
    <AuthLayout>
      <AuthHead title="Приглашение" />
      <div className={styles.invite}>
        <b>{roleLabel}</b>
        {invite.department_name && <span>{invite.department_name}</span>}
      </div>
      <AuthError>{error}</AuthError>

      <AuthForm onSubmit={handleSubmit}>
        <TextField
          id="join-name" name="name" label="Имя и фамилия" value={name} error={errors.name} autoFocus
          onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={100}
        />
        {/* Приглашение на конкретный адрес: другой сервер всё равно не примет, поле закрыто */}
        <TextField
          id="join-email" name="email" label="Email" type="email" value={email} error={errors.email}
          hint={invite.email && 'Приглашение выдано на\u00a0этот адрес'} disabled={Boolean(invite.email)}
          onChange={(e) => setEmail(e.target.value)} placeholder="email@example.com" autoComplete="email" maxLength={254}
        />
        <PasswordField
          id="join-password" name="password" label="Пароль" value={password} error={errors.password}
          hint="Не короче 6&nbsp;символов" onChange={(e) => setPassword(e.target.value)} autoComplete="new-password"
        />
        <button type="submit" className={`${ui.btn} ${ui.primary}`} disabled={loading}>
          {loading ? 'Создаём доступ...' : 'Начать работу'}
        </button>
      </AuthForm>
    </AuthLayout>
  );
}
