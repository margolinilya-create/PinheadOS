# База, права и хранилище файлов

Текст перенесён из `CLAUDE.md` дословно 25.12.2026. Меняется устройство — правьте здесь, в `CLAUDE.md` остаётся только выжимка.

Упоминания Dashboard, SQL Editor и облачной Supabase — история: с 22.12.2026 база на своём сервере.

## Supabase — схема

| Таблица | Назначение |
|---------|-----------|
| `orders` | id, order_number (PH-XXXX: `generate_order_number()` из `order_number_seq`; её же зовёт умолчание колонки — формат в одном месте, сессия 68), status, data JSONB, bitrix_deal; `schema_version` — 3 визард, 4 Order v4 (колонки шапки v4, итог в `price_total`, НЕ в `total_sum` — его пишет в аудит `log_order_changes`; старый список читает только 3). Веха 2 (миграции A `20261017053703`, B `20261017062110`): служебные колонки v4 — `paid_kind`/`paid_at`/`paid_override_reason`, `sent_at`, `launch_started_at`/`launch_by`, `launched_at`/`launched_by`, `erp_order_id`, `archived_at`, плюс `sticker_preview_path`; формат номера — `order_number_format(bigint)` (его зовёт `generate_order_number()`), уникальный индекс `orders_order_number_uniq`. Веха 3 (миграция D `20261017101513`, на бой — после выкладки фронта): `order_v4_save_full`/`order_v4_save` отказывают `client_rev` < 3 («Вышло обновление»), обёртка сверяет `expected_updated_at` с `updated_at` строки у заказа в `draft` («Заказ изменён в другой вкладке»). Веха 8, миграция L `20261018150000` (до фронта): **v3 только чтение** — `order_v4_guard` и `order_v4_delete_guard` отказывают клиенту `42501` на INSERT/UPDATE/DELETE строк `schema_version <> 4` (после веток служебного доступа и FK «родитель удалён»); `notes` — поле черновика, CHECK `orders_notes_len` (≤ 2000). Миграция K `20261018160000` (после фронта ревизии 4, ≤ 30 мин): `order_v4_save_full` — порог `client_rev` 4, пишет `notes` (только при ключе) и `zone_id`, отвечает `notes` в корне ответа; `order_v4_save` K не пересоздаёт (в теле `delete`) — её порог остаётся 3 |
| `order_items` / `order_item_prints` / `order_item_labels` | Order v4 (миграция 20260928213529): позиции, нанесения, бирки; RLS на команду через родителя; запись — только `order_v4_save_full(jsonb)` (security invoker: `order_v4_save` + дни срочности одной транзакцией, 16.10). С вехи 2 — поля ТЗ (поставщик, описание модели, цвета частей, комментарий и PDF ТЗ; раскладка, файл макета, отступ, эффекты, подрядчик; метод `other`; бирки — `blank`, превью, схема крепления). Веха 5а (миграция H `20261017185435`): `order_item_prints.layout` — только геометрия холста, форма v1 (`v`, `flat_id`, `flat_version`, `view`, `area_id`, `x_mm`/`y_mm`, поворот, отражения, `asset`; путей нет), CHECK `order_item_prints_layout_check` (null или объект `v = '1'` ≤ 8 КБ); `order_items.flat_id` — CHECK `order_items_flat_id_check` (`''` или id флэта). Веха 8, миграция K: `order_item_prints.zone_id text null` — CHECK ровно `ZONE_ID_RE.source` (`^[a-z0-9][a-z0-9_-]{0,62}$`), `22023` «Неверный код зоны нанесения» в RPC; цена кармана DTG и строка ТЗ — по `zone_id`, без него — по имени |
| ↳ 23.12, миграция `20261223100000` | `order_items.spec jsonb` — особые условия изделия (`model/itemSpec.ts`: кастом, варка, шнур, люверсы, цена бирки, печать на пакете; только заполненные ключи, пути файлов проверяет страж `order_v4_item_spec_guard`); `orders.client_info jsonb` — телефон, почта, ИНН (`model/clientInfo.ts`); `paid_kind` — `p30`, `prepaid` (половина), `p70`, `full`, `post` (постоплата, без разрешения руководителя; миграция `20261223150000`). Выкатка — `supabase/rollout/r2312/README.md`, постоплата — `r2312c` |
| `order_notes_cards` | Order v4 (веха 2): карточки заметок ТЗ (`order_id`, `item_id` null, группа, подпись, ссылка, картинка); составной FK `(item_id, order_id)`; RLS через родителя |
| `order_events` | Order v4 (веха 2): журнал статусов и оплаты (`kind` = `status` / `payment`, `actor` = `auth.uid()`); у клиента только SELECT через родителя, пишут только RPC |
| `profiles` | id, name, email, role, approved, active, `is_sales` (веха 3, миграция E `20261017093841`: «Менеджер продаж»; меняет только RPC `sales_set_staff` admin/director (с вехи 4 — и rop), страж `profiles_sales_guard`; список — `sales_staff_list()`; `sales_is_seller()` = active + approved + `is_sales`). Веха 4, миграция F `20261017142210`: `is_ms` — МС (менеджер сопровождения) на стороне ТЗ; `sales_is_ms()` = active + approved + `is_ms` (должность ERP больше не читает); `sales_set_staff(uuid, text, boolean)` — вид `'sales'`/`'ms'`, отмечают admin/director/rop (перегрузки `(uuid, boolean)` с вехи 5а, миграция H, нет — двухаргументный вызов отвечает 42883); `sales_staff_list()` — роль, `is_sales`, `is_ms`; страж — исключения `is_sales` и `is_ms`. Веха 8, миграция L: AFTER UPDATE-триггер `profiles_sales_staff_audit` (`security definer`) пишет смену признаков в `sales_staff_events`, включая служебные |
| `sales_staff_events` | Веха 8 (миграция L): журнал смены `is_sales`/`is_ms` (`profile_id`, `kind`, `on_value`, `actor` = `auth.uid()` или null, `source` `rpc`/`service`, `at`); пишет только триггер, SELECT — `sales_is_lead()`, запись клиенту закрыта |
| `dev_board_tasks` | Доска «Задачи разработки» (миграции `20261222090000`, `20261222120000`, `20261226090000`, `20261226150000`). Доступ — `dev_board_can_access()`: активные admin и director. `number` ведёт база; `kind` = `bug`/`idea`/`task`; `reviewer_id` по умолчанию автор; `released_at` («на сайте») ставит только `dev_board_mark_released`, снимает возврат в `backlog`/`in_progress`. **Права на запись — по колонкам**: новая колонка, которую правит экран, требует `grant`. Удаления нет, есть `archived_at`. Порядок — `dev_board_move`, принять и вернуть — `dev_board_review`. **Сообщения сотрудников**: любой активный и одобренный профиль (`dev_board_can_report`) пишет только через `dev_board_report` (10 в час, 30 в сутки, повтор за 10 минут не создаёт второе) и видит номер и этап своих через `dev_board_my_reports`; признак сообщения — заполненный `reported_screen` |
| `dev_board_comments` | Обсуждение задачи. Комментарий не правят, удаляют только свой |
| `dev_board_events` | История задачи. Пишут только триггер `dev_board_log` и `dev_board_review` (причина возврата), клиенту — SELECT. Правки названия, описания, скриншотов и проекта одного человека за 10 минут — одна запись |
| `order_comments` | Мёртвая таблица (0 строк, uuid автора нет): с миграции L `revoke all` у `public, anon, authenticated`, политики `false`; стор `useCommentsStore` удалён в вехе 8; удаление таблицы — бэклог владельца (`drop`) |
| `order_audit` | Лог изменений статусов |
| `app_config` | SKU (sku_catalog), цены (prices; с вехи 4 в нём и правила цены `packOptions`/`prepFees`/`minMarginPct`, `flexMatrix`), обработки (extrasCatalog), фурнитура (hardwareCatalog), правила (categoryRules), зоны (zonesCatalog; с вехи 5а — `pants-front`/`pants-back`, миграция H дописывает их в живой справочник; с вехи 5б — `tz_row?` (код строки матрицы ТЗ из `catalog/tzRows.ts`) и `active?` (`false` — снята: не предлагается новым позициям, в старых заказах остаётся); правит ТОЛЬКО режим «Зоны нанесения» вкладки «Флэты и зоны», название зоны после сохранения неизменно); веха 4 — бирки `labelLibrary` (виды, варианты, материалы, схемы притачивания) и подвал ТЗ `tzSettings`; веха 5а — флэты изделий `garmentFlats` (`{ version: 1, flats: [{ id, version, active, name, typical, categories, fits, sku_codes, views: [{ kind, svg_path, scale_mm_per_unit, print_areas: [{ id, name, zone_id, polygon_mm, methods, default_method }] }] }] }`; `svg_path` = `flats/<id>/v<version>/<kind>.svg`; в общую загрузку каталогов не входит; веха 5б — виды `sleeve_left`/`sleeve_right`, у флэта `garment_type`, `history: [{ version, views }]` — геометрия прежних версий (неизменяема, читатели — `flatAtVersion`), у зоны `tz_row`, `safe_inset_mm`, якоря вида) |
| `catalog_config` | Ткани (fabricsCatalog), отделка (trimCatalog); веха 4 — поставщики с палитрами `suppliers` (`isDefault`, `fabricSupplierNames`, `palette: { groups, colors }`). Старые ключи `prices`, `labels`, `extras`, `fabrics` (11.05) удаляет миграция M `20261018170000` — файлом владельца после снимка `supabase/snapshots/catalog_config_legacy_2026-10-18.json` (до применения — на бою) |

