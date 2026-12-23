-- Order v4: особые условия изделия, реквизиты клиента, оплата 30 / 50 / 70 %.
--
-- Ставят ДО выкладки сайта: новый сайт читает и пишет обе колонки. Прежний сайт
-- с этой миграцией работает — ключей `spec` и `client_info` он не шлёт, значения не стирает,
-- поэтому порог `client_rev` прежний (4).
-- Откат: supabase/rollout/r2312/rollback.sql.
--
-- `order_v4_guard`, `order_v4_save_full` и `order_v4_set_payment` — прежние тела
-- (20261018150000, 20261018160000, 20261018120000) с правками ниже; таблицы `erp_*` не трогаются.

-- ── 1. Особые условия изделия ────────────────────────────────────────────
-- Поля — `SalesItemSpec` в pinhead-react/src/orderstudio/model/itemSpec.ts
alter table public.order_items
  add column if not exists spec jsonb not null default '{}'::jsonb
  constraint order_items_spec_check
  check (jsonb_typeof(spec) = 'object' and octet_length(spec::text) <= 16384);

create or replace function public.order_v4_item_spec_guard()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_key text;
begin
  -- Файлы — только из папки своего заказа, как у макетов и бирок
  foreach v_key in array array['custom_pic', 'lace_img', 'pack_art'] loop
    if new.spec ? v_key and (jsonb_typeof(new.spec->v_key) <> 'string'
       or not public.order_artwork_path_ok(new.order_id, new.spec->>v_key)) then
      raise exception using errcode = '22023', message = 'Неверный путь файла изделия';
    end if;
  end loop;
  if new.spec ? 'brand_price' and (jsonb_typeof(new.spec->'brand_price') <> 'number'
     or (new.spec->>'brand_price')::numeric < 0) then
    raise exception using errcode = '22023', message = 'Цена бирки — число не меньше нуля';
  end if;
  return new;
end;
$$;

revoke execute on function public.order_v4_item_spec_guard() from public, anon, authenticated;

drop trigger if exists order_items_v4_spec_guard on public.order_items;
create trigger order_items_v4_spec_guard
  before insert or update of spec, order_id on public.order_items
  for each row execute function public.order_v4_item_spec_guard();

-- ── 2. Телефон, почта и ИНН клиента ──────────────────────────────────────
alter table public.orders
  add column if not exists client_info jsonb not null default '{}'::jsonb
  constraint orders_client_info_check
  check (jsonb_typeof(client_info) = 'object' and octet_length(client_info::text) <= 2048);

create or replace function public.order_v4_guard()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
declare
  -- ALLOWED: ровно колонки UPDATE в order_v4_save + order_v4_set_urgent_days.
  -- Совпадение держит сторож orderV4Rights.test.ts (разбор SQL обеих функций)
  c_allowed constant text[] := array[
    'kind',
    'parent_id',
    'bitrix_deal',
    'title',
    'customer',
    'contact',
    'manager_name',
    'due_date',
    'delivery_method',
    'delivery_address',
    'packaging',
    'packaging_note',
    'packaging_width_mm',
    'packaging_height_mm',
    'stickers',
    'stickers_note',
    'sticker_preview_path',
    'no_chestny_znak',
    'urgent',
    'discount_mode',
    'discount_value',
    'price_total',
    'price_margin_pct',
    'urgent_days',
    -- «Комментарий для цехов» (веха 8): поле черновика, длину держит CHECK orders_notes_len
    'notes',
    -- Телефон, почта и ИНН клиента: поля черновика
    'client_info',
    'updated_at'
  ];
  -- База заполняет сама: при INSERT вне RPC свободны (status и created_by
  -- сверяются отдельно, номер — по последовательности)
  c_db_filled constant text[] := array[
    'id',
    'order_number',
    'created_at',
    'created_by',
    'schema_version',
    'status',
    'data'
  ];
  -- При INSERT вне RPC — только умолчание: null, кроме перечисленных в c_insert_defaults
  c_insert_empty constant text[] := array[
    'total_sum',
    'total_qty',
    'item_type',
    'artwork_link',
    'erp_order_id',
    'paid_at',
    'tz_ready_at',
    'tech_checked_at',
    'archived_at',
    'paid_kind',
    'paid_override_reason',
    'sent_at',
    'launch_started_at',
    'launch_by',
    'launched_at',
    'launched_by'
  ];
  c_insert_defaults constant jsonb := '{"total_sum": 0, "total_qty": 0}'::jsonb;
  c_hidden constant text := 'Заказ не найден или недоступен';
  v_uid uuid := (select auth.uid());
  v_rpc boolean := coalesce(current_setting('order_v4.rpc', true), '') = 'on'
                   and current_user <> 'authenticated';
  v_number text;
  v_key text;
  v_value jsonb;
