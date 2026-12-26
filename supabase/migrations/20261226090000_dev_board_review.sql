-- Доска задач: номера, тип, проверка, отметка «на сайте» и история.
--
-- Проверка — договорённость: карточку по-прежнему можно перетащить в «Готово»,
-- история это покажет. Отметку `released_at` ставит только `dev_board_mark_released`,
-- снимает — возврат задачи в очередь или в работу.
--
-- Права на запись задач — по колонкам: номер, автора, отметку выкладки
-- и сведения о сообщении клиент не пишет. Новая колонка, которую правит экран,
-- требует строки в `grant` ниже.
--
-- ПРИМЕНЕНИЕ — до выкладки сайта: сухой прогон (`begin; … rollback;`),
-- применение, `notify pgrst, 'reload schema'`, проба
-- `supabase/probes/dev_board_review.sql`. Прежний сайт с новой базой работает.
--
-- Откат — `supabase/rollout/r2612/rollback.sql`: удаляет номера и историю,
-- поэтому после начала работы откатывают только сайт.

alter table public.dev_board_tasks
  add column number integer,
  add column kind text not null default 'task' check (kind in ('bug', 'idea', 'task')),
  add column reviewer_id uuid default auth.uid() references public.profiles(id) on delete set null,
  add column released_at timestamptz,
  -- Обратная косая черта для браузера — то же, что прямая: `/\адрес` увёл бы на чужой сайт
  add column reported_screen text check (
    char_length(reported_screen) <= 500
    and reported_screen ~ '^/[^[:space:][:cntrl:]\\]*$'
    and reported_screen not like '//%'
  ),
  add column reported_build text check (char_length(reported_build) <= 80);

-- Старым задачам — номера по дате создания; `updated_at` при этом не сдвигаем
alter table public.dev_board_tasks disable trigger dev_board_tasks_touch;
update public.dev_board_tasks t
   set number = n.number, reviewer_id = t.created_by
  from (select id, row_number() over (order by created_at, id) as number from public.dev_board_tasks) n
 where n.id = t.id;
alter table public.dev_board_tasks enable trigger dev_board_tasks_touch;

alter table public.dev_board_tasks
  alter column number set not null,
  alter column number add generated always as identity,
  add constraint dev_board_tasks_number_key unique (number);
select setval(
  pg_get_serial_sequence('public.dev_board_tasks', 'number'),
  coalesce(max(number), 1), max(number) is not null
) from public.dev_board_tasks;

create index dev_board_tasks_reviewer_idx on public.dev_board_tasks (reviewer_id);

revoke insert, update on public.dev_board_tasks from authenticated;
grant insert (title, description, status, priority, due_on, assignee_id, project, images, kind, reviewer_id)
  on public.dev_board_tasks to authenticated;
-- `position` пишет `dev_board_move`: она работает с правами вызывающего
grant update (title, description, status, priority, due_on, assignee_id, project, images, kind, reviewer_id, position, archived_at)
  on public.dev_board_tasks to authenticated;

create function public.dev_board_unrelease()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.released_at := null;
  return new;
end;
$$;

create trigger dev_board_tasks_unrelease before update on public.dev_board_tasks
  for each row
  when (new.released_at is not null and new.status in ('backlog', 'in_progress'))
  execute function public.dev_board_unrelease();

