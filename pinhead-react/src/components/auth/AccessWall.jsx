import { useAuthStore } from '../../store/useAuthStore';
import ui from '../../ui/theme.module.css';
import { AuthLayout, AuthMessage } from './AuthLayout';

/** Вошёл, но работать нельзя: доступ ждёт администратора или отключён. `onRecheck` — перечитать профиль */
export function AccessWall({ icon, title, email, children, onRecheck, checking = false }) {
  return (
    <AuthLayout>
      <AuthMessage
        icon={icon}
        title={title}
        actions={(
          <>
            {onRecheck && (
              <button type="button" className={`${ui.btn} ${ui.primary}`} onClick={onRecheck} disabled={checking}>
                {checking ? 'Проверяем...' : 'Проверить снова'}
              </button>
            )}
            <button type="button" className={ui.btn} onClick={() => useAuthStore.getState().logout()}>Выйти</button>
          </>
        )}
      >
        <p>{children}</p>
        <p>Вы&nbsp;вошли как <strong>{email}</strong></p>
      </AuthMessage>
    </AuthLayout>
  );
}
