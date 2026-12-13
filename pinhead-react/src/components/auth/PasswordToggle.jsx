import { Icon } from '../../erp/components/Icon';

/**
 * Глазок пароля на экранах входа. Подпись постоянная, состояние — `aria-pressed`:
 * читалка скажет «Показать пароль, нажата», а не сменит название кнопки.
 */
export function PasswordToggle({ shown, onToggle }) {
  return (
    <button
      type="button"
      className="auth-pass-toggle"
      aria-label="Показать пароль"
      aria-pressed={shown}
      onClick={onToggle}
    >
      <Icon name={shown ? 'eyeOff' : 'eye'} size={18} />
    </button>
  );
}
