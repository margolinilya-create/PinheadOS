import { validatePassword } from '../../utils/validate';

type Errors = Record<string, string | undefined>;

export function emailError(email: string): string | undefined {
  if (!email.trim()) return 'Введите email';
  return /^\S+@\S+\.\S+$/.test(email.trim()) ? undefined : 'Проверьте email: нужен вид name@example.com';
}

/** Что не так в форме новой учётной записи; пусто — можно отправлять */
export function checkAccount({ name, email, password }: { name: string; email: string; password: string }): Errors {
  const mail = emailError(email);
  const pass = validatePassword(password);
  return {
    ...(!name.trim() && { name: 'Введите имя и фамилию' }),
    ...(mail && { email: mail }),
    ...(!pass.valid && { password: pass.error }),
  };
}

/** Фокус в первое поле с ошибкой: порядок полей — порядок в форме */
export function focusFirstError(form: HTMLFormElement, errors: Errors): void {
  [...form.elements]
    .find((el): el is HTMLInputElement => el instanceof HTMLInputElement && el.name in errors)
    ?.focus();
}
