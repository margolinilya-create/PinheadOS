import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import AuthScreen from './AuthScreen';
import { useAuthStore } from '../../store/useAuthStore';

beforeEach(() => {
  useAuthStore.setState({
    user: null,
    loading: false,
    error: null,
    login: vi.fn(),
    register: vi.fn(),
    clearError: vi.fn(),
    awaitingEmailConfirm: null,
    resendingConfirm: false,
    resendConfirmation: vi.fn(),
    clearEmailConfirm: vi.fn(),
    requestPasswordReset: vi.fn(),
    sendingReset: false,
    resetSentTo: null,
    clearPasswordReset: vi.fn(),
  });
});

describe('AuthScreen', () => {
  it('renders logo', () => {
    render(<AuthScreen />);
    expect(screen.getByRole('img', { name: 'Pinhead OS' })).toBeInTheDocument();
  });

  it('подпись по-русски, без «Order Studio» (обход, M-1)', () => {
    render(<AuthScreen />);
    expect(screen.getByText('Производство и оформление заказов')).toBeInTheDocument();
    expect(screen.queryByText(/Order Studio/)).toBeNull();
  });

  it('renders login tab by default', () => {
    render(<AuthScreen />);
    expect(screen.getByText('Войти')).toBeInTheDocument();
  });

  it('shows email and password fields on login tab', () => {
    render(<AuthScreen />);
    expect(screen.getByPlaceholderText('email@example.com')).toBeInTheDocument();
  });

  it('switches to register tab', () => {
    render(<AuthScreen />);
    fireEvent.click(screen.getByText('Регистрация'));
    expect(screen.getByText('Зарегистрироваться')).toBeInTheDocument();
    expect(screen.getByLabelText('Имя и фамилия')).toBeInTheDocument();
  });

  it('displays error message', () => {
    useAuthStore.setState({ error: 'Invalid credentials' });
    render(<AuthScreen />);
    expect(screen.getByText('Invalid credentials')).toBeInTheDocument();
  });

  it('disables submit button when loading', () => {
    useAuthStore.setState({ loading: true });
    render(<AuthScreen />);
    const btn = screen.getByText('Вход...');
    expect(btn).toBeDisabled();
  });

  it('shows loading text on login button', () => {
    useAuthStore.setState({ loading: true });
    render(<AuthScreen />);
    expect(screen.getByText('Вход...')).toBeInTheDocument();
  });

  it('toggles password visibility', () => {
    render(<AuthScreen />);
    const password = screen.getByLabelText('Пароль');
    const toggle = screen.getByRole('button', { name: 'Показать пароль' });
    expect(password).toHaveAttribute('type', 'password');
    expect(toggle).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(toggle);

    expect(password).toHaveAttribute('type', 'text');
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
  });

  it('clears error when switching tabs', () => {
    const clearError = vi.fn();
    useAuthStore.setState({ error: 'test', clearError });
    render(<AuthScreen />);
    fireEvent.click(screen.getByText('Регистрация'));
    expect(clearError).toHaveBeenCalled();
  });

  it('пустая форма называет ошибку у каждого поля и ставит фокус в первое', () => {
    const register = vi.fn();
    useAuthStore.setState({ register });
    render(<AuthScreen />);
    fireEvent.click(screen.getByText('Регистрация'));
    fireEvent.click(screen.getByText('Зарегистрироваться'));

    expect(register).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Имя и фамилия')).toHaveFocus();
    expect(screen.getByLabelText('Имя и фамилия')).toHaveAccessibleDescription('Введите имя и фамилию');
    expect(screen.getByLabelText('Email')).toHaveAccessibleDescription('Введите email');
    expect(screen.getByLabelText('Пароль')).toHaveAccessibleDescription('Пароль обязателен');
  });

  it('shows pending screen after successful registration', async () => {
    const register = vi.fn().mockResolvedValue('signed_in');
    useAuthStore.setState({ register });
    render(<AuthScreen />);
    fireEvent.click(screen.getByText('Регистрация'));

    fireEvent.change(screen.getByLabelText('Имя и фамилия'), { target: { value: 'Test User' } });
    fireEvent.change(screen.getByPlaceholderText('email@example.com'), { target: { value: 'test@test.com' } });
    fireEvent.change(screen.getByLabelText('Пароль'), { target: { value: 'password123' } });
    fireEvent.submit(screen.getByText('Зарегистрироваться').closest('form'));

    // Wait for async register
    await vi.waitFor(() => {
      expect(screen.getByText('Ожидание подтверждения')).toBeInTheDocument();
    });
  });
});