**Справочники заказа (веха 4, миграция G `20261017150000`)** — подробно
`docs/rules/pravila-spravochnikov-zakaza-i-ms-veha-4-17-10.md`. Ключ уникален по обеим таблицам
(сторож `catalog/catalogKeys.test.ts`). Запись новых экранов — только `security definer` RPC
`catalog_put(p_table, p_key, p_value, p_base)` (справочник целиком; белый список статическими
ветками: `suppliers`/`labelLibrary`/`tzSettings` — admin, director, rop; каталог моделей и тканей —
admin, director; с вехи 5а — `app_config.garmentFlats`, только admin, director; с вехи 5б, миграция I `20261018090000` — форма `garmentFlats` с историей и `zonesCatalog` в `catalog_value_check`, триггер-страж `app_config_order_catalog_guard`: история и версии неизменяемы, флэт и зона не исчезают, название зоны неизменно, DELETE строк этих ключей — только `service_role`; подробно `docs/rules/pravila-flety-i-zony-veha-5b-18-10.md`) и `prices_patch(p_patch, p_base)` (верхние ключи прайса; rop — только три ключа
правил). Защита от затирания — на сервере `where value = p_base` (смысловое равенство jsonb), иначе
`P0001`; форма записи (тип, 1 МБ, hex, уникальность id) — `22023`. Прямая запись в таблицы —
admin/director с `active and approved` (`catalog_writer()`). Чтение — только активным и одобренным
(`catalog_reader()`), `app_config.prices` — продажам, МС и руководству (`catalog_price_reader()`),
старый `catalog_config.prices` — руководству; `anon` — ничего.

