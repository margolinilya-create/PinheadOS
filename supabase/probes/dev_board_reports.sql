-- Проба 20261226150000_dev_board_reports: сообщения сотрудников и их скриншоты. Всё откатывается.
-- ОЖИДАНИЕ: ERROR  PROBE_RESULT fails=0 total=44 {}

begin;
set local lock_timeout = '3s';
set local statement_timeout = '30s';
-- Storage запрещает прямое удаление строк; здесь проверяем только правила доступа
set local storage.allow_delete_query = 'true';

create temp table probe(n text, ok boolean, info text);
grant all on probe to public;
insert into public.profiles (id, name, email, role, approved, active) values
  ('00000000-0000-4000-8000-0000000000a1','Проба админ','a1@probe.test','admin',true,true),
  ('00000000-0000-4000-8000-0000000000a2','Проба директор','a2@probe.test','director',true,true),
  ('00000000-0000-4000-8000-0000000000b1','Проба менеджер','b1@probe.test','manager',true,true),
  ('00000000-0000-4000-8000-0000000000b2','Проба отключённый','b2@probe.test','manager',true,false),
  ('00000000-0000-4000-8000-0000000000b3','Проба не одобрен','b3@probe.test','manager',false,true),
  ('00000000-0000-4000-8000-0000000000b4','Проба сосед','b4@probe.test','production',true,true);

-- f1, f2 — свободные файлы менеджера, f3 — уже приложен к его сообщению, f4 — файл соседа.
-- Владелец f2 записан только в старой колонке `owner`
insert into storage.objects (bucket_id, name, owner_id, owner) values
  ('dev-board','00000000-0000-4000-8000-0000000000f1.png','00000000-0000-4000-8000-0000000000b1',null),
  ('dev-board','00000000-0000-4000-8000-0000000000f2.png',null,'00000000-0000-4000-8000-0000000000b1'),
  ('dev-board','00000000-0000-4000-8000-0000000000f3.png','00000000-0000-4000-8000-0000000000b1',null),
  ('dev-board','00000000-0000-4000-8000-0000000000f4.png','00000000-0000-4000-8000-0000000000b4',null);
-- d1 — сообщение менеджера, d2 — сообщение соседа, d3 — карточка, которую менеджер завёл, ещё будучи администратором
insert into public.dev_board_tasks (id, title, created_by, reviewer_id, reported_screen, images, created_at) values
  ('00000000-0000-4000-8000-0000000000d1','Проба моё','00000000-0000-4000-8000-0000000000b1',null,'/sales',array['00000000-0000-4000-8000-0000000000f3.png'],now() - interval '2 days'),
  ('00000000-0000-4000-8000-0000000000d2','Проба чужое','00000000-0000-4000-8000-0000000000b4',null,'/sales','{}',now() - interval '2 days'),
  ('00000000-0000-4000-8000-0000000000d3','Проба с доски','00000000-0000-4000-8000-0000000000b1',null,null,'{}',now() - interval '2 days');

-- `pre` и `q` идут от имени `who`, результат откатывается. `q` начинается с select — сверяем значение,
-- иначе: 'ok' — затронуло строку, 'none' — строк не видно, 'deny' — 42501, другое — код ошибки
create function pg_temp.p(who text, name text, want text, q text, pre text default null) returns void language plpgsql as $$
declare got text; c int; msg text := '';
begin
  perform set_config('request.jwt.claims', case when who = 'anon' then '' else json_build_object('sub','00000000-0000-4000-8000-0000000000'||who,'role','authenticated')::text end, true);
  perform set_config('request.jwt.claim.sub', case when who = 'anon' then '' else '00000000-0000-4000-8000-0000000000'||who end, true);
  perform set_config('request.jwt.claim.role', case when who = 'anon' then 'anon' else 'authenticated' end, true);
  if who = 'anon' then set local role anon; else set local role authenticated; end if;
  begin
    if pre is not null then execute pre; end if;
    if q ~* '^\s*select' then
      execute q into got;
    else
      execute q; get diagnostics c = row_count;
      got := case when c > 0 then 'ok' else 'none' end;
    end if;
    raise exception using errcode = 'P0999', message = coalesce(got, 'null');
  exception
    when sqlstate 'P0999' then got := sqlerrm;
    when insufficient_privilege then got := 'deny'; msg := sqlerrm;
    when others then got := sqlstate; msg := sqlerrm;
  end;
  reset role;
  insert into probe values (name, got = want, got || ' ' || msg);
end $$;

-- Отправка. Менеджер строк доски не видит, поэтому результат читаем через «мои сообщения» и служебные функции
create function pg_temp.sent(p_field text) returns text language sql security definer as
  $$ select to_jsonb(t)->>p_field from public.dev_board_tasks t where title = 'Проба новое' order by number desc limit 1 $$;
create function pg_temp.spam(p_count int, p_age interval, p_screen text default '/x') returns void language sql security definer as
  $$ insert into public.dev_board_tasks (title, created_by, reviewer_id, reported_screen, created_at)
     select 'Проба поток '||i, '00000000-0000-4000-8000-0000000000b1', null, p_screen, now() - p_age from generate_series(1, p_count) i $$;