/**
 * Незаконченная регистрация: адрес почты не подтверждён.
 *
 * Экран поднимается и после регистрации, и при попытке войти в неподтверждённый
 * аккаунт. Раньше первый случай выдавали за ожидание администратора (который был
 * ни при чём и мог уже всё одобрить), а второй — за красную строку «Email
 * не подтверждён» без единой подсказки, что делать дальше.
 */
describe('AuthScreen — подтверждение адреса почты', () => {
  it('называет адрес и объясняет, что нужно открыть письмо', () => {
    useAuthStore.setState({ awaitingEmailConfirm: 'marika@example.com' });
    render(<AuthScreen />);

    expect(screen.getByText('Подтвердите адрес почты')).toBeInTheDocument();
    expect(screen.getByText('marika@example.com')).toBeInTheDocument();
    expect(screen.getByText(/ссылку из письма/)).toBeInTheDocument();
    // и это не форма входа: пароль спрашивать не о чем
    expect(screen.queryByText('Войти')).toBeNull();
  });

  it('письмо отправляется повторно — встроенный SMTP охотно теряет первое', () => {
    const resendConfirmation = vi.fn();
    useAuthStore.setState({ awaitingEmailConfirm: 'marika@example.com', resendConfirmation });
    render(<AuthScreen />);

    fireEvent.click(screen.getByText('Отправить письмо повторно'));

    expect(resendConfirmation).toHaveBeenCalled();
  });

  it('на время отправки кнопка заблокирована', () => {
    useAuthStore.setState({ awaitingEmailConfirm: 'marika@example.com', resendingConfirm: true });
    render(<AuthScreen />);

    expect(screen.getByText('Отправляем...')).toBeDisabled();
  });

  it('«Вернуться ко входу» снимает экран', () => {
    const clearEmailConfirm = vi.fn();
    useAuthStore.setState({ awaitingEmailConfirm: 'marika@example.com', clearEmailConfirm });
    render(<AuthScreen />);

    fireEvent.click(screen.getByText('Вернуться ко входу'));

    expect(clearEmailConfirm).toHaveBeenCalled();
  });
});

/**
 * Забытый пароль.
 *
 * Восстановления не было ВООБЩЕ: человек упирался в «Неверный email или пароль»
 * и не имел ни одного выхода — повторная регистрация отвечает «адрес уже
 * заведён», а сменить пароль некому. В эту дыру попал сотрудник, которому
 * выписали приглашение на существующий адрес: две неудачные попытки входа
 * и девять попыток регистрации подряд.
 */
describe('AuthScreen — восстановление пароля', () => {
  it('«Забыли пароль?» отправляет ссылку на введённый адрес', () => {
    const requestPasswordReset = vi.fn();
    useAuthStore.setState({ requestPasswordReset });
    render(<AuthScreen />);

    fireEvent.change(screen.getByPlaceholderText('email@example.com'), {
      target: { value: 'za@pnhd.ru' },
    });
    fireEvent.click(screen.getByText('Забыли пароль?'));

    expect(requestPasswordReset).toHaveBeenCalledWith('za@pnhd.ru');
  });

  it('без адреса не шлёт запрос, а просит его ввести', () => {
    const requestPasswordReset = vi.fn();
    useAuthStore.setState({ requestPasswordReset });
    render(<AuthScreen />);

    fireEvent.click(screen.getByText('Забыли пароль?'));

    expect(requestPasswordReset).not.toHaveBeenCalled();
    expect(screen.getByText(/Введите email/)).toBeInTheDocument();
  });

  it('после отправки экран называет адрес, а не гасит сообщение через три секунды', () => {
    useAuthStore.setState({ resetSentTo: 'za@pnhd.ru' });
    render(<AuthScreen />);

    expect(screen.getByText('Ссылка отправлена')).toBeInTheDocument();
    expect(screen.getByText('za@pnhd.ru')).toBeInTheDocument();
    expect(screen.queryByText('Войти')).toBeNull();
  });
});
