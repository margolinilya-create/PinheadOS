# Правила кода: полный свод из `CLAUDE.md` на 25.12.2026

Текст перенесён из `CLAUDE.md` дословно 25.12.2026. Выжимка — в `CLAUDE.md`.

## Правила кода

Выжимка; полный текст длинных пунктов (история, замеры) — `docs/rules/pravila-koda-polnyy-tekst.md`.

- `useShallow` для объектных селекторов Zustand — обязательно
- `toast.error` при каждой Supabase ошибке; `return null` из async при ошибке (не fallback объект)
- Optimistic update только с rollback; НЕ optimistic delete — ждать ответ Supabase
- CSS токены из `:root` (--type-*, --space-*, --z-*); не `!important`
- Autofocus на первом поле формы; npm-зависимости — только после обсуждения
- Supabase ключи строго из `.env` (VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY)
- RLS: политика НА КОМАНДУ, не `for all` рядом с `select`; `auth.uid()`/`auth.role()`
  и функцию-обёртку в предикате — в `(select …)`
- `is_admin()`, `erp_is_manager()`, `erp_is_member()` открыты REST — **так и оставляем**, не «чинить»
- Logout — `storageClearAll()`; удаление пользователя — soft-delete (active=false);
  Auth — ProfileStatus state machine
- Dev-mode created_by: 'dev' → null (запись v3 `saveOrder`/`duplicateOrder` удалена в вехе 8); deleteSkuPhotoByUrl —
  проверять результат, toast.error при ошибке
- **Order v4 пишется, ERP не трогается**: Order только читает типы и чистые хелперы ERP
- Панели визарда внутри заказа v4 — только через **буфер позиции** (`orderstudio/workplace/itemBuffer.ts`):
  `useStore` — буфер ОДНОЙ позиции, в заказ пишется только разница (`garmentPatch`) через
  `useSalesStore.edit` по ключу; смена позиции — отписка → загрузка → подписка; многоцветная
  позиция в буфер не грузится («Разнести по цветам»); открытие заказа ничего не пишет
- **Ревизия клиента** `SALES_CLIENT_REV` (`api/salesOrders.ts`, с вехи 8 — 4) — всегда пара «клиент + миграция»
  с тем же порогом в `order_v4_save_full` (с вехи 8 порог держит только обёртка: K не пересоздаёт
  `order_v4_save` из-за `delete` в теле, её порог 3, обёртка опережает её не больше чем на 1 — сторож
  `orderV4Rights.test.ts`); новые поля клиент пишет, только когда сервер их возвращает
  (`api/serverZoneNotes.ts`); миграция — ПОСЛЕ выкладки фронта,
  откат фронта — СНАЧАЛА откат миграции. RPC, меняющее заказ, обязано вернуть новый
  `updated_at` в `current` (иначе ложный «изменён в другой вкладке»). Подробно —
  `docs/rules/pravila-rabochego-mesta-i-revizii-klienta-veha-3-17-10.md`
- Состояния сохранения v4 `locked`/`outdated`/`conflict` — конечные: без повторов и потока RPC;
  правка только в `draft` (`model/editable`); выход сбрасывает заказ и буфер (`registerAppReset`)
- Бюджет чанков — `npm run bundle:budget` после сборки. С 23.12 раздел «Оформление заказа» не берёт детали ERP,
  поэтому его правки оболочку ERP не режут; потолок ERP — 196 000 Б (решение Р6), разбор — `design/README.md`
- **Статус, оплата и связь с ERP у v4 — только RPC** (`order_v4_transition` / `_launch_check` /
  `_set_payment`); прямую запись отклоняют стражи Order (`order_v4_guard` белым списком,
  `_delete_guard`, `_child_guard`). Новая колонка `orders` — классифицировать в страже (сторож
  `orderV4Rights.test.ts`). Подробно — `docs/rules/pravila-prav-i-strazhey-order-v4-veha-2-17-10.md`
- Миграции на бой — на свой сервер (с 22.12.2026), с отдельного разрешения и до выкладки сайта: сначала сухой
  прогон (`begin; …; PROBE_RESULT`), затем применение. MCP и SQL Editor облачной Supabase ведут в старую базу
- Стор ERP в Order берёт только шлюз `bridge/erpGateway.ts` — ровно пять модулей ERP списком
  (`lazyScreen`, `useErpStore`, `orderPayload`, `garmentSource`, `statusUi` — якорь графа чанков), а сам шлюз
  грузится только `import('./erpGateway')` из `bridge/launch.ts` (сторож `erpImports.test.ts`; веха 6+7 —
  три прямых `import()` ERP резали ядро стора ERP на чанки и роняли бюджет оболочки ERP)
