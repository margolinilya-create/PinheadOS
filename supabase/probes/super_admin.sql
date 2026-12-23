-- Проба 20261223120000_super_admin: кто может трогать администраторов. Всё откатывается.
-- Ждём PROBE_RESULT total=26 failed=0.
begin;
create temp table probe(n text, ok boolean, info text) on commit drop;
grant all on probe to public;
insert into public.profiles (id, name, email, role, approved, active, is_super) values
  ('00000000-0000-4000-8000-0000000000a1','Супер 1','s1@probe.test','admin',true,true,true),
  ('00000000-0000-4000-8000-0000000000a2','Супер 2','s2@probe.test','admin',true,true,true),
  ('00000000-0000-4000-8000-0000000000b1','Админ 1','b1@probe.test','admin',true,true,false),
  ('00000000-0000-4000-8000-0000000000b2','Админ 2','b2@probe.test','admin',true,true,false),
  ('00000000-0000-4000-8000-0000000000c1','Сотрудник','c1@probe.test','manager',false,true,false),
  ('00000000-0000-4000-8000-0000000000c2','Сотрудник 2','c2@probe.test','manager',true,true,false);

insert into public.erp_role_permissions (role, permission, allowed) values ('director','staff.invite',true)
  on conflict (role, permission) do update set allowed = excluded.allowed;

-- want: 'ok' — прошло и затронуло строку, 'deny' — отказ 42501, 'none' — RLS не дал увидеть строку
create function pg_temp.t(who text, name text, want text, q text) returns void language plpgsql as $$
declare got text; c int; msg text := '';
begin
  perform set_config('request.jwt.claims', json_build_object('sub','00000000-0000-4000-8000-0000000000'||who,'role','authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000'||who, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  set local role authenticated;
  begin
    execute q; get diagnostics c = row_count;
    got := case when c > 0 then 'ok' else 'none' end;
    raise exception using errcode = 'P0999', message = got;
  exception
    when sqlstate 'P0999' then got := sqlerrm;
    when insufficient_privilege then got := 'deny'; msg := sqlerrm;
    when others then got := sqlstate; msg := sqlerrm;
  end;
  reset role;
  insert into probe values (name, got = want, got || ' ' || msg);
end $$;

select pg_temp.t('b1','админ назначает админа','deny',$q$update public.profiles set role='admin' where email='c2@probe.test'$q$);
select pg_temp.t('b1','админ снимает админа','deny',$q$update public.profiles set role='manager' where email='b2@probe.test'$q$);
select pg_temp.t('b1','админ отключает админа','deny',$q$update public.profiles set active=false where email='b2@probe.test'$q$);
select pg_temp.t('b1','админ удаляет админа','deny',$q$delete from public.profiles where email='b2@probe.test'$q$);
select pg_temp.t('b1','админ снимает супера','deny',$q$update public.profiles set role='manager' where email='s1@probe.test'$q$);
select pg_temp.t('b1','админ отключает супера','deny',$q$update public.profiles set active=false, approved=false where email='s1@probe.test'$q$);
select pg_temp.t('b1','админ переименовывает супера','deny',$q$update public.profiles set name='x' where email='s1@probe.test'$q$);
select pg_temp.t('b1','админ удаляет супера','deny',$q$delete from public.profiles where email='s1@probe.test'$q$);
select pg_temp.t('b1','админ делает супером себя','deny',$q$update public.profiles set is_super=true where email='b1@probe.test'$q$);
select pg_temp.t('b1','админ заводит профиль админа','deny',$q$insert into public.profiles(id,name,email,role) values (gen_random_uuid(),'n','n@probe.test','admin')$q$);
select pg_temp.t('b1','админ приглашает админа','deny',$q$insert into public.erp_invites(profile_role,employee_role,expires_at) values ('admin','worker',now()+interval '1 day')$q$);
select pg_temp.t('b1','админ одобряет сотрудника','ok',$q$update public.profiles set approved=true where email='c1@probe.test'$q$);
select pg_temp.t('b1','админ даёт роль РОП','ok',$q$update public.profiles set role='rop' where email='c2@probe.test'$q$);
select pg_temp.t('b1','админ отключает сотрудника','ok',$q$update public.profiles set active=false where email='c2@probe.test'$q$);
select pg_temp.t('b1','админ меняет своё имя','ok',$q$update public.profiles set name='x' where email='b1@probe.test'$q$);
select pg_temp.t('b1','админ приглашает сотрудника','ok',$q$insert into public.erp_invites(profile_role,employee_role,expires_at) values ('manager','worker',now()+interval '1 day')$q$);
select pg_temp.t('a1','супер назначает админа','ok',$q$update public.profiles set role='admin' where email='c2@probe.test'$q$);
select pg_temp.t('a1','супер снимает админа','ok',$q$update public.profiles set role='manager' where email='b1@probe.test'$q$);
select pg_temp.t('a1','супер удаляет админа','ok',$q$delete from public.profiles where email='b1@probe.test'$q$);
select pg_temp.t('a1','супер приглашает админа','ok',$q$insert into public.erp_invites(profile_role,employee_role,expires_at) values ('admin','worker',now()+interval '1 day')$q$);
select pg_temp.t('a1','супер снимает второго супера','deny',$q$update public.profiles set role='manager' where email='s2@probe.test'$q$);
select pg_temp.t('a1','супер назначает супера','deny',$q$update public.profiles set is_super=true where email='b1@probe.test'$q$);
select pg_temp.t('a1','супер снимает себя','deny',$q$update public.profiles set role='manager' where email='s1@probe.test'$q$);
select pg_temp.t('a1','супер меняет своё имя','ok',$q$update public.profiles set name='x' where email='s1@probe.test'$q$);
select pg_temp.t('c2','сотрудник назначает себя','none',$q$update public.profiles set role='admin' where email='c2@probe.test'$q$);

-- Служебный доступ проходит: им ставится признак и гасятся приглашения
select set_config('request.jwt.claims','',true), set_config('request.jwt.claim.role','',true), set_config('request.jwt.claim.sub','',true);
update public.profiles set is_super=false, role='manager' where email='s2@probe.test';
insert into probe select 'служебный доступ меняет супера', role='manager', role from public.profiles where email='s2@probe.test';

select n, info from probe where not ok;
select 'PROBE_RESULT total='||count(*)||' failed='||count(*) filter (where not ok) from probe;
rollback;
