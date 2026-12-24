/**
 * Администрирование учётных записей: создание, пароль, адрес, удаление.
 *
 * ЗАЧЕМ ОТДЕЛЬНАЯ ФУНКЦИЯ. Всё это умеет только Admin API GoTrue, а он
 * требует `service_role`. Этот ключ обходит RLS целиком, поэтому в браузер
 * он не попадает НИКОГДА — ни в `.env` фронтенда, ни в бандл. Единственный
 * способ дать админу сменить пароль сотруднику — сервер, который держит ключ
 * у себя и сам проверяет, кто его позвал.
 *
 * ГЕЙТ — `is_admin()`, вызванная ОТ ЛИЦА ВЫЗЫВАЮЩЕГО. Не «проверим роль сами»:
 * своя реализация проверки разошлась бы с политикой `profiles` в первый же раз,
 * когда ту поправят (в проекте такое уже ловилось — `isPrivileged` против
 * `is_admin()`). Здесь вызывается ровно та функция, на которой стоят политики
 * таблицы `profiles`, поэтому расхождению взяться неоткуда.
 *
 * РОЛЬ НОВОМУ СОТРУДНИКУ ПРОСТАВЛЯЕТ ТОТ ЖЕ ПУТЬ, ЧТО И ПРИГЛАШЕНИЮ:
 * функция заводит одноразовый `erp_invites` и кладёт его код в метаданные
 * создаваемого пользователя. Роль, цех и одобрение проставит триггер
 * `handle_new_user` — единственное место, где это вообще происходит. Вторая
 * реализация («создать, потом дописать профиль») разъехалась бы с первой.
 */

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

/** Минимальная длина пароля — та же, что в `utils/validate` на клиенте */
const MIN_PASSWORD = 6;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });

const fail = (message: string, status = 400) => json({ error: message }, status);

interface Payload {
  action?: string;
  user_id?: string;
  email?: string;
  password?: string;
  name?: string;
  profile_role?: string;
  employee_role?: string;
  department_id?: string | null;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return fail('Метод не поддерживается', 405);

  const url = Deno.env.get('SUPABASE_URL')!;
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

  const authHeader = req.headers.get('Authorization') ?? '';
  if (!authHeader) return fail('Нужен вход в систему', 401);

  // Клиент «от лица вызывающего»: и личность, и права берём у него, а не из тела
  const caller = createClient(url, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false },
  });

  const { data: userData, error: userError } = await caller.auth.getUser();
  const callerId = userData?.user?.id;
  if (userError || !callerId) return fail('Сессия недействительна, войдите заново', 401);

  const { data: isAdmin, error: adminError } = await caller.rpc('is_admin');
  if (adminError) return fail('Не удалось проверить права', 500);
  if (isAdmin !== true) return fail('Доступ только у администратора', 403);

  // Ключ обходит RLS — с этого места каждое действие уже проверено выше
  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });

  let payload: Payload;
  try {
    payload = await req.json();
  } catch {
    return fail('Тело запроса не разобрано');
  }

  const denied = await adminTargetDenied(caller, admin, callerId, payload);
  if (denied) return denied;

  switch (payload.action) {
    case 'create': return createUser(admin, callerId, payload);
    case 'set_password': return setPassword(admin, payload);
    case 'set_email': return setEmail(admin, payload);
    case 'delete': return deleteUser(admin, callerId, payload);
    default: return fail(`Неизвестное действие: ${payload.action ?? '—'}`);
  }
});

type Admin = ReturnType<typeof createClient>;

/**
 * Страж `profiles_super_guard` служебный ключ пропускает, поэтому здесь то же
 * правило проверяется явно. Смена пароля или почты — это захват чужого входа:
 * без проверки администратор вошёл бы под супер-администратором.
 */
async function adminTargetDenied(caller: Admin, admin: Admin, callerId: string, p: Payload) {
  const creating = p.action === 'create';
  // Себе — только пароль и почта: у `create` поле `user_id` ничего не значит и запрет не снимает
  if (!creating && p.user_id === callerId) return null;

  let touchesAdmin = creating && p.profile_role === 'admin';
  if (!creating && p.user_id) {
    const { data: target, error } = await admin
      .from('profiles').select('role, is_super').eq('id', p.user_id).maybeSingle();
    if (error) return fail('Не удалось проверить права', 500);
    if (target?.is_super) return fail('Запись супер-администратора изменить нельзя', 403);
    touchesAdmin = target?.role === 'admin';
  }
  if (!touchesAdmin) return null;

  const { data: isSuper, error } = await caller.rpc('is_super_admin');
  if (error) return fail('Не удалось проверить права', 500);
  return isSuper === true ? null : fail('Администраторами управляет супер-администратор', 403);
}