-- ── История ──────────────────────────────────────────────────────────────
create table public.dev_board_events (
  id bigint generated always as identity primary key,
  task_id uuid not null references public.dev_board_tasks(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  field text not null check (field in (
    'created', 'title', 'description', 'images', 'status', 'priority', 'due_on', 'assignee_id',
    'reviewer_id', 'project', 'kind', 'archived', 'released', 'returned')),
  old_value text,
  new_value text,
  created_at timestamptz not null default now()
);

create index dev_board_events_task_idx on public.dev_board_events (task_id, id);
create index dev_board_events_actor_idx on public.dev_board_events (actor_id);

alter table public.dev_board_events enable row level security;
create policy dev_board_events_read on public.dev_board_events
  for select to authenticated using ((select public.dev_board_can_access()));

revoke all on public.dev_board_events from public, anon, authenticated;
grant select on public.dev_board_events to authenticated;

-- Definer: писать в историю клиент не может. Поля, которые сохраняются по мере
-- набора, за 10 минут дают одну запись; остальные не склеиваем, иначе пропала бы
-- пара «готово и обратно»
create function public.dev_board_log()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  c_actor constant uuid := (select auth.uid());
  c_typed constant text[] := array['title', 'description', 'images', 'project'];
  v_change record;
  v_last public.dev_board_events%rowtype;
begin
  if tg_op = 'INSERT' then
    insert into public.dev_board_events (task_id, actor_id, field) values (new.id, c_actor, 'created');
    return null;
  end if;

  for v_change in
    select * from (values
      ('title', old.title is distinct from new.title, null, null),
      ('description', old.description is distinct from new.description, null, null),
      ('images', old.images is distinct from new.images, null, null),
      ('status', old.status is distinct from new.status, old.status, new.status),
      ('priority', old.priority is distinct from new.priority, old.priority, new.priority),
      ('due_on', old.due_on is distinct from new.due_on, old.due_on::text, new.due_on::text),
      ('assignee_id', old.assignee_id is distinct from new.assignee_id, old.assignee_id::text, new.assignee_id::text),
      ('reviewer_id', old.reviewer_id is distinct from new.reviewer_id, old.reviewer_id::text, new.reviewer_id::text),
      ('project', old.project is distinct from new.project, old.project, new.project),
      ('kind', old.kind is distinct from new.kind, old.kind, new.kind),
      ('archived', old.archived_at is distinct from new.archived_at, old.archived_at::text, new.archived_at::text),
      ('released', old.released_at is distinct from new.released_at, old.released_at::text, new.released_at::text)
    ) as c(field, changed, old_value, new_value)
    where changed
  loop
    select * into v_last from public.dev_board_events where task_id = new.id order by id desc limit 1;
    if v_change.field = any (c_typed) and v_last.field = v_change.field
       and v_last.actor_id is not distinct from c_actor and v_last.created_at > now() - interval '10 minutes' then
      update public.dev_board_events set new_value = v_change.new_value, created_at = now() where id = v_last.id;
    else
      insert into public.dev_board_events (task_id, actor_id, field, old_value, new_value)
      values (new.id, c_actor, v_change.field, v_change.old_value, v_change.new_value);
    end if;
  end loop;
  return null;
end;
$$;

create trigger dev_board_tasks_log after insert or update on public.dev_board_tasks
  for each row execute function public.dev_board_log();

-- ── Проверка и выкладка ──────────────────────────────────────────────────
-- Definer: причину возврата пишет в историю. Комментарий автор может удалить,
-- запись истории — нет
create function public.dev_board_review(p_id uuid, p_accept boolean, p_reason text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_reason text := btrim(coalesce(p_reason, ''), E' \t\r\n');
begin
  if not public.dev_board_can_access() then
    raise exception 'Нет доступа к доске' using errcode = '42501';
  end if;
  if p_accept is null then
    raise exception 'Нужно решение: принять или вернуть' using errcode = '22023';
  end if;
  if not p_accept and char_length(v_reason) not between 1 and 2000 then
    raise exception 'Нужна причина, до 2000 знаков' using errcode = '22023';
  end if;

  -- Та же блокировка, что у `dev_board_move`, и до блокировки строки: иначе взаимная блокировка
  perform pg_advisory_xact_lock(hashtext('dev_board_move'));
  perform 1 from public.dev_board_tasks
    where id = p_id and status = 'review' and archived_at is null for update;
  if not found then
    raise exception 'Этап уже изменили' using errcode = 'P0001';
  end if;

  if not p_accept then
    insert into public.dev_board_events (task_id, actor_id, field, new_value)
    values (p_id, (select auth.uid()), 'returned', v_reason);
    insert into public.dev_board_comments (task_id, body) values (p_id, 'Вернули на доработку: ' || v_reason);
  end if;
  perform public.dev_board_move(p_id, case when p_accept then 'done' else 'in_progress' end);
end;
$$;

-- Отмечает только ждущих выкладки, возвращает их число
create function public.dev_board_mark_released(p_ids uuid[])
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  if not public.dev_board_can_access() then
    raise exception 'Нет доступа к доске' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtext('dev_board_move'));
  update public.dev_board_tasks set released_at = now()
   where id = any (p_ids) and status = 'review' and released_at is null and archived_at is null;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- Имена для показа: автор мог потерять доступ или никогда его не иметь.
-- Назначить можно только людей из `dev_board_people`
create function public.dev_board_authors()
returns table (user_id uuid, name text)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, coalesce(nullif(btrim(p.name), ''), 'Без имени')
    from public.profiles p
   where (select public.dev_board_can_access())
     and p.id in (
       select created_by from public.dev_board_tasks
       union select reviewer_id from public.dev_board_tasks
       union select author_id from public.dev_board_comments
       union select actor_id from public.dev_board_events)
   order by 2, 1;
$$;

revoke execute on function public.dev_board_unrelease() from public, anon, authenticated;
revoke execute on function public.dev_board_log() from public, anon, authenticated;
revoke execute on function public.dev_board_review(uuid, boolean, text) from public, anon;
revoke execute on function public.dev_board_mark_released(uuid[]) from public, anon;
revoke execute on function public.dev_board_authors() from public, anon;
grant execute on function public.dev_board_review(uuid, boolean, text) to authenticated;
grant execute on function public.dev_board_mark_released(uuid[]) to authenticated;
grant execute on function public.dev_board_authors() to authenticated;
