// @vitest-environment node
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { transformSync } from 'esbuild';
import { describe, expect, it } from 'vitest';

// Функция admin-users в работе: обработчик настоящий, база и вход подставные.
// Служебный ключ обходит стража `profiles_super_guard`, поэтому запрет обязан держать сама функция.

const SRC = readFileSync(join(process.cwd(), '../supabase/functions/admin-users/index.ts'), 'utf8');

const PEOPLE: Record<string, { role: string; is_super: boolean }> = {
  super1: { role: 'admin', is_super: true },
  super2: { role: 'admin', is_super: true },
  admin1: { role: 'admin', is_super: false },
  admin2: { role: 'admin', is_super: false },
  manager: { role: 'manager', is_super: false },
};

async function call(who: string, body: Record<string, unknown>) {
  let handler: ((req: Request) => Promise<Response>) | undefined;
  let written = false;

  const table = () => {
    let id = '';
    const write = () => { written = true; return query; };
    const query = {
      select: () => query,
      eq: (_column: string, value: string) => { id = value; return query; },
      insert: write,
      update: write,
      delete: write,
      single: async () => ({ data: { code: 'code' } }),
      maybeSingle: async () => ({ data: id === 'new' ? { role: body.profile_role, approved: true } : PEOPLE[id] ?? null }),
      then: (resolve: (r: unknown) => void) => resolve({ count: 0, error: null }),
    };
    return query;
  };
  const authWrite = async () => { written = true; return { data: { user: { id: 'new' } } }; };
  const createClient = (_url: string, key: string) => (key === 'anon'
    ? {
      auth: { getUser: async () => ({ data: { user: { id: who } } }) },
      rpc: async (name: string) => ({ data: name === 'is_admin' ? PEOPLE[who].role === 'admin' : PEOPLE[who].is_super }),
    }
    : { from: table, auth: { admin: { updateUserById: authWrite, createUser: authWrite, deleteUser: authWrite } } });
  const deno = {
    env: { get: (name: string) => (name === 'SUPABASE_ANON_KEY' ? 'anon' : 'other') },
    serve: (h: typeof handler) => { handler = h; },
  };

  const js = transformSync(SRC.replace(/^import .*esm\.sh.*$/m, ''), { loader: 'ts' }).code;
  new Function('createClient', 'Deno', js)(createClient, deno);
  const res = await handler!(new Request('http://localhost', {
    method: 'POST',
    headers: { Authorization: 'token' },
    body: JSON.stringify({ email: 'n@pinhead.ru', password: '123456', name: 'Новый', ...body }),
  }));
  return { status: res.status, written };
}

const DENIED = { status: 403, written: false };
const DONE = { status: 200, written: true };

describe('admin-users: администраторами управляет супер-администратор', () => {
  it.each(['set_password', 'set_email', 'delete'])('%s: админ не трогает супера и другого админа', async (action) => {
    expect(await call('admin1', { action, user_id: 'super1' })).toEqual(DENIED);
    expect(await call('admin1', { action, user_id: 'admin2' })).toEqual(DENIED);
    expect(await call('admin1', { action, user_id: 'manager' })).toEqual(DONE);
  });

  it.each(['set_password', 'set_email', 'delete'])('%s: супер ведёт админов, но не второго супера', async (action) => {
    expect(await call('super1', { action, user_id: 'admin1' })).toEqual(DONE);
    expect(await call('super1', { action, user_id: 'super2' })).toEqual(DENIED);
  });

  it('свой пароль и почту меняет каждый администратор', async () => {
    for (const who of ['admin1', 'super1']) {
      expect(await call(who, { action: 'set_password', user_id: who })).toEqual(DONE);
      expect(await call(who, { action: 'set_email', user_id: who })).toEqual(DONE);
    }
  });

  it('админа заводит только супер; чужой или свой user_id в запросе запрет не снимает', async () => {
    const create = { action: 'create', profile_role: 'admin' };
    expect(await call('admin1', create)).toEqual(DENIED);
    expect(await call('admin1', { ...create, user_id: 'admin1' })).toEqual(DENIED);
    expect(await call('admin1', { ...create, user_id: 'manager' })).toEqual(DENIED);
    expect(await call('super1', create)).toEqual(DONE);
    expect(await call('admin1', { ...create, profile_role: 'manager' })).toEqual(DONE);
  });
});