**ERP (префикс `erp_*`)** — полная схема в
`pinhead-react/src/erp/types.ts` (зеркало таблиц) и в `supabase/migrations/`.
Ядро: `erp_departments` · `erp_orders` · `erp_order_items` · `erp_item_stages` ·
`erp_materials`. Таблицы и колонки — `docs/rules/pravila-shemy-erp-podrobno.md`;
**журнал правок схемы по датам** (24.08–05.10) —
`docs/rules/pravila-zhurnal-shemy-supabase-24-08-05-10.md`.
**Бизнес-задачи (правки 19.10, план B; T1 `20261020090000`, T2 `20261020100000` — файлами, выкатка
`supabase/rollout/r1910b/README.md`):** `erp_biz_tasks` (заказ, тип `delivery|purchase|other`, ответственный, срок
`timestamptz`, статус `new|in_progress|paused|review|done|cancelled`, «Проверка постановщиком», результат, `client_key`),
`erp_biz_task_watchers`, `_checklist`, `_events` (история и ключ напоминаний `(task_id, kind, due_at)`), `_seen`;
`erp_orders.manager_id` (менеджер заказа, Р3); `erp_chat_threads.task_id` (тред задачи — `order_id = null`, CHECK
«ровно один якорь из трёх»); `erp_order_attachments.biz_task_id` (вид `biz_task`); `erp_notifications.task_id`/
`task_event_id` и виды `task_*`; publication — `erp_biz_tasks`, `erp_biz_task_events`; право `biz_task.manage`;
`pg_cron` `erp-biz-task-reminders` раз в 15 минут.

