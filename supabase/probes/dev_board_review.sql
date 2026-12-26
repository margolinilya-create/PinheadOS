-- Проба 20261226090000_dev_board_review: номера, проверка, выкладка и история доски задач. Всё откатывается.
-- ОЖИДАНИЕ: ERROR  PROBE_RESULT fails=0 total=43 {}

begin;
set local lock_timeout = '3s';
set local statement_timeout = '30s';

create temp table probe(n text, ok boolean, info text);
grant all on probe to public;
insert into public.profiles (id, name, email, role, approved, active) values
  ('00000000-0000-4000-8000-0000000000a1','Проба админ','a1@probe.test','admin',true,true),
  ('00000000-0000-4000-8000-0000000000a2','Проба директор','a2@probe.test','director',true,true),
  ('00000000-0000-4000-8000-0000000000b1','Проба менеджер','b1@probe.test','manager',true,true),
  ('00000000-0000-4000-8000-0000000000b2','Проба отключённый','b2@probe.test','admin',true,false),
  ('00000000-0000-4000-8000-0000000000b3','Проба не одобрен','b3@probe.test','admin',false,true);

-- e1 — на проверке, e2 — на проверке и на сайте, e3 — в работе, e4 — готова и на сайте, e5 — на проверке, но в архиве
insert into public.dev_board_tasks (id, title, status, created_by, reviewer_id, released_at, archived_at) values
  ('00000000-0000-4000-8000-0000000000e1','Проба 1','review','00000000-0000-4000-8000-0000000000a1',null,null,null),
  ('00000000-0000-4000-8000-0000000000e2','Проба 2','review','00000000-0000-4000-8000-0000000000a1',null,now(),null),
  ('00000000-0000-4000-8000-0000000000e3','Проба 3','in_progress','00000000-0000-4000-8000-0000000000b1',null,null,null),
  ('00000000-0000-4000-8000-0000000000e4','Проба 4','done','00000000-0000-4000-8000-0000000000a1',null,now(),null),
  ('00000000-0000-4000-8000-0000000000e5','Проба 5','review','00000000-0000-4000-8000-0000000000a1',null,null,now());

-- `pre` и `q` идут от имени `who`, результат откатывается. `q` начинается с select — сверяем значение,
-- иначе: 'ok' — затронуло строку, 'none' — строк не видно, 'deny' — 42501, другое — код ошибки
-- (428C9 — номер ведёт сама база)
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

-- Запросы сайта, который ещё не знает о новых колонках
select pg_temp.p('a1','прежний сайт: новая задача','ok',$q$insert into public.dev_board_tasks (title, description, status, priority, due_on, assignee_id, project, images) values ('Проба','','backlog','normal',null,null,'','{}')$q$);
select pg_temp.p('a1','прежний сайт: правка','ok',$q$update public.dev_board_tasks set title='Другое', priority='high', due_on='2027-01-10', project='OS' where id='00000000-0000-4000-8000-0000000000e3'$q$);
select pg_temp.p('a1','прежний сайт: архив','ok',$q$update public.dev_board_tasks set archived_at=now() where id='00000000-0000-4000-8000-0000000000e3'$q$);
select pg_temp.p('a1','прежний сайт: перенос','done',$q$select status from public.dev_board_tasks where id='00000000-0000-4000-8000-0000000000e3'$q$,$q$select public.dev_board_move('00000000-0000-4000-8000-0000000000e3','done')$q$);
select pg_temp.p('a1','прежний сайт: удаления нет','deny',$q$delete from public.dev_board_tasks where id='00000000-0000-4000-8000-0000000000e3'$q$);

-- Что клиент подделать не может
select pg_temp.p('a1','номер при вставке','428C9',$q$insert into public.dev_board_tasks (title, number) values ('Проба', 1)$q$);
select pg_temp.p('a1','номер правкой','428C9',$q$update public.dev_board_tasks set number=999999$q$);
select pg_temp.p('a1','чужой автор при вставке','deny',$q$insert into public.dev_board_tasks (title, created_by) values ('Проба','00000000-0000-4000-8000-0000000000a2')$q$);
select pg_temp.p('a1','чужой автор правкой','deny',$q$update public.dev_board_tasks set created_by='00000000-0000-4000-8000-0000000000a2'$q$);
select pg_temp.p('a1','отметка выкладки правкой','deny',$q$update public.dev_board_tasks set released_at=now()$q$);
select pg_temp.p('a1','экран сообщения правкой','deny',$q$update public.dev_board_tasks set reported_screen='/x'$q$);
select pg_temp.p('a1','история: вставка','deny',$q$insert into public.dev_board_events (task_id, field) values ('00000000-0000-4000-8000-0000000000e1','status')$q$);
select pg_temp.p('a1','история: правка','deny',$q$update public.dev_board_events set new_value='x'$q$);
select pg_temp.p('a1','история: удаление','deny',$q$delete from public.dev_board_events$q$);