create function pg_temp.files(p_count int, p_age interval default '0') returns void language sql security definer as
  $$ insert into storage.objects (bucket_id, name, owner_id, created_at)
     select 'dev-board', gen_random_uuid()||'.png', '00000000-0000-4000-8000-0000000000b1', now() - p_age from generate_series(1, p_count) $$;
grant execute on function pg_temp.sent(text), pg_temp.spam(int, interval, text), pg_temp.files(int, interval) to public;

select pg_temp.p('b1','менеджер отправляет','true',$q$select (public.dev_board_report('Проба новое','','bug','/sales/1?tab=price','abc') = pg_temp.sent('number')::int)::text$q$);
select pg_temp.p('b1','этап — очередь','backlog',$q$select pg_temp.sent('status')$q$,$q$select public.dev_board_report('Проба новое','','bug','/sales','abc')$q$);
select pg_temp.p('b1','проверяющий пуст','null',$q$select pg_temp.sent('reviewer_id')$q$,$q$select public.dev_board_report('Проба новое','','bug','/sales','abc')$q$);
select pg_temp.p('a1','у администратора проверяющий — он сам','00000000-0000-4000-8000-0000000000a1',$q$select pg_temp.sent('reviewer_id')$q$,$q$select public.dev_board_report('Проба новое','','idea','/sales','abc')$q$);
select pg_temp.p('b1','автор — отправитель','00000000-0000-4000-8000-0000000000b1',$q$select pg_temp.sent('created_by')$q$,$q$select public.dev_board_report('Проба новое','','bug','/sales','abc')$q$);
select pg_temp.p('b1','свои скриншоты прикладываются','2',$q$select jsonb_array_length(pg_temp.sent('images')::jsonb)::text$q$,$q$select public.dev_board_report('Проба новое','','bug','/sales','abc',array['00000000-0000-4000-8000-0000000000f1.png','00000000-0000-4000-8000-0000000000f2.png'])$q$);
select pg_temp.p('b1','повтор после обрыва не создаёт второе','true',$q$select (public.dev_board_report('Проба новое','а','bug','/sales','abc',array['00000000-0000-4000-8000-0000000000f1.png']) = pg_temp.sent('number')::int)::text$q$,$q$select public.dev_board_report('Проба новое','а','bug','/sales','abc',array['00000000-0000-4000-8000-0000000000f1.png'])$q$);
select pg_temp.p('b2','отключённый','deny',$q$select public.dev_board_report('Проба','','bug','/sales','abc')::text$q$);
select pg_temp.p('b3','не одобренный','deny',$q$select public.dev_board_report('Проба','','bug','/sales','abc')::text$q$);
select pg_temp.p('anon','аноним','deny',$q$select public.dev_board_report('Проба','','bug','/sales','abc')::text$q$);

-- Что отправить нельзя
select pg_temp.p('b1','тип «задача»','22023',$q$select public.dev_board_report('Проба','','task','/sales','abc')::text$q$);
select pg_temp.p('b1','пустое название','22023',$q$select public.dev_board_report(E' \n','','bug','/sales','abc')::text$q$);
select pg_temp.p('b1','нет экрана','22023',$q$select public.dev_board_report('Проба','','bug',null,'abc')::text$q$);
select pg_temp.p('b1','экран с чужим адресом','23514',$q$select public.dev_board_report('Проба','','bug','//evil.test','abc')::text$q$);
select pg_temp.p('b1','экран со схемой','23514',$q$select public.dev_board_report('Проба','','bug','javascript:alert(1)','abc')::text$q$);
select pg_temp.p('b1','чужой файл','P0002',$q$select public.dev_board_report('Проба','','bug','/sales','abc',array['00000000-0000-4000-8000-0000000000f4.png'])::text$q$);
select pg_temp.p('b1','уже приложенный файл','P0002',$q$select public.dev_board_report('Проба','','bug','/sales','abc',array['00000000-0000-4000-8000-0000000000f3.png'])::text$q$);
select pg_temp.p('b1','один файл дважды','P0002',$q$select public.dev_board_report('Проба','','bug','/sales','abc',array['00000000-0000-4000-8000-0000000000f1.png','00000000-0000-4000-8000-0000000000f1.png'])::text$q$);
select pg_temp.p('b1','файла нет','P0002',$q$select public.dev_board_report('Проба','','bug','/sales','abc',array['00000000-0000-4000-8000-0000000000ff.png'])::text$q$);
select pg_temp.p('b1','шесть файлов','22023',$q$select public.dev_board_report('Проба','','bug','/sales','abc',array_fill('00000000-0000-4000-8000-0000000000f1.png'::text,array[6]))::text$q$);