/**
 * Создание учётной записи с готовым паролем.
 *
 * `email_confirm: true` обязателен: без него GoTrue ждёт перехода по письму,
 * а письма шлёт встроенный SMTP (порядка двух в час, у gmail спам) — ровно то,
 * от чего проект ушёл, заведя приглашения. Админ задал пароль сам, значит
 * подтверждать адрес письмом нечего.
 */
async function createUser(admin: Admin, callerId: string, p: Payload) {
  const email = (p.email ?? '').trim().toLowerCase();
  const password = p.password ?? '';
  const name = (p.name ?? '').trim();

  if (!email) return fail('Укажите email');
  if (password.length < MIN_PASSWORD) return fail(`Пароль — минимум ${MIN_PASSWORD} символов`);
  if (!name) return fail('Укажите имя');

  // Код живёт час и привязан к адресу: он нужен ровно на один вызов ниже
  const { data: invite, error: inviteError } = await admin
    .from('erp_invites')
    .insert({
      profile_role: p.profile_role ?? 'manager',
      employee_role: p.employee_role ?? 'worker',
      department_id: p.department_id ?? null,
      email,
      note: 'Заведён администратором вручную',
      expires_at: new Date(Date.now() + 3600_000).toISOString(),
      created_by: callerId,
    })
    .select('code')
    .single();

  if (inviteError || !invite) return fail('Не удалось подготовить роль для нового сотрудника', 500);

  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { name, invite_code: invite.code },
  });

  if (createError || !created?.user) {
    // Неиспользованный код гасим сразу: висящее приглашение — это открытая дверь
    await admin.from('erp_invites').update({ revoked_at: new Date().toISOString() })
      .eq('code', invite.code);
    const already = createError?.code === 'email_exists'
      || /already/i.test(createError?.message ?? '');
    return fail(
      already
        ? 'Учётная запись с таким адресом уже есть — откройте её в списке'
        : `Не удалось создать доступ: ${createError?.message ?? 'неизвестная ошибка'}`,
      already ? 409 : 500,
    );
  }

  /**
   * Профиль пишет ТРИГГЕР, а не мы. Раз так — надо убедиться, что он отработал
   * и код погасил: молча выданная роль «менеджер по умолчанию» вместо выбранной
   * означала бы человека с чужими правами, о чём никто бы не узнал.
   */
  const { data: profile } = await admin
    .from('profiles').select('role, approved').eq('id', created.user.id).maybeSingle();

  if (!profile) return fail('Доступ создан, но профиль не появился — проверьте список', 500);
  if (profile.role !== (p.profile_role ?? 'manager') || profile.approved !== true) {
    return fail(
      'Доступ создан, но роль проставилась не та — откройте карточку и задайте её вручную',
      500,
    );
  }

  return json({ id: created.user.id });
}

/** Смена пароля: единственный способ вернуть человека в систему без письма */
async function setPassword(admin: Admin, p: Payload) {
  const password = p.password ?? '';
  if (!p.user_id) return fail('Не указан пользователь');
  if (password.length < MIN_PASSWORD) return fail(`Пароль — минимум ${MIN_PASSWORD} символов`);

  const { error } = await admin.auth.admin.updateUserById(p.user_id, { password });
  if (error) return fail(`Не удалось сменить пароль: ${error.message}`, 500);
  return json({ ok: true });
}

/**
 * Смена адреса меняет ЛОГИН, поэтому идёт и в `auth.users`, и в `profiles`:
 * список пользователей читает второе, а вход проверяет первое, и разъехавшись
 * они дают «человек в списке есть, войти не может».
 */
async function setEmail(admin: Admin, p: Payload) {
  const email = (p.email ?? '').trim().toLowerCase();
  if (!p.user_id) return fail('Не указан пользователь');
  if (!email) return fail('Укажите email');

  const { error } = await admin.auth.admin.updateUserById(p.user_id, {
    email,
    email_confirm: true,
  });
  if (error) {
    const already = error.code === 'email_exists' || /already/i.test(error.message);
    return fail(
      already ? 'Этот адрес занят другой учётной записью' : `Не удалось сменить адрес: ${error.message}`,
      already ? 409 : 500,
    );
  }

  const { error: profileError } = await admin.from('profiles').update({ email }).eq('id', p.user_id);
  if (profileError) return fail('Адрес входа сменён, но список не обновился — перезагрузите страницу', 500);

  return json({ ok: true });
}