-- Умолчания новой задачи
select pg_temp.p('a1','проверяющий — автор','true',$q$select (reviewer_id = created_by and kind = 'task' and number is not null)::text from public.dev_board_tasks where title='Проба новая'$q$,$q$insert into public.dev_board_tasks (title) values ('Проба новая')$q$);
select pg_temp.p('a1','тип вне списка','23514',$q$insert into public.dev_board_tasks (title, kind) values ('Проба','epic')$q$);

-- Принять и вернуть
select pg_temp.p('a2','принять','done',$q$select status from public.dev_board_tasks where id='00000000-0000-4000-8000-0000000000e2'$q$,$q$select public.dev_board_review('00000000-0000-4000-8000-0000000000e2',true)$q$);
select pg_temp.p('a2','вернуть: этап и отметка','in_progress null',$q$select status || ' ' || coalesce(released_at::text,'null') from public.dev_board_tasks where id='00000000-0000-4000-8000-0000000000e2'$q$,$q$select public.dev_board_review('00000000-0000-4000-8000-0000000000e2',false,'  Не так  ')$q$);
select pg_temp.p('a2','вернуть: причина в комментарии','Вернули на доработку: Не так',$q$select body from public.dev_board_comments where task_id='00000000-0000-4000-8000-0000000000e2' and author_id='00000000-0000-4000-8000-0000000000a2'$q$,$q$select public.dev_board_review('00000000-0000-4000-8000-0000000000e2',false,'  Не так  ')$q$);
select pg_temp.p('a2','вернуть: причина переживает удаление комментария','Не так',$q$select new_value from public.dev_board_events where task_id='00000000-0000-4000-8000-0000000000e2' and field='returned' and actor_id='00000000-0000-4000-8000-0000000000a2'$q$,$q$select public.dev_board_review('00000000-0000-4000-8000-0000000000e2',false,'Не так'); delete from public.dev_board_comments where task_id='00000000-0000-4000-8000-0000000000e2'$q$);
select pg_temp.p('a2','вернуть без причины','22023',$q$select public.dev_board_review('00000000-0000-4000-8000-0000000000e2',false,'  ')::text$q$);
select pg_temp.p('a2','принять не с проверки','P0001',$q$select public.dev_board_review('00000000-0000-4000-8000-0000000000e3',true)::text$q$);
select pg_temp.p('a2','принять из архива','P0001',$q$select public.dev_board_review('00000000-0000-4000-8000-0000000000e5',true)::text$q$);
select pg_temp.p('b1','менеджер принимает','deny',$q$select public.dev_board_review('00000000-0000-4000-8000-0000000000e2',true)::text$q$);
select pg_temp.p('b2','отключённый принимает','deny',$q$select public.dev_board_review('00000000-0000-4000-8000-0000000000e2',true)::text$q$);
select pg_temp.p('anon','аноним принимает','deny',$q$select public.dev_board_review('00000000-0000-4000-8000-0000000000e2',true)::text$q$);

-- На сайте
select pg_temp.p('a1','отметка — только ждущим на проверке','1',$q$select public.dev_board_mark_released(array(select id from public.dev_board_tasks where title like 'Проба _'))::text$q$);
select pg_temp.p('b1','менеджер отмечает выкладку','deny',$q$select public.dev_board_mark_released(array['00000000-0000-4000-8000-0000000000e1'::uuid])::text$q$);
select pg_temp.p('b3','не одобренный отмечает выкладку','deny',$q$select public.dev_board_mark_released(array['00000000-0000-4000-8000-0000000000e1'::uuid])::text$q$);
select pg_temp.p('a1','отметка доживает до «Готово»','true',$q$select (released_at is not null)::text from public.dev_board_tasks where id='00000000-0000-4000-8000-0000000000e2'$q$,$q$select public.dev_board_move('00000000-0000-4000-8000-0000000000e2','done')$q$);
select pg_temp.p('a1','из «Готово» в работу и на проверку — отметки нет','true',$q$select (released_at is null)::text from public.dev_board_tasks where id='00000000-0000-4000-8000-0000000000e4'$q$,$q$select public.dev_board_move('00000000-0000-4000-8000-0000000000e4','in_progress'); select public.dev_board_move('00000000-0000-4000-8000-0000000000e4','review')$q$);