-- Лимиты: 10 в час, 30 в сутки, карточки с доски не в счёт
select pg_temp.p('b1','одиннадцатое за час','P0001',$q$select public.dev_board_report('Проба','','bug','/sales','abc')::text$q$,$q$select pg_temp.spam(10, '1 minute')$q$);
select pg_temp.p('b1','тридцать первое за сутки','P0001',$q$select public.dev_board_report('Проба','','bug','/sales','abc')::text$q$,$q$select pg_temp.spam(30, '3 hours')$q$);
select pg_temp.p('b1','карточки с доски не в счёт','true',$q$select (public.dev_board_report('Проба','','bug','/sales','abc') > 0)::text$q$,$q$select pg_temp.spam(30, '1 minute', null)$q$);

-- Мои сообщения и закрытая доска
select pg_temp.p('b1','видно только своё','Проба моё',$q$select string_agg(title, ',') from public.dev_board_my_reports()$q$);
select pg_temp.p('a2','у директора без сообщений пусто','0',$q$select count(*)::text from public.dev_board_my_reports()$q$);
select pg_temp.p('b2','отключённый: мои сообщения','deny',$q$select count(*)::text from public.dev_board_my_reports()$q$);
select pg_temp.p('anon','аноним: мои сообщения','deny',$q$select count(*)::text from public.dev_board_my_reports()$q$);
select pg_temp.p('b1','доску менеджер не видит','0',$q$select count(*)::text from public.dev_board_tasks$q$);
select pg_temp.p('b1','запись мимо функции','deny',$q$insert into public.dev_board_tasks (title) values ('Проба')$q$);

-- Скриншоты
select pg_temp.p('b1','своя загрузка','ok',$q$insert into storage.objects (bucket_id, name, owner_id) values ('dev-board','00000000-0000-4000-8000-0000000000fa.png','00000000-0000-4000-8000-0000000000b1')$q$);
select pg_temp.p('b1','загрузка от чужого имени','deny',$q$insert into storage.objects (bucket_id, name, owner_id) values ('dev-board','00000000-0000-4000-8000-0000000000fa.png','00000000-0000-4000-8000-0000000000b4')$q$);
select pg_temp.p('b1','ключ с папкой','deny',$q$insert into storage.objects (bucket_id, name, owner_id) values ('dev-board','a/00000000-0000-4000-8000-0000000000fa.png','00000000-0000-4000-8000-0000000000b1')$q$);
select pg_temp.p('b2','отключённый загружает','deny',$q$insert into storage.objects (bucket_id, name, owner_id) values ('dev-board','00000000-0000-4000-8000-0000000000fa.png','00000000-0000-4000-8000-0000000000b2')$q$);
select pg_temp.p('b1','двадцать первый неприложенный','deny',$q$insert into storage.objects (bucket_id, name, owner_id) values ('dev-board','00000000-0000-4000-8000-0000000000fa.png','00000000-0000-4000-8000-0000000000b1')$q$,$q$select pg_temp.files(18)$q$);
select pg_temp.p('b1','брошенные позавчера загрузке не мешают','ok',$q$insert into storage.objects (bucket_id, name, owner_id) values ('dev-board','00000000-0000-4000-8000-0000000000fa.png','00000000-0000-4000-8000-0000000000b1')$q$,$q$select pg_temp.files(20, '2 days')$q$);
select pg_temp.p('b1','читает только свои неприложенные','2',$q$select count(*)::text from storage.objects where bucket_id='dev-board'$q$);
select pg_temp.p('b1','удаляет свой неприложенный','ok',$q$delete from storage.objects where bucket_id='dev-board' and name='00000000-0000-4000-8000-0000000000f1.png'$q$);
select pg_temp.p('b1','приложенный не удаляет','none',$q$delete from storage.objects where bucket_id='dev-board' and name='00000000-0000-4000-8000-0000000000f3.png'$q$);
select pg_temp.p('b1','чужой не удаляет','none',$q$delete from storage.objects where bucket_id='dev-board' and name='00000000-0000-4000-8000-0000000000f4.png'$q$);
select pg_temp.p('b1','файл не переносит','none',$q$update storage.objects set bucket_id='erp-attachments' where bucket_id='dev-board'$q$);
select pg_temp.p('a1','доска читает все скриншоты','4',$q$select count(*)::text from storage.objects where bucket_id='dev-board' and name like '00000000-0000-4000-8000-0000000000f_.png'$q$);
select pg_temp.p('a1','доска: приложенный не удаляется','none',$q$delete from storage.objects where bucket_id='dev-board' and name='00000000-0000-4000-8000-0000000000f3.png'$q$);
-- Правила складываются: ключи соседних бакетов не должны ронять проверку
select pg_temp.p('b1','соседние бакеты читаются без ошибки','true',$q$select (count(*) >= 0)::text from storage.objects where bucket_id in ('order-artworks','erp-attachments','sku-photos')$q$);
select pg_temp.p('anon','аноним: скриншоты','0',$q$select count(*)::text from storage.objects where bucket_id='dev-board'$q$);

do $$
declare v_fails int; v_total int; v_map jsonb;
begin
  select count(*) filter (where not ok), count(*), coalesce(jsonb_object_agg(n, info) filter (where not ok), '{}')
    into v_fails, v_total, v_map from probe;
  raise exception 'PROBE_RESULT fails=% total=% %', v_fails, v_total, v_map::text;
end;
$$;
rollback;
