import { supabase } from '../lib/supabase';
import { isAuthLockFailure, networkFailureMessage } from '../utils/i18n';
import type { Profile } from '../types/auth';

/** Чтение своего профиля для `useAuthStore`: один запрос на человека, ответ — только пока он ещё нужен */

interface ProfileRequest { id: string; promise: Promise<void> }
interface ProfileReply { data: Partial<Profile> | null; error: { message: string } | null }

let current: ProfileRequest | null = null;
/** Меняется, когда сессия кончилась: отложенный запрос узнаёт, что он уже не нужен */
let epoch = 0;

const AUTH_LOCK_RETRY_MS = 400;

async function readProfile(id: string): Promise<ProfileReply> {
  try {
    return await supabase.from('profiles').select('*').eq('id', id).maybeSingle();
  } catch (e) {
    // supabase-js БРОСАЕТ, когда ответа не было вовсе (нет сети, CORS)
    return { data: null, error: { message: networkFailureMessage(e) } };
  }
}

/** Ответ не отдаётся, если за время запроса человек вышел или вошёл другой */
export function requestProfile(id: string, onReply: (reply: ProfileReply) => void): Promise<void> {
  // `SIGNED_IN` приходит и на вход, и на восстановление сессии, и из соседней вкладки — запрос всё равно один
  if (current?.id === id) return current.promise;

  const request: ProfileRequest = { id, promise: Promise.resolve() };
  const load = async () => {
    let reply = await readProfile(id);
    // Лок сессии забрала другая вкладка: запрос до сервера не дошёл. Отказы сервера и обрыв связи не повторяем
    if (isAuthLockFailure(reply.error) && current === request) {
      await new Promise((resolve) => setTimeout(resolve, AUTH_LOCK_RETRY_MS));
      if (current === request) reply = await readProfile(id);
    }
    if (current !== request) return;
    current = null;
    onReply(reply);
  };
  current = request;
  request.promise = load();
  return request.promise;
}

/** Сессия кончилась. `true` — профиль в этот момент ещё грузился */
export function dropProfileRequest(): boolean {
  const wasLoading = current !== null;
  current = null;
  epoch += 1;
  return wasLoading;
}

/** Выполнить следующим тиком, если сессия за это время не кончилась */
export function nextTickInSession(run: () => void): void {
  const started = epoch;
  setTimeout(() => { if (started === epoch) run(); }, 0);
}