begin
  -- Ветки «пропустить не-v4» больше нет: старые заказы (v3) клиенту только для чтения —
  -- отказ ниже, ПОСЛЕ служебного доступа и веток FK «родитель удалён» / «заказ ERP удалён» (веха 8, К6)
  -- Служебный доступ (service_role, миграции): роль запроса и текущая роль
  -- не клиентские
  if coalesce((select auth.role()), '') not in ('authenticated', 'anon')
     and current_user not in ('authenticated', 'anon') then
    return new;
  end if;
  if v_uid is null then
    raise exception using errcode = '42501', message = 'Нужен вход в систему';
  end if;

  if tg_op = 'UPDATE' and new.schema_version is distinct from old.schema_version then
    raise exception using errcode = '42501', message = 'Версию заказа менять нельзя';
  end if;

  -- Путь превью стикера — только файл ЭТОГО заказа (как в order_v4_save)
  if coalesce(new.sticker_preview_path, '') <> ''
     and not public.order_artwork_path_ok(new.id, new.sticker_preview_path) then
    raise exception using errcode = '22023', message = 'Путь файла не принадлежит заказу';
  end if;

  -- Родитель: не сам заказ; новый или сменённый — виден вызывающему
  -- (страж — invoker: подзапрос идёт под RLS вызывающего)
  if new.parent_id is not null then
    if new.parent_id = new.id then
      raise exception using errcode = '42501', message = c_hidden;
    end if;
    if (tg_op = 'INSERT' or new.parent_id is distinct from old.parent_id)
       and not exists (select 1 from public.orders o where o.id = new.parent_id) then
      raise exception using errcode = '42501', message = c_hidden;
    end if;
  end if;

  if v_rpc then
    return new;
  end if;

  if tg_op = 'INSERT' then
    -- Новый заказ — только v4: умолчание колонки (3) клиенту больше не годится
    if new.schema_version is distinct from 4 then
      raise exception using errcode = '42501',
        message = 'Старые заказы (v3) только для чтения: новый заказ — укажите schema_version = 4';
    end if;
    if new.status is distinct from 'draft' or new.created_by is distinct from v_uid then
      raise exception using errcode = '42501',
        message = 'Новый заказ — только черновик без служебных отметок';
    end if;
    for v_key, v_value in
      select key, value from jsonb_each(to_jsonb(new) - c_allowed - c_db_filled)
    loop
      if not (v_key = any (c_insert_empty))
         or v_value is distinct from coalesce(c_insert_defaults -> v_key, 'null'::jsonb) then
        raise exception using errcode = '42501',
          message = 'Новый заказ — только черновик без служебных отметок';
      end if;
    end loop;
    -- Номер — только из последовательности: тот, что умолчание колонки
    -- выдало в этом сеансе. Иной (подделка, своё значение) заменяется новым
    -- номером; законная вставка номер не тратит дважды
    begin
      v_number := public.order_number_format(currval('public.order_number_seq'));
    exception when object_not_in_prerequisite_state then
      v_number := null;
    end;
    if new.order_number is distinct from v_number then
      new.order_number := public.generate_order_number();
    end if;
    return new;
  end if;

  -- UPDATE вне RPC.
  -- Действия FK `on delete set null` выполняются от владельца таблицы —
  -- клиент (`authenticated`) в эти ветки не попадёт. Пропускается ровно
  -- обнуление ссылки на удалённую строку, остальное не меняется.
  -- Ветка «родитель удалён» (orders_parent_id_fkey)
  if current_user <> 'authenticated'
     and old.parent_id is not null and new.parent_id is null
     and not exists (select 1 from public.orders o where o.id = old.parent_id)
     and (to_jsonb(new) - array['parent_id', 'updated_at'])
         = (to_jsonb(old) - array['parent_id', 'updated_at']) then
    return new;
  end if;
  -- Ветка «заказ ERP удалён» (orders_erp_order_id_fkey): ERP удаляет свой заказ,
  -- заказ v4 сохраняет статус и теряет только ссылку
  if current_user <> 'authenticated'
     and old.erp_order_id is not null and new.erp_order_id is null
     and not exists (select 1 from public.erp_orders e where e.id = old.erp_order_id)
     and (to_jsonb(new) - array['erp_order_id', 'updated_at'])
         = (to_jsonb(old) - array['erp_order_id', 'updated_at']) then
    return new;
  end if;
  -- Старый заказ (v3): клиенту только чтение. Ветки FK выше его тоже пропускают —
  -- удаление v4-родителя обнуляет parent_id строки v3
  if old.schema_version is distinct from 4 then
    raise exception using errcode = '42501', message = 'Старые заказы (v3) только для чтения';
  end if;
  if old.status is distinct from 'draft' then
    raise exception using errcode = '42501', message = 'Заказ отправлен в работу — правка закрыта';
  end if;
  if (to_jsonb(new) - c_allowed) is distinct from (to_jsonb(old) - c_allowed) then
    raise exception using errcode = '42501',
      message = 'Это поле заказа меняется только действием (отправка, оплата, запуск)';
  end if;
  return new;