-- История
select pg_temp.p('a1','этап: было и стало','in_progress>done',$q$select old_value || '>' || new_value from public.dev_board_events where task_id='00000000-0000-4000-8000-0000000000e3' and field='status' and actor_id='00000000-0000-4000-8000-0000000000a1'$q$,$q$select public.dev_board_move('00000000-0000-4000-8000-0000000000e3','done')$q$);
select pg_temp.p('a1','туда и обратно — две записи','2',$q$select count(*)::text from public.dev_board_events where task_id='00000000-0000-4000-8000-0000000000e3' and field='status'$q$,$q$select public.dev_board_move('00000000-0000-4000-8000-0000000000e3','done'); select public.dev_board_move('00000000-0000-4000-8000-0000000000e3','in_progress')$q$);
select pg_temp.p('a1','набор описания — одна запись без текста','1 null',$q$select count(*) || ' ' || coalesce(max(new_value),'null') from public.dev_board_events where task_id='00000000-0000-4000-8000-0000000000e3' and field='description'$q$,$q$update public.dev_board_tasks set description='а' where id='00000000-0000-4000-8000-0000000000e3'; update public.dev_board_tasks set description='аб' where id='00000000-0000-4000-8000-0000000000e3'$q$);
select pg_temp.p('a1','место внутри этапа не пишется','0',$q$select count(*)::text from public.dev_board_events where task_id in ('00000000-0000-4000-8000-0000000000e1','00000000-0000-4000-8000-0000000000e2') and field <> 'created'$q$,$q$select public.dev_board_move('00000000-0000-4000-8000-0000000000e2','review','00000000-0000-4000-8000-0000000000e1')$q$);
select pg_temp.p('a1','создание записано','a1',$q$select right(e.actor_id::text, 2) from public.dev_board_events e join public.dev_board_tasks t on t.id = e.task_id where t.title='Проба новая' and e.field='created'$q$,$q$insert into public.dev_board_tasks (title) values ('Проба новая')$q$);

-- Кто что видит
select pg_temp.p('b1','менеджер: задач, истории и имён нет','0 0 0',$q$select (select count(*) from public.dev_board_tasks) || ' ' || (select count(*) from public.dev_board_events) || ' ' || (select count(*) from public.dev_board_authors())$q$);
select pg_temp.p('b2','отключённый: истории нет','0',$q$select count(*)::text from public.dev_board_events$q$);
select pg_temp.p('anon','аноним: история','deny',$q$select count(*)::text from public.dev_board_events$q$);
select pg_temp.p('anon','аноним: имена','deny',$q$select count(*)::text from public.dev_board_authors()$q$);
select pg_temp.p('a1','имя автора без доски видно','Проба менеджер',$q$select name from public.dev_board_authors() where user_id='00000000-0000-4000-8000-0000000000b1'$q$);
select pg_temp.p('a1','автор без доски не в ответственных','0',$q$select count(*)::text from public.dev_board_people() where user_id='00000000-0000-4000-8000-0000000000b1'$q$);
select pg_temp.p('a1','функции триггеров напрямую не зовут','false',$q$select (has_function_privilege('authenticated','public.dev_board_log()','execute') or has_function_privilege('authenticated','public.dev_board_unrelease()','execute'))::text$q$);

do $$
declare v_fails int; v_total int; v_map jsonb;
begin
  select count(*) filter (where not ok), count(*), coalesce(jsonb_object_agg(n, info) filter (where not ok), '{}')
    into v_fails, v_total, v_map from probe;
  raise exception 'PROBE_RESULT fails=% total=% %', v_fails, v_total, v_map::text;
end;
$$;
rollback;
