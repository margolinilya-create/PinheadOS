-- Доска задач по разработке: таблицы, права и перестановка карточек.
--
-- Доступ — по списку участников, а не по роли: `dev_board_members` ведёт
-- владелец в SQL Editor. Клиент список только читает, задачи не удаляет
-- (вместо удаления — `archived_at`).
--
-- Порядок в колонке меняет только `dev_board_move`: она нумерует колонку заново
-- под общей блокировкой, поэтому одновременные перестановки не дают двух
-- карточек на одном месте.
--
-- ПРИМЕНЕНИЕ — владелец в SQL Editor: сухой прогон (`begin; … rollback;`),
-- применение, `notify pgrst, 'reload schema'`, затем участники:
--   insert into public.dev_board_members (user_id, name)
--   select id, name from public.profiles where email in ('…');
--
-- Откат: новая миграция с `drop function dev_board_move`, `drop table
-- dev_board_tasks, dev_board_members`, `drop function dev_board_is_member,
-- dev_board_touch`. Других объектов базы миграция не трогает.

create table public.dev_board_members (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60)
);

create table public.dev_board_tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 200),
  description text not null default '' check (char_length(description) <= 5000),
  status text not null default 'backlog'
    check (status in ('backlog', 'in_progress', 'review', 'done')),
  priority text not null default 'normal' check (priority in ('high', 'normal', 'low')),
  due_on date,
  assignee_id uuid references public.dev_board_members(user_id) on delete set null,
  project text not null default '' check (char_length(project) <= 60),
  -- Время создания больше любого номера из dev_board_move: новая карточка — внизу колонки
  position double precision not null default extract(epoch from clock_timestamp()),
  archived_at timestamptz,
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index dev_board_tasks_assignee_idx on public.dev_board_tasks (assignee_id);
create index dev_board_tasks_created_by_idx on public.dev_board_tasks (created_by);

-- Definer: политика таблицы участников зовёт её же, под invoker вышла бы рекурсия
create function public.dev_board_is_member()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
      from public.dev_board_members m
      join public.profiles p on p.id = m.user_id
     where m.user_id = (select auth.uid())
       and p.active is true and p.approved is true);
$$;

create function public.dev_board_touch()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger dev_board_tasks_touch before update on public.dev_board_tasks
  for each row execute function public.dev_board_touch();

alter table public.dev_board_members enable row level security;
alter table public.dev_board_tasks enable row level security;

create policy dev_board_members_read on public.dev_board_members
  for select to authenticated using ((select public.dev_board_is_member()));
create policy dev_board_tasks_read on public.dev_board_tasks
  for select to authenticated using ((select public.dev_board_is_member()));
create policy dev_board_tasks_insert on public.dev_board_tasks
  for insert to authenticated with check ((select public.dev_board_is_member()));
create policy dev_board_tasks_update on public.dev_board_tasks
  for update to authenticated
  using ((select public.dev_board_is_member()))
  with check ((select public.dev_board_is_member()));

-- Ставит карточку в колонку перед `p_before`; без него или если та карточка
-- уже ушла из колонки — в конец
create function public.dev_board_move(p_id uuid, p_status text, p_before uuid default null)
returns void
language plpgsql
set search_path = public
as $$
begin
  perform pg_advisory_xact_lock(hashtext('dev_board_move'));

  if not exists (select 1 from public.dev_board_tasks where id = p_id and archived_at is null) then
    raise exception 'Задача не найдена или в архиве' using errcode = 'P0002';
  end if;

  with others as (
    select id, row_number() over (order by position, created_at, id) * 2 as place
      from public.dev_board_tasks
     where status = p_status and archived_at is null and id <> p_id
  ), placed as (
    select id, place from others
    union all
    select p_id, coalesce(
      (select place - 1 from others where id = p_before),
      (select max(place) + 2 from others),
      2)
  )
  update public.dev_board_tasks t
     set status = p_status, position = placed.place
    from placed
   where t.id = placed.id
     and (t.status, t.position) is distinct from (p_status, placed.place::double precision);
end;
$$;

-- Supabase по умолчанию раздаёт права на новые объекты и anon, и authenticated
revoke all on public.dev_board_members, public.dev_board_tasks from public, anon, authenticated;
grant select on public.dev_board_members to authenticated;
grant select, insert, update on public.dev_board_tasks to authenticated;

revoke execute on function public.dev_board_is_member() from public, anon;
revoke execute on function public.dev_board_move(uuid, text, uuid) from public, anon;
revoke execute on function public.dev_board_touch() from public, anon, authenticated;
grant execute on function public.dev_board_is_member() to authenticated;
grant execute on function public.dev_board_move(uuid, text, uuid) to authenticated;