end;
$$;

revoke execute on function public.order_v4_guard() from public, anon, authenticated;

-- ── 3. Сохранение ───────────────────────────────────────────────────────
create or replace function public.order_v4_save_full(p_order jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_saved jsonb;
  v_id uuid;
  v_expected timestamptz;
  v_current timestamptz;
  v_status text;
  v_updated timestamptz;
  v_notes text;
begin
  if coalesce((p_order->>'client_rev')::int, 0) < 4 then
    raise exception using errcode = 'P0001',
      message = 'Вышло обновление — обновите страницу, правка не сохранена';
  end if;

  -- Конкурентная правка: строка существующего заказа берётся FOR UPDATE —
  -- параллельное сохранение из второй вкладки ждёт и видит уже новый updated_at
  v_id := nullif(p_order->>'id', '')::uuid;
  v_expected := nullif(p_order->>'expected_updated_at', '')::timestamptz;
  if v_id is not null and v_expected is not null then
    select updated_at, status into v_current, v_status
      from public.orders
     where id = v_id and schema_version = 4
       for update;
    -- Не черновик — сверку пропускаем: правку закрывает страж «правка закрыта»
    -- (42501), и вкладка узнаёт настоящую причину, а не «изменён в другой вкладке»
    if found and v_status = 'draft' and v_current is distinct from v_expected then
      raise exception using errcode = 'P0001',
        message = 'Заказ изменён в другой вкладке — обновите страницу';
    end if;
  end if;
  -- Понятный отказ до записи: нарушение CHECK внутри сохранения откатило бы его
  -- целиком без внятного текста. Длину держит и таблица (CHECK orders_notes_len, L),
  -- формат кода зоны — CHECK order_item_prints_zone_id_check
  if p_order ? 'notes' and (jsonb_typeof(p_order->'notes') not in ('string', 'null')
     or char_length(coalesce(p_order->>'notes', '')) > 2000) then
    raise exception using errcode = '22023',
      message = 'Комментарий для цехов — не длиннее 2000 знаков';
  end if;
  if exists (
    select 1
      from jsonb_array_elements(case when jsonb_typeof(p_order->'items') = 'array'
                                     then p_order->'items' else '[]'::jsonb end) as it(v)
     cross join lateral jsonb_array_elements(case when jsonb_typeof(it.v->'prints') = 'array'
                                                  then it.v->'prints' else '[]'::jsonb end) as pr(v)
     where pr.v ? 'zone_id'
       and (jsonb_typeof(pr.v->'zone_id') not in ('string', 'null')
            or (pr.v->>'zone_id') !~ '^[a-z0-9][a-z0-9_-]{0,62}$')) then
    raise exception using errcode = '22023', message = 'Неверный код зоны нанесения';
  end if;
  v_saved := public.order_v4_save(p_order);
  if jsonb_typeof(p_order->'urgent_days') = 'number' then
    perform public.order_v4_set_urgent_days(
      (v_saved->>'id')::uuid,
      (p_order->>'urgent_days')::smallint
    );
  end if;
  -- `order_v4_save` пишет нанесения заново (порядок — sort_order позиции и нанесения),
  -- код зоны и комментарий дописываются здесь, в той же транзакции; страж строк
  -- заказа пускает правку только черновика. Нет ключа `notes` — комментарий не трогается
  v_id := (v_saved->>'id')::uuid;
  if p_order ? 'notes' then
    update public.orders set notes = nullif(p_order->>'notes', '')
     where id = v_id and schema_version = 4;
  end if;
  if p_order ? 'client_info' then
    update public.orders set client_info = coalesce(nullif(p_order->'client_info', 'null'::jsonb), '{}'::jsonb)
     where id = v_id and schema_version = 4;
  end if;
  -- Особые условия изделия: вкладка, которая их не знает, ключа не шлёт — значения остаются
  update public.order_items as i
     set spec = coalesce(nullif(s.spec, 'null'::jsonb), '{}'::jsonb)
    from (select it.v->'spec' as spec, (it.n - 1)::integer as sort_order
            from jsonb_array_elements(coalesce(p_order->'items', '[]'::jsonb)) with ordinality as it(v, n)
           where it.v ? 'spec') as s
   where i.order_id = v_id and i.sort_order = s.sort_order
     and i.spec is distinct from coalesce(nullif(s.spec, 'null'::jsonb), '{}'::jsonb);
  update public.order_item_prints as p
     set zone_id = z.zone_id
    from (select i.id as item_id, (pr.n - 1)::integer as sort_order,
                 nullif(pr.v->>'zone_id', '') as zone_id
            from jsonb_array_elements(coalesce(p_order->'items', '[]'::jsonb)) with ordinality as it(v, n)
            join public.order_items i on i.order_id = v_id and i.sort_order = it.n - 1
           cross join lateral jsonb_array_elements(coalesce(it.v->'prints', '[]'::jsonb))
                 with ordinality as pr(v, n)) as z
   where p.item_id = z.item_id and p.sort_order = z.sort_order
     and p.zone_id is distinct from z.zone_id;
  -- Ответ: новый updated_at и комментарий — по ключу `notes` клиент узнаёт,
  -- что сервер знает поле (окно «фронт ревизии 4 → K», К5)
  select o.updated_at, o.notes into v_updated, v_notes from public.orders o where o.id = v_id;
  return v_saved || jsonb_build_object('updated_at', v_updated, 'notes', coalesce(v_notes, ''));
end;
$$;

revoke execute on function public.order_v4_save_full(jsonb) from public, anon;
grant execute on function public.order_v4_save_full(jsonb) to authenticated;

-- ── 4. Оплата: 30, 50 (`prepaid`) и 70 % ─────────────────────────────────
alter table public.orders drop constraint if exists orders_v4_paid_kind_check;
alter table public.orders add constraint orders_v4_paid_kind_check
  check (paid_kind is null or paid_kind in ('p30', 'prepaid', 'p70', 'full'));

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
  if p_kind is not null and p_kind not in ('p30', 'prepaid', 'p70', 'full') then
    raise exception using errcode = '22023', message = 'Вид оплаты: p30, prepaid, p70 или full';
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
