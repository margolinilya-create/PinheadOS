-- Проба 20261223150000_order_v4_postpay: кто отмечает постоплату. Всё откатывается.
-- ОЖИДАНИЕ: ERROR  PROBE_RESULT fails=0 total=9 {}

begin;
set local lock_timeout = '3s';
set local statement_timeout = '30s';

create temp table probe(n text, ok boolean, info text);
grant all on probe to public;
insert into public.profiles (id, name, email, role, approved, active, is_sales, is_ms) values
  ('00000000-0000-4000-8000-0000000000d1','Автор','d1@probe.test','manager',true,true,true,false),
  ('00000000-0000-4000-8000-0000000000d2','Другой продавец','d2@probe.test','manager',true,true,true,false),
  ('00000000-0000-4000-8000-0000000000d3','МС','d3@probe.test','manager',true,true,false,true),
  ('00000000-0000-4000-8000-0000000000d4','РОП','d4@probe.test','rop',true,true,false,false),
  ('00000000-0000-4000-8000-0000000000d5','Отключён','d5@probe.test','rop',true,false,true,false);
-- Строку сотрудника мог завести триггер профиля
update public.erp_employees set role = 'manager' where profile_id = '00000000-0000-4000-8000-0000000000d3';
insert into public.erp_employees (profile_id, full_name, role)
  select '00000000-0000-4000-8000-0000000000d3','МС','manager'
   where not exists (select 1 from public.erp_employees where profile_id = '00000000-0000-4000-8000-0000000000d3');
insert into public.orders (id, order_number, schema_version, status, created_by, data) values
  ('00000000-0000-4000-8000-0000000001d1','PROBE-PP1',4,'draft','00000000-0000-4000-8000-0000000000d1','{}'),
  ('00000000-0000-4000-8000-0000000001d2','PROBE-PP2',4,'ready_to_launch','00000000-0000-4000-8000-0000000000d1','{}'),
  ('00000000-0000-4000-8000-0000000001d3','PROBE-PP3',4,'production','00000000-0000-4000-8000-0000000000d1','{}'),
  ('00000000-0000-4000-8000-0000000001d4','PROBE-PP4',4,'ready_to_launch','00000000-0000-4000-8000-0000000000d3','{}');

-- want: вид оплаты из ответа либо код отказа
create function pg_temp.p(who text, name text, want text, ord text, kind text) returns void language plpgsql as $$
declare got text; msg text := '';
begin
  perform set_config('request.jwt.claims', json_build_object('sub','00000000-0000-4000-8000-0000000000'||who,'role','authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000'||who, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  set local role authenticated;
  begin
    got := coalesce(public.order_v4_set_payment(('00000000-0000-4000-8000-0000000001'||ord)::uuid, kind) ->> 'paid_kind', 'null');
  exception when others then got := sqlstate; msg := sqlerrm;
  end;
  reset role;
  insert into probe values (name, got = want, got || ' ' || msg);
end $$;

select pg_temp.p('d1','автор в черновике','post','d1','post');
-- Той же пробе: дата оплаты стоит (её читает проверка запуска), событие с автором — в журнале
update probe set ok = ok
    and exists (select 1 from public.orders where order_number = 'PROBE-PP1' and paid_at is not null)
    and 1 = (select count(*) from public.order_events
              where order_id = '00000000-0000-4000-8000-0000000001d1' and payment_kind = 'post' and actor = '00000000-0000-4000-8000-0000000000d1')
  where n = 'автор в черновике';
select pg_temp.p('d1','постоплату сменили на полную','full','d1','full');
select pg_temp.p('d2','чужой продавец','42501','d1','post');
select pg_temp.p('d3','МС перед запуском','post','d2','post');
select pg_temp.p('d3','МС на своём заказе','42501','d4','post');
select pg_temp.p('d4','руководство продаж','post','d4','post');
select pg_temp.p('d5','отключённый','42501','d1','post');
select pg_temp.p('d1','после запуска','P0001','d3','post');
select pg_temp.p('d1','неизвестный вид','22023','d1','later');

do $$
declare v_fails int; v_total int; v_map jsonb;
begin
  select count(*) filter (where not ok), count(*), coalesce(jsonb_object_agg(n, info) filter (where not ok), '{}')
    into v_fails, v_total, v_map from probe;
  raise exception 'PROBE_RESULT fails=% total=% %', v_fails, v_total, v_map::text;
end;
$$;
rollback;