/** Сколько записей держит человека; `null` — узнать не удалось, и это не «ни одной» */
async function countLinks(queries: PromiseLike<{ count: number | null; error: unknown }>[]) {
  const replies = await Promise.all(queries);
  if (replies.some((r) => r.error || typeof r.count !== 'number')) return null;
  return replies.reduce((sum, r) => sum + r.count!, 0);
}

/**
 * Безвозвратное удаление.
 *
 * Обычный путь — «Отключить» (`active = false`): история остаётся, человека можно вернуть.
 * Удаление — для записи, заведённой по ошибке, которой никто не пользовался. Поэтому:
 *
 * - себя удалить нельзя: вернуть единственного админа можно только руками в базе;
 * - ДО первой записи проверяются все таблицы, чей внешний ключ на `profiles` или `auth.users`
 *   объявлен без `cascade` и `set null`. Список сверяет с миграциями `src/admin/deleteUser.test.ts`:
 *   новая такая ссылка без строки здесь роняет тест;
 * - `profiles` на рабочей базе с `auth.users` не связан: базовая миграция объявляет `on delete cascade`,
 *   но таблица там уже была, и `create table if not exists` ничего не изменил. На базе из миграций связь есть.
 *   Порядок ниже верен в обоих случаях, строку профиля убираем явно;
 * - вход закрывается первым, профиль уходит последним: после сбоя посередине человек виден в списке
 *   отключённым, а не работает с пропавшей должностью, и удаление можно повторить оттуда же.
 */
async function deleteUser(admin: Admin, callerId: string, p: Payload) {
  if (!p.user_id) return fail('Не указан пользователь');
  if (p.user_id === callerId) return fail('Себя удалить нельзя', 409);

  const id = p.user_id;
  const head = { count: 'exact', head: true } as const;
  const [orders, history, tasks, messages, cards] = await Promise.all([
    countLinks([
      admin.from('erp_orders').select('id', head).eq('created_by', id),
      admin.from('orders').select('id', head).eq('created_by', id),
    ]),
    countLinks([admin.from('order_audit').select('id', head).eq('changed_by', id)]),
    countLinks([
      admin.from('erp_biz_tasks').select('id', head).eq('assignee_id', id),
      admin.from('erp_biz_tasks').select('id', head).eq('creator_id', id),
    ]),
    countLinks([admin.from('erp_chat_messages').select('id', head).eq('author_id', id)]),
    countLinks([
      admin.from('erp_sku_cards').select('id', head).eq('created_by', id),
      admin.from('erp_sku_card_versions').select('id', head).eq('author_id', id),
      admin.from('erp_sku_card_files').select('id', head).eq('created_by', id),
    ]),
  ]);
  if (orders === null || history === null || tasks === null || messages === null || cards === null) {
    return fail('Не удалось проверить записи сотрудника, никого не удалили. Попробуйте ещё раз или отключите доступ.', 500);
  }
  const held = [
    orders > 0 && 'заказы',
    history > 0 && 'история заказов',
    tasks > 0 && 'бизнес-задачи',
    messages > 0 && 'сообщения в чате',
    cards > 0 && 'карточки моделей',
  ].filter(Boolean);
  if (held.length) {
    return fail(
      `За человеком числятся: ${held.join(', ')}. `
      + 'Отключите доступ: история сохранится, войти он не сможет.',
      409,
    );
  }

  const { error: closeError } = await admin.from('profiles').update({ active: false, approved: false }).eq('id', id);
  if (closeError) return fail('Не удалось закрыть вход, никого не удалили', 500);

  const unfinished = (what: string) => fail(
    `${what}. Удаление не закончено, но вход уже закрыт. Найдите человека в «Отключённых» и удалите ещё раз.`,
    500,
  );

  // Строка сотрудника ссылается на профиль `on delete no action` — снимаем до него
  const { error: empError } = await admin.from('erp_employees').delete().eq('profile_id', id);
  if (empError) return unfinished('Не удалось убрать сотрудника из цеха');

  // Входа может уже не быть, если прошлая попытка остановилась на профиле
  const { error: authError } = await admin.auth.admin.deleteUser(p.user_id);
  if (authError && authError.code !== 'user_not_found' && authError.status !== 404) {
    return unfinished('Не удалось удалить учётную запись');
  }

  const { error: profileError } = await admin.from('profiles').delete().eq('id', id);
  if (profileError) return unfinished('Не удалось удалить профиль');

  return json({ ok: true });
}
