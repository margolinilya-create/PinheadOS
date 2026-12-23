-- Супер-администратор: признак поверх роли admin (решение владельца, 23.12.2026).
--
-- Администраторов назначает и снимает только супер-администратор. Запись самого
-- супер-администратора из приложения не меняет никто; себе он правит только имя.
-- Признак ставится только служебным доступом: кому — в private/, не в репозитории.
--
-- Путей к роли admin три, закрыты все: строка profiles, приглашение erp_invites
-- и функция admin-users (она ходит с service_role и проверяет сама).

alter table public.profiles add column if not exists is_super boolean not null default false;
alter table public.profiles drop constraint if exists profiles_super_is_admin;
alter table public.profiles add constraint profiles_super_is_admin check (not is_super or role = 'admin');

create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path to 'public'
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid())
      and is_super
      and role = 'admin'
      and active is true
      and approved is true
  );
$$;
revoke all on function public.is_super_admin() from public, anon;
grant execute on function public.is_super_admin() to authenticated, service_role;

create or replace function public.profiles_super_guard()
returns trigger
language plpgsql
set search_path to 'public'
as $$
declare
  -- Исключения: имя и признаки продаж (у них свой страж, profiles_sales_guard)
  v_free text[] := array['name', 'is_sales', 'is_ms'];
  v_self boolean;
begin
  -- Служебный доступ: service_role, миграции, триггер регистрации
  if coalesce((select auth.role()), '') not in ('authenticated', 'anon')
     and current_user not in ('authenticated', 'anon') then
    return case when tg_op = 'DELETE' then old else new end;
  end if;

  if tg_op = 'INSERT' then
    if new.is_super then
      raise exception using errcode = '42501', message = 'Супер-администратора из приложения назначить нельзя';
    end if;
    if new.role = 'admin' and not public.is_super_admin() then
      raise exception using errcode = '42501', message = 'Администраторов назначает супер-администратор';
    end if;
    return new;
  end if;

  if tg_op = 'DELETE' then
    if old.is_super then
      raise exception using errcode = '42501', message = 'Супер-администратора удалить нельзя';
    end if;
    if old.role = 'admin' and not public.is_super_admin() then
      raise exception using errcode = '42501', message = 'Администраторов снимает супер-администратор';
    end if;
    return old;
  end if;

  if new.is_super is distinct from old.is_super then
    raise exception using errcode = '42501', message = 'Признак супер-администратора из приложения не меняется';
  end if;

  v_self := old.id is not distinct from (select auth.uid());
  if old.is_super then
    if (not v_self and new.name is distinct from old.name)
       or (to_jsonb(new) - v_free) is distinct from (to_jsonb(old) - v_free) then
      raise exception using errcode = '42501', message = 'Запись супер-администратора изменить нельзя';
    end if;
    return new;
  end if;

  if (old.role = 'admin' or new.role = 'admin')
     and (to_jsonb(new) - v_free) is distinct from (to_jsonb(old) - v_free)
     and not public.is_super_admin() then
    raise exception using errcode = '42501', message = 'Администраторов назначает и снимает супер-администратор';
  end if;
  return new;
end;
$$;
revoke execute on function public.profiles_super_guard() from public, anon, authenticated;

drop trigger if exists profiles_super_guard on public.profiles;
create trigger profiles_super_guard
  before insert or update or delete on public.profiles
  for each row execute function public.profiles_super_guard();

-- Приглашение с ролью admin — тот же допуск. Погасить его может любой, у кого
-- есть право приглашать; оживить или продлить — нет.
create or replace function public.invites_admin_guard()
returns trigger
language plpgsql
set search_path to 'public'
as $$
begin
  if coalesce((select auth.role()), '') not in ('authenticated', 'anon')
     and current_user not in ('authenticated', 'anon') then
    return new;
  end if;
  if new.profile_role is distinct from 'admin' then
    return new;
  end if;
  if tg_op = 'UPDATE' and new.revoked_at is not null then
    return new;
  end if;
  if not public.is_super_admin() then
    raise exception using errcode = '42501', message = 'Администраторов приглашает супер-администратор';
  end if;
  return new;
end;
$$;
revoke execute on function public.invites_admin_guard() from public, anon, authenticated;

drop trigger if exists invites_admin_guard on public.erp_invites;
create trigger invites_admin_guard
  before insert or update on public.erp_invites
  for each row execute function public.invites_admin_guard();
