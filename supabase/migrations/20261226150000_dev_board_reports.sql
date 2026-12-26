-- «Сообщить о проблеме» — всем сотрудникам: сообщение становится задачей в очереди доски.
--
-- Саму доску сотрудник не видит: пишет через `dev_board_report`, а номер
-- и состояние своих сообщений читает через `dev_board_my_reports`. Право —
-- любой активный и одобренный профиль. Сообщение отличает от карточки доски
-- заполненный `reported_screen`: клиент в эту колонку не пишет.
--
-- Скриншот грузится до отправки, поэтому сотруднику открыт бакет `dev-board`,
-- но только на свои файлы, ещё ни к чему не приложенные, и не больше двадцати за сутки:
-- брошенные файлы (закрыли вкладку до отправки) никто не убирает, и лимит без срока
-- со временем запретил бы человеку скриншоты навсегда.
--
-- ПРИМЕНЕНИЕ — после 20261226090000 и до выкладки сайта: сухой прогон
-- (`begin; … rollback;`), применение, `notify pgrst, 'reload schema'`, проба
-- `supabase/probes/dev_board_reports.sql`. Прежний сайт с новой базой работает.
--
-- Откат — сначала прежний сайт, затем `supabase/rollout/r2612b/rollback.sql`.
-- Присланные сообщения остаются на доске.

create function public.dev_board_can_report()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
     where id = (select auth.uid()) and active is true and approved is true);
$$;

-- ── Скриншоты ────────────────────────────────────────────────────────────
-- Definer: сотрудник не видит ни задач, ни чужих файлов, а подзапрос
-- к `storage.objects` в её же политике зациклил бы проверку. `execute` открыт
-- всем вошедшим: политики соседних бакетов складываются с этими, и без него
-- падало бы чтение файлов заказов
create function public.dev_board_file_attached(p_name text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.dev_board_tasks where p_name = any (images))
      or exists (select 1 from public.dev_board_comments where p_name = any (images));
$$;

create function public.dev_board_loose_files()
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select count(*)::integer
    from storage.objects o
   where o.bucket_id = 'dev-board'
     and coalesce(o.owner_id, o.owner::text) = (select auth.uid())::text
     and o.created_at > now() - interval '1 day'
     and not public.dev_board_file_attached(o.name);
$$;

create policy dev_board_own_files_select on storage.objects
  for select to authenticated
  using (bucket_id = 'dev-board'
         and coalesce(owner_id, owner::text) = (select auth.uid())::text
         and (select public.dev_board_can_report())
         and not public.dev_board_file_attached(name));
create policy dev_board_own_files_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'dev-board'
              and name ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\.(png|jpg|webp)$'
              and coalesce(owner_id, owner::text) = (select auth.uid())::text
              and (select public.dev_board_can_report())
              and (select public.dev_board_loose_files()) < 20);
create policy dev_board_own_files_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'dev-board'
         and coalesce(owner_id, owner::text) = (select auth.uid())::text
         and (select public.dev_board_can_report())
         and not public.dev_board_file_attached(name));

-- ── Сообщения ────────────────────────────────────────────────────────────
-- Возвращает номер задачи. Длину текста, адрес экрана и ключи файлов проверяют
-- ограничения таблицы. P0001 — слишком много сообщений, P0002 — скриншот недоступен
create function public.dev_board_report(
  p_title text, p_details text, p_kind text, p_screen text, p_build text, p_images text[] default '{}'
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  c_user constant uuid := (select auth.uid());
  c_title constant text := btrim(coalesce(p_title, ''), E' \t\r\n');
  c_details constant text := btrim(coalesce(p_details, ''), E' \t\r\n');
  c_images constant text[] := coalesce(p_images, '{}');
  v_number integer;
  v_hour integer;
  v_day integer;
  v_files integer;
begin
  if not public.dev_board_can_report() then
    raise exception 'Нет доступа' using errcode = '42501';
  end if;
  if c_title = '' or p_screen is null or p_kind is null or p_kind not in ('bug', 'idea') or cardinality(c_images) > 5 then
    raise exception 'Неверное сообщение' using errcode = '22023';
  end if;

  -- Отдельной командой: подсчёт ниже должен увидеть то, что записал предыдущий владелец блокировки
  perform pg_advisory_xact_lock(hashtext('dev_board_report'), hashtext(c_user::text));

  -- Ответ потерялся в сети, человек нажал ещё раз: второй задачи не заводим
  select number into v_number from public.dev_board_tasks
   where created_by = c_user and reported_screen is not null and created_at > now() - interval '10 minutes'
     and title = c_title and description = c_details and images = c_images
   order by number desc limit 1;
  if found then
    return v_number;
  end if;

  select count(*) filter (where created_at > now() - interval '1 hour'), count(*) into v_hour, v_day
    from public.dev_board_tasks
   where created_by = c_user and reported_screen is not null and created_at > now() - interval '1 day';
  if v_hour >= 10 or v_day >= 30 then
    raise exception 'Слишком много сообщений' using errcode = 'P0001';
  end if;

  -- Повтор ключа, чужой, приложенный или несуществующий файл дают меньшее число
  select count(*) into v_files from storage.objects o
   where o.bucket_id = 'dev-board' and o.name = any (c_images)
     and coalesce(o.owner_id, o.owner::text) = c_user::text
     and not public.dev_board_file_attached(o.name);
  if v_files <> cardinality(c_images) then
    raise exception 'Скриншот недоступен' using errcode = 'P0002';
  end if;

  insert into public.dev_board_tasks (title, description, kind, images, created_by, reviewer_id, reported_screen, reported_build)
  values (c_title, c_details, p_kind, c_images, c_user,
          case when public.dev_board_can_access() then c_user end, p_screen, p_build)
  returning number into v_number;
  return v_number;
end;
$$;

create function public.dev_board_my_reports()
returns table (number integer, title text, kind text, status text, archived boolean, created_at timestamptz)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.dev_board_can_report() then
    raise exception 'Нет доступа' using errcode = '42501';
  end if;
  return query
    select t.number, t.title, t.kind, t.status, t.archived_at is not null, t.created_at
      from public.dev_board_tasks t
     where t.created_by = (select auth.uid()) and t.reported_screen is not null
     order by t.number desc
     limit 20;
end;
$$;

revoke execute on function public.dev_board_can_report() from public, anon;
revoke execute on function public.dev_board_file_attached(text) from public, anon;
revoke execute on function public.dev_board_loose_files() from public, anon;
revoke execute on function public.dev_board_report(text, text, text, text, text, text[]) from public, anon;
revoke execute on function public.dev_board_my_reports() from public, anon;
grant execute on function public.dev_board_can_report() to authenticated;
grant execute on function public.dev_board_file_attached(text) to authenticated;
grant execute on function public.dev_board_loose_files() to authenticated;
grant execute on function public.dev_board_report(text, text, text, text, text, text[]) to authenticated;
grant execute on function public.dev_board_my_reports() to authenticated;
