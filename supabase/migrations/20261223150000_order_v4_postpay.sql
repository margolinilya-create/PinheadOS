-- Постоплата — отдельный вид оплаты заказа v4 (`paid_kind = 'post'`).
-- Меняет ПРАВА: раньше запуск без денег разрешал только руководитель («без оплаты» с причиной),
-- теперь постоплату отмечает тот же, кто отмечает предоплату: автор заказа, руководство продаж
-- и МС на «К запуску» (не на своём заказе). Снять отметку по-прежнему может только руководство
-- или автор. Кто и когда отметил — в журнале `order_events`.
-- Тело функции — из 20261223100000, отличается только перечень видов и текст отказа.

alter table public.orders drop constraint if exists orders_v4_paid_kind_check;
alter table public.orders add constraint orders_v4_paid_kind_check
  check (paid_kind is null or paid_kind in ('p30', 'prepaid', 'p70', 'full', 'post'));

create or replace function public.order_v4_set_payment(
  p_id uuid, p_kind text, p_override_reason text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  c_hidden constant text := 'Заказ не найден или недоступен';
  v_uid uuid := (select auth.uid());
  v_role text;
  v_ms boolean;
  v_lead boolean;
  v_author boolean;
  v_reason text := nullif(btrim(coalesce(p_override_reason, '')), '');
  v_row public.orders%rowtype;
  v_launcher text;
begin
  if v_uid is null then
    raise exception using errcode = '42501', message = 'Нужен вход в систему';
  end if;
  if p_kind is not null and p_kind not in ('p30', 'prepaid', 'p70', 'full', 'post') then
    raise exception using errcode = '22023', message = 'Вид оплаты: p30, prepaid, p70, full или post';
  end if;
  if length(p_override_reason) > 500 then
    raise exception using errcode = '22023', message = 'Причина — не длиннее 500 символов';
  end if;
  select p.role into v_role from public.profiles p
   where p.id = v_uid and p.active is true and p.approved is true;
  v_role := coalesce(v_role, '');                -- нет профиля / отключён — никто
  v_ms := public.sales_is_ms();
  v_lead := coalesce(v_role in ('admin', 'director', 'rop'), false);

  select * into v_row from public.orders where id = p_id and schema_version = 4 for update;
  if not found then
    raise exception using errcode = '42501', message = c_hidden;
  end if;
  v_author := coalesce(public.sales_is_seller() and v_row.created_by = v_uid, false);
  if not (v_lead or v_author
          or (v_ms and v_row.status in ('ready_to_launch', 'production', 'done'))) then
    raise exception using errcode = '42501', message = c_hidden;
  end if;
  if not (v_lead or v_author) then
    -- МС отмечает предоплату или полную оплату перед запуском: с правом ERP
    -- order.manage и не на своём заказе. Снять отметку и «без оплаты» — руководство
    if not (v_ms and v_row.status = 'ready_to_launch') then
      raise exception using errcode = '42501', message = 'Оплату отмечает автор заказа или руководитель';
    end if;
    if p_kind is null or v_reason is not null then
      raise exception using errcode = '42501', message = 'Снять отметку или запустить без оплаты может только руководитель';
    end if;
    if v_row.created_by is not distinct from v_uid then
      raise exception using errcode = '42501', message = 'Оплату своего заказа отмечает другой сотрудник';
    end if;
    if not public.erp_has_permission('order.manage') then
      raise exception using errcode = '42501', message = 'Нет прав производства на отметку оплаты';
    end if;
  end if;
  if v_row.status not in ('draft', 'ready_to_launch') then
    raise exception using errcode = 'P0001', message = 'Оплату отмечают до запуска';
  end if;
  if v_reason is not null and not v_lead then
    raise exception using errcode = '42501', message = 'Запуск без оплаты разрешает только руководитель';
  end if;
  -- Метка запуска ставилась при ПРЕЖНЕЙ оплате (launch_check проверял разделение
  -- обязанностей по ней): при свежей метке или созданном заказе ERP оплату не
  -- меняет никто, старую метку смена оплаты снимает (находка 2)
  if v_row.launch_started_at is not null then
    if exists (select 1 from public.erp_orders e
                where e.tz_order_id = p_id and e.status <> 'cancelled') then
      raise exception using errcode = 'P0001',
        message = 'Заказ уже создан в производстве — сначала завершите запуск';
    end if;
    if v_row.launch_started_at > now() - interval '10 minutes' then
      select coalesce(nullif(btrim(p.name), ''), p.email) into v_launcher
        from public.profiles p where p.id = v_row.launch_by;
      raise exception using errcode = 'P0001',
        message = 'Заказ сейчас запускает ' || coalesce(v_launcher, 'другой сотрудник')
                  || ' — оплату меняют после итога запуска';
    end if;
  end if;

  perform set_config('order_v4.rpc', 'on', true);
  update public.orders
     set paid_at = case when p_kind is null then null else now() end,
         paid_kind = p_kind,
         paid_override_reason = case
           when v_reason is not null then v_reason
           when p_kind is null and v_lead then null
           else paid_override_reason end,
         launch_started_at = null, launch_by = null,
         updated_at = now()
   where id = p_id returning * into v_row;
  perform set_config('order_v4.rpc', 'off', true);

  insert into public.order_events (order_id, kind, payment_kind, reason, actor)
  values (p_id, 'payment', p_kind, v_reason, v_uid);

  return jsonb_build_object(
    'id', v_row.id,
    'paid_at', v_row.paid_at,
    'paid_kind', v_row.paid_kind,
    'paid_override_reason', v_row.paid_override_reason,
    'status', v_row.status,
    'updated_at', v_row.updated_at);
end;
$$;

revoke execute on function public.order_v4_set_payment(uuid, text, text) from public, anon;
grant execute on function public.order_v4_set_payment(uuid, text, text) to authenticated;

notify pgrst, 'reload schema';
