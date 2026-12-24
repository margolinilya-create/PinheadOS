/**
 * Обновление токена работает внутри общего лока сессии, а своего предела по времени у него нет:
 * уснувшая сеть держала бы лок сколько угодно. Оборванный запрос auth-js повторит сам.
 * Вход, регистрацию и смену пароля не ограничиваем: за медленным ответом там ждёт человек.
 */
export const REFRESH_TIMEOUT_MS = 10_000;

function requestUrl(input: RequestInfo | URL): string {
  if (typeof input === 'string') return input;
  return input instanceof URL ? input.href : input.url;
}

export function isRefreshRequest(input: RequestInfo | URL): boolean {
  const url = requestUrl(input);
  return url.includes('/auth/v1/token') && url.includes('grant_type=refresh_token');
}

/** `fetch` для клиента Supabase: обычный, но с пределом на обновление токена */
export function withRefreshTimeout(
  baseFetch: typeof fetch = (...args) => fetch(...args),
  timeoutMs: number = REFRESH_TIMEOUT_MS,
): typeof fetch {
  return (input, init) => {
    // Свой `signal` не подменяем; без `AbortSignal.timeout` (старый браузер) всё работает как раньше
    if (!isRefreshRequest(input) || init?.signal || typeof AbortSignal.timeout !== 'function') {
      return baseFetch(input, init);
    }
    return baseFetch(input, { ...init, signal: AbortSignal.timeout(timeoutMs) });
  };
}
