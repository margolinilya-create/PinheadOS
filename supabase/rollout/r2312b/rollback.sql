-- Откат 20261223120000_super_admin. Сначала вернуть прежние сайт и функцию admin-users: новые читают is_super.
begin;
drop trigger if exists invites_admin_guard on public.erp_invites;
drop function if exists public.invites_admin_guard();
drop trigger if exists profiles_super_guard on public.profiles;
drop function if exists public.profiles_super_guard();
drop function if exists public.is_super_admin();
alter table public.profiles drop constraint if exists profiles_super_is_admin;
alter table public.profiles drop column if exists is_super;
commit;