**Storage:**
| Bucket | Назначение |
|--------|-----------|
| `sku-photos` | Фото моделей (до 4 на SKU), public read |
| `erp-attachments` | Превью макетов, вложения заказов и ТЗ в PDF (префикс `tz/`), public read; лимит файла 30 МБ (`31457280`, миграция S1 правок 19.10; одна величина с `ATTACH_MAX_BYTES`, `TZ_MAX_BYTES` и писателями Order — сторож `attachmentLimits.test.ts`). С вехи 6+7 — копии ТЗ (`tz/v4-<попытка>/<группа>/v1-tz.pdf`) и макетов (`att/v4-<попытка>/<вид>/<uid>.<ext>`) при запуске заказа v4: пишет только `orderstudio/api/erpFiles.ts` (тип по сигнатуре байт из `ERP_FILE_TYPES`, SVG только очищенный, `upsert: false`, 409 — отказ), ключи без id заказа и номера; после запуска их видят все одобренные и любой со ссылкой |
| `order-artworks` | Файлы заказа v4 (веха 2, миграция C `20261017070826`, применена 17.10): **private**, 25 МБ, пути `orders/<uuid>/…` (ASCII); подписанные ссылки 600 с по требованию, SVG — только `<img>` и скачиванием; UPDATE запрещён restrictive-политикой `order_artworks_no_update`. Правила — `docs/rules/pravila-hranilishcha-faylov-zakaza-veha-2-17-10.md`. Веха 6+7: PDF ТЗ — `orders/<id>/tz/<uuid>-<PH-…>-g<hash8>-c<hash12>-<модель>.pdf` (`uploadTzPdf`, только `%PDF-`, ≤ 8 МБ), новая версия — новый ключ, старые — история (уборка — веха 8) |
| `garment-flats` | Флэты изделий (веха 5а, миграция H `20261017185435`): **private**, 1 МБ, только `image/svg+xml`, путь `flats/<flat_id>/v<N>/<вид>.svg` (виды `front`/`back`/`sleeve_left`/`sleeve_right`, с миграции O вехи 5в — применена 27.10 — и `hood`/`pocket`) (ASCII, версия 1…9999, `garment_flat_path_ok`); чтение — `catalog_reader()`, запись — admin/director (`catalog_writer()`), UPDATE запрещён restrictive `garment_flats_no_update`, DELETE-политики нет (версия неизменяема; L1 плана 5а «delete неупомянутых версий» отменён решением К5 вехи 5б). Пишет только `orderstudio/api/garmentFlats.ts` (`uploadFlatSvgOnce`: «уже есть» сверяется содержимым), читает холст через `api/garmentFlatsRead.ts`; наполняет кнопка «Загрузить типовые флэты», новые версии — редактор флэта (стартовая версия — и по занятым `v<N>` в бакете). Правила — `docs/rules/pravila-dizain-meikera-veha-5a-18-10.md` |
| `dev-board` | Скриншоты доски задач: **private**, 10 МБ, PNG, JPG, WEBP, ключ `<uuid>.<расширение>`; удалить можно только файл, на который никто не ссылается; сотруднику без доски доступны только свои неприложенные файлы, до 20 за сутки (`dev_board_own_files_*`); `dev_board_file_attached` и `dev_board_loose_files` открыты `authenticated` намеренно: политики бакетов складываются; UPDATE запрещён restrictive-политикой |
| `storage-backup` | Прежняя копия облачной Supabase; 25.12.2026 workflow удалён, базу и файлы копирует сам сервер (`docs/OPERATIONS.md`). Было: ночная копия бакетов выше (с вехи 5а — четырёх, `garment-flats` в `SOURCES`) (workflow «Storage backup», серверный `copy`, только новое, ничего не удаляется). **Private**, политик нет — только `service_role` (сессия 68) |

Уборка ничьих объектов `erp-attachments` — edge-функция `storage-gc` либо
`npm run storage:gc`; носителей ключа четыре, уборщиков два, ошибка проверки =
ничего не удалять. Подробно — `docs/rules/pravila-shemy-erp-podrobno.md`.
Файлы заказа (`order-artworks`, вместе с `.preview.png`) и недописанные версии флэтов (`garment-flats`) —
ОТДЕЛЬНАЯ edge-функция `order-files-gc` (веха 8, К8; `storage-gc` и её сторож в замороженном ERP не тронуты):
по умолчанию **отчёт**; ворота — `is_admin()` вызывающего; удаление — только `apply: true` от администратора
**и** секрет функции `ORDER_FILES_GC_DELETE` = `'1'` (ставит владелец после месяца отчётов). Носители — колонки
`*_path(s)` таблиц заказа + текстовый носитель (ключ в строке любой таблицы заказа), постранично со сверкой
`count`; не `draft` и «заказа нет» — придержаны, возраст ≥ 7 суток; у флэтов — только версии выше текущей
и истории. Отчёт — `npm run order-files:gc`, вручную (workflow GitHub удалён 25.12.2026: смотрел в старую базу), в выводе
только числа. Модуль носителей — `scripts/lib/orderFileHolders.mjs` (копия в функции, сторож
`orderFilesGc.test.ts`). Подробно — `docs/rules/pravila-vklyucheniya-i-restayla-veha-8-18-10.md`.

