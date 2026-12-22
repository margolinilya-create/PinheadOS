-- Доска задач: обсуждение в задаче и скриншоты.
--
-- Доступ прежний — `dev_board_can_access()`: активные и одобренные
-- администратор и директор. Автора и время комментария ставит база: клиенту
-- открыты на вставку только задача, текст и скриншоты. Комментарий не правят,
-- удалить можно только свой.
--
-- Скриншоты лежат в закрытом бакете `dev-board`, строки хранят их ключи —
-- только вида `<uuid>.<png|jpg|webp>`: ключ с `../` увёл бы чтение в другой бакет.
-- Загружать и удалять файлы может тот же круг людей, удалять — только те,
-- на которые не ссылается ни задача, ни комментарий.
--
-- ПРИМЕНЕНИЕ — до выкладки сайта: сухой прогон (`begin; … rollback;`),
-- применение, `notify pgrst, 'reload schema'`. Прежний сайт с новой базой
-- работает, новый с прежней — нет.
--
-- Откат: сначала прежний сайт, затем новая миграция с `drop table
-- dev_board_comments`, `alter table dev_board_tasks drop column images`
-- и снятием четырёх политик `dev_board_files_*` на `storage.objects`.

alter table public.dev_board_tasks
  add column images text[] not null default '{}' check (
    cardinality(images) <= 10
    and '' <> all (images)
    and array_to_string(images, ',', '?') ~ '^([0-9a-f-]{36}\.(png|jpg|webp)(,[0-9a-f-]{36}\.(png|jpg|webp))*)?$'
  );

create table public.dev_board_comments (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.dev_board_tasks(id) on delete cascade,
  body text not null default '' check (char_length(body) <= 5000),
  images text[] not null default '{}' check (
    cardinality(images) <= 10
    and '' <> all (images)
    and array_to_string(images, ',', '?') ~ '^([0-9a-f-]{36}\.(png|jpg|webp)(,[0-9a-f-]{36}\.(png|jpg|webp))*)?$'
  ),
  author_id uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint dev_board_comments_not_empty check (btrim(body) <> '' or cardinality(images) > 0)
);

create index dev_board_comments_task_idx on public.dev_board_comments (task_id, created_at);
create index dev_board_comments_author_idx on public.dev_board_comments (author_id);

alter table public.dev_board_comments enable row level security;

create policy dev_board_comments_read on public.dev_board_comments
  for select to authenticated using ((select public.dev_board_can_access()));
create policy dev_board_comments_insert on public.dev_board_comments
  for insert to authenticated with check ((select public.dev_board_can_access()));
create policy dev_board_comments_delete on public.dev_board_comments
  for delete to authenticated
  using ((select public.dev_board_can_access()) and author_id = (select auth.uid()));

-- Supabase по умолчанию раздаёт права на новые объекты и anon, и authenticated
revoke all on public.dev_board_comments from public, anon, authenticated;
grant select, delete on public.dev_board_comments to authenticated;
grant insert (task_id, body, images) on public.dev_board_comments to authenticated;

-- ── Скриншоты ────────────────────────────────────────────────────────────
-- SVG не принимаем: он может нести скрипт
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('dev-board', 'dev-board', false, 10485760, array['image/png', 'image/jpeg', 'image/webp']);

create policy dev_board_files_select on storage.objects
  for select to authenticated
  using (bucket_id = 'dev-board' and (select public.dev_board_can_access()));
create policy dev_board_files_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'dev-board' and (select public.dev_board_can_access()));
create policy dev_board_files_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'dev-board' and (select public.dev_board_can_access())
         and not exists (select 1 from public.dev_board_tasks t where objects.name = any (t.images))
         and not exists (select 1 from public.dev_board_comments c where objects.name = any (c.images)));

-- Restrictive: разрешающие политики складываются через OR, и правило соседнего
-- бакета «своё можно менять» позволило бы перенести файл отсюда в открытый бакет
create policy dev_board_files_no_update on storage.objects
  as restrictive
  for update to authenticated
  using (bucket_id <> 'dev-board')
  with check (bucket_id <> 'dev-board');