- ERP: доступ — `useErpAccess`, кнопки этапа — `useStagePermissions`; прогресс в штуках;
  финальный ОТК (`qc`) зависит от ВСЕХ терминальных этапов
- ERP, realtime: `useErpStore()` без селектора запрещён; **живой канал ровно один**
- Сторож, читающий файлы, — `// @vitest-environment node` первой строкой
- Дата для показа — `utils/date.parseDateLocal`; байт 0x00 — только `CELL_SEP`
- ERP: боковая карточка заказа — в адресе (`?order=`)
- Необратимое действие этапа: последствия считает утилита и называет текстом
- Справочники — подсказка, значения отключаются, не удаляются; статусы не в справочнике
- **Справочники заказа (веха 4) пишет только `orderstudio/api/catalogAdmin.ts`** — RPC `catalog_put` /
  `prices_patch` с базой от момента чтения (сторож `catalogWrites.test.ts`: вне него нет записи
  `app_config`/`catalog_config`); редактор читает справочник свежим запросом мимо кэша, на конфликт
  правки остаются на экране, запасной путь (сиды) сохранять нельзя. Новый ключ справочника — в белый
  список RPC и в `CATALOG_PUT_KEYS` одним коммитом. Порог маржи — подсказка, сервер доверяет
  `price_total`; тексты справочников в PDF — только текстовым API. Подробно —
  `docs/rules/pravila-spravochnikov-zakaza-i-ms-veha-4-17-10.md`
- **Панель «Нанесения» с холстом (веха 5а): источник правды — заказ.** Холст пишет только
  `useDesignStore.commit` → `useSalesStore.edit`; открытие заказа и панели ничего не пишет (и `flat_id`);
  не черновик — только чтение, undo не копит. Мм, зона, техника, отступ, файл — в стандартных полях
  нанесения (одна цена со строкой), `layout` — только геометрия v1, **путей в нём нет**; превью PDF/AI —
  `<artwork_path>.preview.png`. SVG — санитайзер белым списком, тип по байтам (`sniff`), на холсте только
  Blob → `<img>`, сцена PDF — `DOMParser` + `importNode`; в `design/**` нет `innerHTML` и импортов `/erp/`
  (сторож `designGuards.test.ts`). Флэты неизменяемы по версии; сид — кнопкой, справочник последним.
  Холст ≤ 110 000 Б gzip (с 26.12), маркер `data-design-canvas` не во входе и не в оболочках (`bundle:budget`).
  Подробно — `docs/rules/pravila-dizain-meikera-veha-5a-18-10.md`
- **Флэты и зоны (веха 5б): правка геометрии — новая версия, метаданные — нет.** Геометрия (`GEOMETRY_KEYS`
  в `design/catalog/flatVersion.ts`: виды, SVG, масштаб, якоря, зоны и их `polygon_mm`/`safe_inset_mm`/
  `zone_id`) выпускает версию N+1, прежние виды уходят в `history[]` записи; метаданные (`META_KEYS`) правятся
  без версии и накладываются на старые версии по `area.id`. Новое поле схемы — классифицировать (сторож).
  Читатели старой раскладки — `flatAtVersion(flat, V)` (версия результата = V). Сохранение — только
  `admin/flats/saveFlat.ts`: файлы ВСЕХ видов новой версии (`uploadFlatSvgOnce`: `'same'`/`'differs'`) →
  потом `putCatalog` одного флэта, прочие записи сырыми, проверка склеенного справочника до запроса;
  сбой файлов — справочник не тронут. `zonesCatalog` пишет только `ZonesCatalogEditor` (сторож
  `zonesWrites.test.ts`), зоны снимаются `active: false`, не удаляются. `design/edit/**` — без `api/`,
  стора и тостов; в `admin/flats/**` нет `/erp/`, konva — только в ленивом `FlatEditor`. Подробно —
  `docs/rules/pravila-flety-i-zony-veha-5b-18-10.md`