**Права Order v4 (веха 2; МС с вехи 4 — `profiles.is_ms`)** — подробно `docs/rules/pravila-prav-i-strazhey-order-v4-veha-2-17-10.md`:
- RPC (`security definer`, свой гейт): `order_v4_transition(p_id, p_to, p_reason)` — все переходы
  статуса v4; `order_v4_launch_check(p_id)` — проверка запуска до создания заказа ERP;
  `order_v4_set_payment(p_id, p_kind, p_override_reason)` — оплата и запуск без оплаты.
- Хелперы: `sales_is_lead()` (admin/director/rop), `sales_is_ms()` (МС: признак `profiles.is_ms`
  с вехи 4, миграция F; до неё — `erp_employees.role = 'manager'`), `sales_is_seller()` (признак
  `profiles.is_sales` с вехи 3); все требуют `active and approved`. Признаки ставит руководство
  продаж (admin/director/rop) через `sales_set_staff`, прямую запись отклоняет `profiles_sales_guard`.
- Стражи: `order_v4_guard` (`orders`, INSERT/UPDATE, белый список), `order_v4_delete_guard`
  (удалить — только черновик без связи с ERP), `order_v4_child_guard` (позиции, нанесения,
  бирки, карточки — только у черновика, пути `orders/<id>/…`).
- Пробы на бою — `supabase/probes/` (README там же).
- **Веха 6+7, миграция J `20261018120000_order_v4_launch`** (в ветке; на бой — после H и I, ДО выкладки
  фронта 6+7) — подробно `docs/rules/pravila-tz-i-zapuska-veha-6-7-18-10.md`: автор во всех трёх RPC —
  `sales_is_seller() and created_by = auth.uid()`; ответы несут `updated_at`; `order_v4_transition(p_id, p_to,
  p_reason, p_expected_updated_at, p_erp_order_id)` — сверка версии первой в ветке отправки, проверка PDF ТЗ
  и макетов по `storage.objects`, переход в `production` — только с подлинным заказом ERP этого запуска
  (хелпер `order_v4_erp_authentic`); `launch_check` — права ERP МС (`erp_is_member`, `order.manage`,
  `tz.manage`) до метки, чужая метка 10 минут от продления, `launched` в ответе; разделение обязанностей
  (свой заказ и свой «без оплаты» запускает другой); МС отмечает предоплату/полную оплату (не на своём,
  с `order.manage`), при свежей метке оплату не меняет никто; свой признак в `sales_set_staff` и `ms` для
  rop — только admin/director. Пробы `order_v4_launch.sql` (`total=162`), мутации `probes/mutations/`.
- **Веха 8, миграции L → K → M** (файлы выкатки `supabase/rollout/m8/`, порядок файлов = порядок выкатки):
  L `20261018150000_order_v3_readonly_staff_audit` — до фронта (v3 только чтение, `notes` и CHECK длины,
  `order_comments` закрыта, журнал признаков); K `20261018160000_order_v4_zone_notes` — после фронта
  ревизии 4 (`zone_id`, `notes`, порог 4 в `order_v4_save_full`); M `20261018170000_catalog_legacy_keys` —
  владелец в SQL Editor (удаление старых ключей `catalog_config`). В файлах контроллера нет `drop`/`delete`
  (сторож `orderV4M8.test.ts`, md5-цепочка J → L → K → откаты). Пробы `order_v3_readonly.sql` (35),
  `order_v4_zone_notes.sql` (26), `catalog_legacy.sql` (13), регресс `order_v4_rights.sql` (161). Подробно —
  `docs/rules/pravila-vklyucheniya-i-restayla-veha-8-18-10.md`.

Статусы заказа v3: draft → review → approved → production → done.
Переходы v4 (RPC вехи 2): draft → ready_to_launch → production → done; ready_to_launch → draft
(возврат с причиной: МС, admin, director; не во время чужого свежего запуска); draft → archived;
`production → done` — вручную «Отметить: заказ сдан» (МС, admin, director), подпись `done` — «Сдан». CHECK знает ещё `price_review`, `quoted`, `cancel_requested` —
переходов в них пока нет

Статусы профиля (ProfileStatus): active | pending_approval | disabled | no_profile
- `active`: approved + active
- `pending_approval`: active, но не approved
- `disabled`: active=false (soft-delete)
- `no_profile`: нет записи в profiles (user=null в store)
