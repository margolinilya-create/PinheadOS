import { navigatorLock } from '@supabase/supabase-js';

type AuthLock = <R>(name: string, acquireTimeout: number, fn: () => Promise<R>) => Promise<R>;

/**
 * Лок сессии, который переживает кражу.
 *
 * auth-js, прождав лок пять секунд, забирает его силой (`steal`). У прежнего держателя работа продолжается
 * и доходит до конца, но его вызов уже отклонён с `AbortError: Lock broken…`, а `navigatorLock` в ответ
 * крадёт лок обратно и начинает ту же работу второй раз. Если это была инициализация клиента, вкладка
 * не работает до перезагрузки. Здесь работа запускается один раз, и вызов отдаёт её настоящий итог.
 */
export const survivingLock: AuthLock = async (name, acquireTimeout, fn) => {
  let work: ReturnType<typeof fn> | undefined;
  try {
    return await navigatorLock(name, acquireTimeout, () => (work ??= fn()));
  } catch (error) {
    if (work) return work;
    throw error;
  }
};

/** Без Web Locks (адрес по http, старый браузер) auth-js работает без лока — оставляем ему этот выбор */
export const authLock = globalThis.navigator?.locks ? survivingLock : undefined;