- **ТЗ и запуск (веха 6+7).** Ответ RPC перехода и оплаты кладётся только `useSalesStore.applyServer`
  (несёт `updated_at`; без него — ложный «изменён в другой вкладке»); без оптимистичных переходов.
  PDF ТЗ собирается при «Отправить в работу» (`tz/sendToWork.ts`, флаг стора `sending` закрывает правку),
  ключ с хэшем содержимого, новая версия — новый ключ; предпросмотр ничего не грузит. jsPDF и svg2pdf —
  только в `design/export/pdfCore.ts`; тексты в PDF — только текстовым API, ссылки — после `isSafeHttpUrl`;
  `tzPdf` — только `import()`. Справочники для хэша ТЗ собирает только `tz/tzCatalogs.ts`. `erp-attachments`
  из Order пишет только `api/erpFiles.ts` (сторож `erpFilesWrites.test.ts`): тип по сигнатуре байт, 409 — отказ.
  `transition(production)` — только с `p_erp_order_id` из `createOrder` этого запуска. Гейты экрана
  (`canSendToWork`, `canSetPayment`, `canLaunch`, `canReturn`, `canFinish`, `canSeeLaunchQueue`) — зеркало J
  (сторож `orderV4Launch.test.ts`). Блок по чек-листу или оплате — `aria-disabled` с причиной, `disabled` —
  только на время запроса. Подробно — `docs/rules/pravila-tz-i-zapuska-veha-6-7-18-10.md`
- **Веха 8: выбор оболочки, v3, хвосты.** Оболочку выбирает только `chooseShell` в `ShellGate` один раз за
  загрузку (правила — раздел «Роутинг»); `canUseSales` во входе — только из `layout/salesAccess.ts` (без
  рантайм-импортов: `orderNav` тянул бы меню во вход). Каждый `FeatureName` классифицирован в `storage.ts`
  (`orderStudio` → `APP_KEYS`, `styleguide` → `KEEP_ON_LOGOUT`). Заказы v3 — только чтение (стор без записи,
  сторож `ordersReadOnly.test.ts`; сервер — L). Подмена профиля `pinhead_dev_profile` — только
  `import.meta.env.DEV && DEV_AUTOLOGIN` без настоящей сессии, `devProfiles.ts` — динамически (сторожа
  `devProfilesGuard.test.ts` и `checkNoDevProfiles` в `bundle:budget`). Текст для читалки — `.srOnly` модуля
  (общий `orderstudio/ui/a11y.module.css`), `visually-hidden`/`sr-only` строкой запрещены (`a11yGuards.test.ts`).
  Редакторы и панели изделия — CSS-модули на токенах (сторожа `skuGuards`, `expressGuards`, `garmentCss`,
  `deadCss`), сторож импортов ERP покрывает `components/editors/**` и `components/steps/garment/**`.
  Подложка нового нанесения — по цвету изделия (`model/garmentTextile.ts`). Подробно —
  `docs/rules/pravila-vklyucheniya-i-restayla-veha-8-18-10.md`
- Цена материала — `priceRub` за единицу `unit` (метр / штука); `priceUSD` у тканей был ценой ЗА КГ
  и в формулу не идёт (13.10). Формула цены одна — `costRules`/`printRules`; своих копий в экранах не заводить
- Материальный гейт — из данных (`gate_material_kinds`), пусто = fail-open
- Очередь: `awaiting_materials` ≠ `waiting`
- План (`/plan`) — РУЧНОЙ, «убрать» = `cancelled`, не DELETE; план ставит
  `production_head`, факт — цех; диспетчеру `plan.manage` не давать
- `capacity_per_day` не возвращать — загрузка в штуках
- Матрица прав действует и НА СЕРВЕРЕ (зеркало `resolveErpRole`); нет права = запрет
- Права по колонкам — ТРИГГЕР-страж, не политика. **Стражей девять, а не пять**
- **Страж перечисляет ИСКЛЮЧЕНИЯ, а не охраняемые колонки**
- `on delete set null` у таблицы со стражем — ветка «родитель удалён»
- **Страж и клиентский гейт — ОДНИМ коммитом**; страж разрешает ровно то, что интерфейс
- `revoke` — `from public, anon`, затем `grant … to authenticated`
- Плановые даты этапа охраняются С ОБЕИХ СТОРОН; гейты сверять с базой
- ТЗ в PDF принадлежит ПОЗИЦИИ, видно всем цехам маршрута; гейт ТЗ fail-open
- Ключ объекта в Storage — строго ASCII (`tzFilePath`)
- Файл, видимый приложенным, обязан быть в бакете: загрузка при выборе, не в сабмите
- **ERP заморожен** (веха 1, 16.10): сторож `orderstudio/erpFrozen.test.ts` сверяет
  хэши `src/erp` и миграций ERP с `erpFrozen.json` и запрещает DDL по `erp_*` в новых
  миграциях. Правка ERP с согласия владельца — затем `npm run erp:freeze`
