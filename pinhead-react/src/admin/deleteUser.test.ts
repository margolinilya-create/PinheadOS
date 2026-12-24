// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { transformSync } from 'esbuild';
import { describe, expect, it } from 'vitest';

// Удаление сотрудника функцией admin-users: обработчик настоящий, база и вход подставные.

const SUPABASE = join(process.cwd(), '../supabase');
const SRC = readFileSync(join(SUPABASE, 'functions/admin-users/index.ts'), 'utf8');

type Reply = { error?: { message: string; code?: string; status?: number } | null; count?: number | null };

/** `replies` — ответы на отдельные запросы: `count orders.created_by`, `delete profiles`, `auth.delete` */
async function remove(replies: Record<string, Reply> = {}, userId = 'worker') {
  let handler: ((req: Request) => Promise<Response>) | undefined;
  const writes: string[] = [];
  const checked: string[] = [];

  const from = (table: string) => {
    let action = 'count';
    let column = '';
    const write = (name: string) => () => { action = name; return query; };
    const query = {
      select: () => query,
      eq: (name: string) => { column = name; return query; },
      update: write('update'),
      delete: write('delete'),
      maybeSingle: async () => ({ data: { role: 'manager', is_super: false }, error: null }),
      then: (resolve: (r: Reply) => void) => {
        const key = action === 'count' ? `count ${table}.${column}` : `${action} ${table}`;
        (action === 'count' ? checked : writes).push(action === 'count' ? `${table}.${column}` : key);
        resolve({ error: null, count: 0, ...replies[key] });
      },
    };
    return query;
  };
  const createClient = (_url: string, key: string) => (key === 'anon'
    ? { auth: { getUser: async () => ({ data: { user: { id: 'boss' } } }) }, rpc: async () => ({ data: true }) }
    : { from, auth: { admin: { deleteUser: async () => { writes.push('auth.delete'); return { error: null, ...replies['auth.delete'] }; } } } });
  const deno = {
    env: { get: (name: string) => (name === 'SUPABASE_ANON_KEY' ? 'anon' : 'other') },
    serve: (h: typeof handler) => { handler = h; },
  };

  const js = transformSync(SRC.replace(/^import .*esm\.sh.*$/m, ''), { loader: 'ts' }).code;
  new Function('createClient', 'Deno', js)(createClient, deno);
  const res = await handler!(new Request('http://localhost', {
    method: 'POST',
    headers: { Authorization: 'token' },
    body: JSON.stringify({ action: 'delete', user_id: userId }),
  }));
  return { status: res.status, error: (await res.json()).error as string | undefined, writes, checked };
}

/** Ссылки на человека, которые не дают удалить его запись: внешний ключ без `cascade` и `set null` */
function blockingLinks() {
  const dir = join(SUPABASE, 'migrations');
  return readdirSync(dir).filter((f) => f.endsWith('.sql')).flatMap((file) => {
    const sql = readFileSync(join(dir, file), 'utf8').replace(/--[^\n]*/g, '');
    return sql.split(';').flatMap((statement) => {
      const table = /(?:create|alter)\s+table\s+(?:if\s+(?:not\s+)?exists\s+)?(?:only\s+)?(?:public\.)?"?(\w+)/i.exec(statement)?.[1];
      return [...statement.matchAll(/(?:foreign\s+key\s*\(\s*(\w+)\s*\)|(\w+)\s+uuid\b[^,]*?)\s*references\s+(?:public\.profiles|profiles|auth\.users)\b([^,]*)/gi)]
        .filter(([, , , tail]) => !/on\s+delete\s+(cascade|set\s+null)/i.test(tail))
        .map(([, key, column]) => `${table}.${key ?? column}`);
    });
  });
}

describe('admin-users: удаление сотрудника', () => {
  it('до удаления проверены все ссылки из миграций, кроме снимаемой должности', async () => {
    const links = blockingLinks();
    expect(links).toContain('erp_employees.profile_id');
    expect(links).toContain('erp_chat_messages.author_id');

    const { checked } = await remove();
    expect([...checked].sort()).toEqual([...new Set(links)].filter((l) => l !== 'erp_employees.profile_id').sort());
  });

  it('записей нет: вход закрывается первым, профиль уходит последним', async () => {
    expect(await remove()).toMatchObject({
      status: 200, writes: ['update profiles', 'delete erp_employees', 'auth.delete', 'delete profiles'],
    });
  });

  it.each([
    ['orders.created_by', 'заказы'],
    ['erp_orders.created_by', 'заказы'],
    ['order_audit.changed_by', 'история заказов'],
    ['erp_chat_messages.author_id', 'сообщения в чате'],
    ['erp_biz_tasks.assignee_id', 'бизнес-задачи'],
    ['erp_biz_tasks.creator_id', 'бизнес-задачи'],
    ['erp_sku_cards.created_by', 'карточки моделей'],
    ['erp_sku_card_versions.author_id', 'карточки моделей'],
    ['erp_sku_card_files.created_by', 'карточки моделей'],
  ])('есть запись в %s — отказ с причиной, ничего не удалено', async (link, reason) => {
    const { status, error, writes } = await remove({ [`count ${link}`]: { count: 2 } });
    expect(status).toBe(409);
    expect(error).toContain(reason);
    expect(error).toContain('Отключите доступ');
    expect(writes).toEqual([]);
  });

  it.each([
    ['ошибка запроса', { error: { message: 'сбой' }, count: null }],
    ['ответ без числа', { error: null, count: null }],
  ])('проверка не прошла (%s) — это не «записей нет»', async (_name, reply) => {
    const { status, error, writes } = await remove({ 'count erp_chat_messages.author_id': reply });
    expect(status).toBe(500);
    expect(error).toContain('никого не удалили');
    expect(writes).toEqual([]);
  });

  it('не закрылся вход — дальше не идём', async () => {
    const { status, writes } = await remove({ 'update profiles': { error: { message: 'сбой' } } });
    expect(status).toBe(500);
    expect(writes).toEqual(['update profiles']);
  });

  it.each([
    ['delete erp_employees', ['update profiles', 'delete erp_employees']],
    ['auth.delete', ['update profiles', 'delete erp_employees', 'auth.delete']],
    ['delete profiles', ['update profiles', 'delete erp_employees', 'auth.delete', 'delete profiles']],
  ])('сбой на шаге «%s»: сказано, что вход закрыт, и как закончить', async (step, writes) => {
    const result = await remove({ [step]: { error: { message: 'сбой', status: 500 } } });
    expect(result).toMatchObject({ status: 500, writes });
    expect(result.error).toContain('вход уже закрыт');
    expect(result.error).toContain('ещё раз');
  });

  it('повтор после сбоя: входа уже нет — профиль всё равно убирается', async () => {
    const { status, writes } = await remove({ 'auth.delete': { error: { message: 'User not found', code: 'user_not_found', status: 404 } } });
    expect(status).toBe(200);
    expect(writes.at(-1)).toBe('delete profiles');
  });

  it('себя удалить нельзя', async () => {
    expect(await remove({}, 'boss')).toMatchObject({ status: 409, writes: [] });
  });
});