- **Правки 19.10, план A** (владелец одобрил правку ERP; миграции S1 `20261019090000`, E1 `20261019100000`,
  C1 `20261019110000` — файлами, выкатка `supabase/rollout/r1910a/README.md`): вышивка — одна строка в две фазы
  по `result_kind` (переход только `erp_embroidery_program_finish`/`_skip`; фаза только у одиночной строки —
  `erp_embroidery_is_phased` ↔ `utils/embroideryPhase.isProgramPhase(stage, siblings)`; тексты экранов —
  `utils/embroideryPhaseText.ts`, вне оболочки); закрой — «Результат кроя» один раз (`report_roll_id = null`),
  «Расход ткани» по рулонам (`utils/cutUsage.ts`), страж `erp_material_rolls`; блок по условию в ERP —
  `Button ariaDisabledReason`. Подробно — `docs/rules/pravila-pravok-19-10.md`
- **Бизнес-задачи (правки 19.10, план B): задачи пишут только RPC.** Таблицы `erp_biz_task*` у клиента — только
  SELECT; пишут `security definer` `erp_biz_task_create/_transition/_update/_set_result/_checklist_op/_attach/_mark_seen`
  (событие и уведомления — одной транзакцией, белый список ключей, `client_key`, версия `p_expected_updated_at` →
  `P0001`); новая функция — `revoke` у всех, `grant` только писателю (сторож `bizTasksRpc.test.ts`). Переходы — одна
  таблица `BIZ_TASK_TRANSITIONS` (`erp/utils/bizTasks.ts`) для SQL, клиента и матрицы пробы. `biz_task.manage` — только
  по должности из `erp_employees` (`isBizTaskStaff`/`canManageBizTasks`), не по запасной роли профиля. Тред задачи —
  якорь `task_id` и **`order_id = null`** (в поиски треда сделки не попадает), `erp_chat_send`/`erp_chat_page` с
  `p_task_id` — по одной перегрузке; сообщения задачи уведомлений не создают, кроме `task_mention`. Файлы — только
  `erp_biz_task_attach` (`biz_task_id`, restrictive-политика). Realtime — только звонок в существующем канале.
  Подробно — `docs/rules/pravila-biznes-zadach-19-10.md`
- **Order не берёт из ERP ни вёрстку, ни детали** (23.12): только типы и чистые хелперы, мост `bridge/tzToErpDraft.ts`
  и стор через шлюз `bridge/erpGateway.ts` — сторож `erpImports.test.ts` (реэкспорт и `import()` тоже считаются)
- **Новый дизайн раздела (23.12)** — `docs/DESIGN.md`, первый раздел. Токены, меню, иконки, кнопки, поля, карточки,
  панели — `src/ui/` (с ними же `/dev-board`); вторых копий не заводить. Токены Order не зависят от палитры ERP
- **Тексты раздела** не кончают строку предлогом: свои абзацы — с `&nbsp;`, тексты из данных — через `typograph()`
  (`utils/typograph.ts`, меняет только пробелы). Имя кнопки и поля в тестах ищется дословно — в них обычный пробел

## Правила и стиль

- Общение с пользователем: всегда на русском языке
- Язык интерфейса: русский
- CSS: vanilla + CSS Modules, токены в `styles/index.css`
- Компоненты: `.jsx`, утилиты/типы: `.ts`
- Стейт: Zustand слайсы, useShallow обязателен для объектных селекторов
- Тесты рядом с файлами: `Component.test.jsx`, `util.test.ts`
- Lazy loading: ExpressCalc, AdminPanel, SkuEditor, SalesList, OrderWorkplace, SalesStaff, OrderSettings;
  экран заказа (23.12) — ClientPanel, TzGroupsPanel, ColorCopyDialog, FlatViews;
  веха 5а — DesignTab (холст), DesignSide, DesignPreview, exportPdf, loadPdf, seedFlats, FlatsTab, схема флэтов;
  веха 5б — FlatEditor (редактор флэта с холстом konva), FlatPreview (телефон, без konva);
  веха 6+7 — TzSummary (готовность и отправка в «Итоге»), модель чек-листа (`useSendChecklist`), движок `tzPdf`
  (по клику, чанк `vendor-pdf`), LaunchScreen («К запуску»), шлюз `bridge/erpGateway` (стор ERP — по «Запустить»);
  веха 8 — новых ленивых чанков нет (рестайл SkuEditor/ExpressCalc — в прежних чанках)
- Ошибки: toast уведомления через useToastStore
- Коммиты: на русском или английском, формат conventional commits
- **После каждого плана — проверка скиллами до одобрения** (решение владельца, 17.10):
  архитектура (`engineering:architecture`/`system-design`), тесты (`testing-strategy`),
  безопасность (отдельный агент-атакующий для прав, RLS, Storage, RPC), выкатка
  (`deploy-checklist`, если трогается база или прод), техдолг (`tech-debt`); для экранов —
  `design-critique`, `accessibility-review`, `ux-copy`. Находки вносятся в план, и только
  потом план идёт на одобрение
