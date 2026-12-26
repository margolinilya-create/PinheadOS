# Устройство приложения: файлы и маршруты

Текст перенесён из `CLAUDE.md` дословно 25.12.2026. Меняется устройство — правьте здесь, в `CLAUDE.md` остаётся только выжимка.

## Логика продукта (решение заказчика, 2026-07-17)

Два раздела с переключением в шапке (единая админка):
1. **✏️ Оформление заказа** (внутреннее имя — «ТЗ», Order Studio) — заказ и техническое задание к нему.
   Формат ТЗ: docs/erp/tz-format-analysis.md. Генерация ТЗ-PDF — здесь (веха 6+7).
   Людям раздел называется «Оформление заказа» (шапка оболочки, объявление, тексты интерфейса).
2. **🏭 Производство (ERP)** — заказ попадает сюда ПОСЛЕ создания ТЗ
   и движется по цехам до сдачи.

Поток: **ТЗ → Производство**. Текущий приоритет — производство (ERP):
поля ТЗ (размерная сетка, нанесения, упаковка/бирки) живут в производственном
заказе, цеха видят полное ТЗ в карточке. Мост «ТЗ → производственный заказ» (запуск МС
с экрана «К запуску») и генерация PDF сделаны в вехе 6+7; веха 8 — последняя веха единого потока
(рестайл, хвосты, включение людям по чек-листу `supabase/rollout/m8/CHECKLIST.md`).

## Приложения

| Приложение | Путь | Назначение |
|---|---|---|
| **pinhead-react** | `pinhead-react/` | SPA — основной фронтенд |
| **Supabase** | `supabase/` | БД, auth, edge functions, миграции. С 22.12.2026 — своя установка на сервере, не облако |
| **Сервер** | `private/pereezd/` (не в git) | Сайт, база и файлы на https://os.pnhd.ru; скрипты выкладки и копий |
| **Vercel** | `vercel.json` | Только переадресация старого адреса; уйдёт, когда Илья удалит проект на Vercel |

## Стек

- **Язык:** TypeScript (store, utils, lib) + JSX (компоненты)
- **Фреймворк:** React 19 + Vite 7
- **Стейт:** Zustand 5 (слайсы), useShallow для селекторов
- **Роутинг:** react-router-dom 7 (Routes/Route в App.jsx)
- **БД/Auth:** Supabase (supabase-js)
- **Графики:** библиотеки графиков нет. Chart.js и react-chartjs-2 убраны вместе
  с аналитикой продаж (веха 1 единого потока, 16.10; решение владельца); Recharts
  не было никогда. Понадобятся графики — обсудить библиотеку заново
- **Холст нанесений (веха 5а, панель «Нанесения» в заказе):** `konva` 9.3.22 + `react-konva` 19.2.7 (холст,
  только Core-импорты), `jspdf` 4.2.1 + `svg2pdf.js` 2.8.1 (PDF макета), `pdfjs-dist` 4.10.38
  (логотипы PDF/AI), `zod` 4.3.6 (только `zod/mini`, схема флэтов) — все в ленивых чанках
- **Тесты:** Vitest + Testing Library (unit), Playwright (e2e)
- **Линтинг:** ESLint 9, Husky + lint-staged
- **CSS:** Vanilla CSS + CSS Modules (*.module.css), CSS-токены

## Структура файлов

```
pinhead-react/src/
├── App.jsx                  # Роутинг, guards, layout
├── main.jsx                 # Entry point
├── components/
│   ├── auth/                # AuthLayout (каркас и поля экранов входа на `src/ui/`), AuthScreen, JoinScreen, NewPasswordScreen, AccessWall, AdminPanel (вкладка ERP «Заказы ТЗ»: старые заказы v3 только просмотр, примитивы ERP, веха 8)
│   ├── steps/               # Шаги визарда v3 убраны в вехе 3 (17.10); остались панели:
│   │   └── garment/         # SkuList, FabricGrid, ColorPicker, SizeTable, ExtrasAccordion — разделы экрана заказа (readOnly, reorderable); свои *.module.css, палитра модели — `allowedFor`
│   ├── editors/             # SkuEditor («Каталог моделей и цен», 8 вкладок; ≤ 760 px — только просмотр), ExpressCalc («Экспресс-расчёт») — на деталях `src/ui/` (23.12), свои *.module.css
│   │   ├── express/         # expressModel (чистая модель цены экспресса), OptionGroup (radiogroup), ExpressSilk/Flex/Dtf/Dtg/Embroidery, ExpressZones, ExpressExtras, ExpressTotals, ExpressField
│   │   └── sku/             # SkuItemsTab, SkuFabricsTab, SkuTrimsTab, ExtrasEditor, SkuHardwareTab, PricingTabContent (+ PricingMatrixTabs, PricingRulesTabs), CategoryRulesTab, ZonesCatalogTab (просмотр, веха 5б), AddSkuModal, ZonesModal, SkuDetailModal (+ skuDetail/ — секции карточки, modelPalette), RateBar, ScrollTable, skuExcel, useSkuSave
│   └── shared/              # ErrorBoundary, Toast, Skeleton, UpdateBanner, ConfirmDialog (шапка страниц PageHeader удалена в вехе 8)
├── store/                   # Все файлы — TypeScript (.ts)
│   ├── useStore.ts          # Zustand store визарда — с вехи 3 БУФЕР ОДНОЙ позиции рабочего места (resetItemFields)
│   ├── appReset.ts          # registerAppReset: сторы регистрируют сброс, выход зовёт все
│   ├── slices/              # wizardSlice, productSlice, itemsSlice, detailsSlice, catalogSlice, orderSlice — все .ts (действия зон визарда убраны в вехе 5а)
│   ├── useAuthStore.ts      # Auth + роли
│   ├── useOrdersStore.ts    # Только чтение заказов v3 (вкладка ERP «Заказы ТЗ»; запись v3 убрана в вехе 8, сторож ordersReadOnly)
│   ├── devAutologin.ts      # Dev-автологин (VITE_DEV_AUTOLOGIN); подмена профиля — только DEV, динамический import devProfiles.ts (`pinhead_dev_profile`, веха 8)
│   ├── useToastStore.ts     # Уведомления
│   ├── useConfirmStore.ts   # Imperative confirm dialog
│   └── useAppUpdateStore.ts # «Вышло обновление»: признак + «Позже» на полчаса
├── hooks/
│   ├── useFocusTrap.js      # Focus trap для модалок
│   ├── useMediaQuery.js     # Раскладка по ширине (компактный список изделий ≤ 760)
│   └── useEffectiveRules.ts # Resolved category rules для панелей визарда
├── lib/
│   ├── supabase.ts          # Supabase client
│   ├── api.ts               # API-функции (orders, comments, templates)
│   ├── storage.ts           # localStorage/sessionStorage обёртки + storageClearAll + Supabase Storage (sku-photos)
│   ├── authFetch.ts, authLock.ts # Обновление токена — не дольше 10 с; вкладка переживает кражу лока сессии (24.12)
│   ├── appUpdate.ts         # Распознавание пропавшего чанка (устаревшая вкладка) — реакция ПОСЛЕ отказа
│   ├── appVersion.ts        # Сверка /version.json с маркером сборки — плашка ДО отказа (27.09)
│   └── catalogs.ts          # Загрузка каталогов из Supabase (catalog_config + app_config)
├── data/                    # Статические данные: цвета, ткани, цены, SKU, extras
├── types/                   # TypeScript типы: order, catalog, auth, pricing
├── utils/
│   ├── pricing.ts           # Расчёт цен — API визарда (88 тестов), обёртки над pricingCore
│   ├── pricingCore.ts       # Формула цены без стора: цены аргументом (Order v4, срез 0)
│   ├── costRules.ts         # Себестоимость, накладные, группы наценки, срочность по дням (правки CRM 13.10)
│   ├── printRules.ts        # DTF-раскладка, DTG-таблица, вышивка, надбавки шелкографии (13.10)
│   ├── materialSearch.ts    # Поиск тканей: модель + поставщик + ткань
│   ├── skuDescription.ts    # Описание изделия из выбранной ткани
│   ├── skuRules.ts          # CategoryRules резолюция, getEffectiveRules, динамические зоны (29 тестов)
│   ├── validate.ts          # Валидация заказа
│   ├── mockup.ts            # SVG-мокап генерация
│   ├── deadline.ts          # Расчёт дедлайнов
│   ├── displayNames.ts      # Показ: ткань названием, надбавка «+N ₽/шт», вид упаковки (16.10)
│   ├── garmentLayers.ts     # Слои каталога и полка модели (`shelfOf`: олимпийки — к зип-худи; категория в справочнике прежняя)
│   ├── typograph.ts         # Неразрывные пробелы: строка не кончается предлогом (раздел «Оформление заказа», 23.12)
│   ├── quoteRules.ts        # Округление цены за штуку до 5 ₽ и порог шелкографии — одни для экспресса и рабочего места (веха 8)
│   └── i18n.ts              # Pluralize, translateSupabaseError
├── admin/                   # «Сотрудники и доступ» (24.12): Admin (вкладки, adminTabs), People, PersonPanel, AddPanel, Rights, модели accessModel/rightsModel, savePerson (порядок запросов: должность → отметки);
│                            # production/ — вкладка «Производство»: Departments, Capacity, Dictionaries, Checks, Analytics, Models, LegacySubcontract (стор ERP, вёрстка своя)
│                            # journal/ — вкладка «Журнал»: Errors + ErrorPanel, SalesMarks, OldOrders, journalApi (чтение), journalModel
├── profile/                 # Меню профиля: ProfileMenu, PasswordDialog, IssueDialog (общее для «Оформления заказа» и `/dev-board`)
├── config/                  # features.ts (флаги; FEATURE_STORAGE_KEYS, env-тройка), shellChoice.ts (выбор оболочки, веха 8)
├── styles/                  # CSS: kanban (остаток: .kanban-page), wizard, forms, layout, extras-zones, responsive, utils (editors/express/garment.css удалены в вехе 8 — CSS-модули)
└── orderstudio/             # Order v4: layout/ (оболочка раздела на `src/ui/`: OrderLayout, OrderSidebar, orderNav), model/ (заказ, имена полей как DraftItem, ряды размеров),
                             # pricing/priceOrder, bridge/ (tzToErpDraft + erpNames; launch — прототип запуска через стор ERP,
                             # динамический импорт трёх модулей ERP), api/salesOrders, api/salesTransitions (переходы,
                             # проверка запуска, оплата), api/artworks (бакет order-artworks),
                             # store/useSalesStore (автосохранение, состояния сохранения, сброс при выходе),
                             # model/editable (правка только в draft), model/itemOps (копия в другом цвете,
                             # разнесение по цветам, удаление), screens/ (SalesList /sales — доска и список, части в screens/orders/, newOrder и NewOrderDialog — окно нового заказа, строки
                             # PrintRow/LabelRow, LabelCards — бирки карточками, LabelArt — макет бирки, SchemePicker — схема притачивания (чертежи — catalog/schemes), PrintArt — файл нанесения без холста), workplace/ (экран заказа /sales/:id без вкладок, 23.12: OrderWorkplace,
                             # OrderHead — шапка и плитки, ItemList — лента, ItemPreview — перед/спина, ItemTab — разделы,
                             # PrintLine — строка нанесения, TzFields и PackFields — «Крой» и «Упаковка» (редкие поля — MoreFields)
                             # + GarmentPanel + QtyScale (шкала тиража), OrderTotal — «Итог» справа, ClientPanel — панель клиента, SaveIndicator,
                             # screens/orders/orderFacts — подписи и силуэты, GarmentPic — изделие по чертежу (ленивый flatPicture), itemBuffer — буфер позиции), wizard/wizardAdapter (salesItemToWizard, garmentPatch),
                             # admin/SalesStaff (/sales-staff), api/salesStaff, leaveGuard, switchToProduction;
                             # веха 4: catalog/ (типы и сиды справочников, suppliers — палитры, labels — бирки),
                             # api/catalogAdmin (catalog_put/prices_patch — единственный писатель справочников),
                             # admin/OrderSettings (/order-settings) + useCatalogEditor + tabs/ (вкладки справочников);
                             # веха 5а: design/ — холст панели «Нанесения» одним ленивым чанком (карта и бюджет — design/README.md):
                             # types/limits, geometry/ (перенос DM), catalog/ (flatsSchema на zod/mini, pickFlat,
                             # useFlatsCatalog), assets/ (sanitizeSvg, sniff, loadPdf, кэши картинок, useAddArtwork),
                             # model/ (layout + layoutMark — разбор без zod, placeArtwork, offset), store/useDesignStore
                             # (выбор, вид, undo; запись — только commit → useSalesStore.edit), ui/ (DesignTab, canvas/,
                             # panel/, DesignPreview), export/ (PDF макета, сцена, шрифты),
                             # seed/ (35 флэтов, 125 SVG, seedFlats — только по кнопке); api/garmentFlats (бакет
                             # garment-flats), model/printMethods (профили 8 техник, DPI, TECH_TO_METHOD),
                             # admin/tabs/FlatsTab (/order-settings?tab=flats);
                             # веха 5б: design/edit/ — чистое ядро правки флэта без React и сети (flatEdit, flatSizes,
                             # flatAreas, flatIds, newFlat, mirrorSleeve, calibrate, validateFlat); design/catalog/
                             # flatVersion (history[], flatAtVersion, geometryOf, releaseFlat, mergeFlatIntoRaw) и
                             # flatLabels; catalog/tzRows (строки матрицы ТЗ, ZONE_ID_RE); admin/flats/ — редактор
                             # флэта (ленивые FlatEditor с холстом canvas/ и FlatPreview без konva для телефона,
                             # saveFlat + useFlatEditor — файлы → версия → справочник, ZonesCatalogEditor + zonesEdit,
                             # иконки — общие `src/ui/Icon`); api/garmentFlatsRead (чтение бакета для холста);
                             # веха 6+7: tz/ — ТЗ в PDF (model/ — группы tzGroups, документ tzDocument, раскладка
                             # layoutTz/layoutTzPrints/layoutPager, fitText, глифы, хэш tzHash, имя tzFileName,
                             # чек-лист sendChecklist, checklistRows — его строки для показа, safeUrl; pdf/ — движок tzPdf + drawBoxes + tzImages, только
                             # import() из ui/tzExport; ui/ — внутри «Итога»: TzSummary (ленивый), SendPanel, ChecklistView,
                             # ReturnBanner; окна TzDialog и KpDialog на общем PdfDialog
                             # (PdfPages + pdfPages — листы картинками через pdfjs); sendToWork — цепочка отправки; tzCatalogs — ОДНА сборка
                             # справочников для хэша); design/export/pdfCore (единственный файл с jsPDF/svg2pdf);
                             # payment/ (PaymentPanel — оплата и «без оплаты»); api/salesEvents (возврат, «без оплаты»),
                             # api/erpFiles (единственный писатель erp-attachments вне ERP); bridge/launch (шаги
                             # check → bootstrap → payload → tzcheck → files → recheck → create → transition),
                             # bridge/launchFiles (копии ТЗ и макетов), bridge/erpKeys (ключи tz/v4-…, att/v4-…),
                             # bridge/tzCheck (хэш ТЗ против пути), bridge/erpGateway (шлюз к стору ERP);
                             # launch/ — экран «К запуску» (LaunchScreen ленивый, LaunchOutcome,
                             # ReturnDialog, TzFrame, RouteView, launchView, nextWorkingDay); fixtures/ — 5 образцов ТЗ;
                             # веха 8: layout/salesAccess (canUseSales без импортов — во входе, orderNav реэкспортирует),
                             # ui/a11y.module.css (общий .srOnly), catalog/allowedColors (пересечение с палитрой поставщика),
                             # model/garmentTextile (подложка по цвету изделия), api/serverZoneNotes (сервер знает zone_id
                             # и notes), workplace/OrderNotesField («Комментарий для цехов»), admin/SalesStaffJournal («Кто и когда менял»)
                             # веха 5в (Э1): design/catalog/pickFlat — flatFitsModel/flatsForModel/flatMismatch (силуэт
                             # только своей модели), model/printMethods — пределы размера `size` + methodSizeIssue,
                             # pricing/printTech (строка техники в цене), model/printOffset.offsetNote (отступ в ERP и ТЗ)
                             # веха 5в (Э2, флаг designStudio): design/ui/stage/StageParts (части сцены одним ленивым модулем:
                             # «Стандарты Pinhead», вид холста, проверки под холстом, цвет ткани, итог позиции),
                             # ui/panel/presetOps (пресеты с размером), copyOps (копия на вид, Ctrl+D, вставка слоя),
                             # printList (лёгкие операции для чанка холста), catalog/sleeveZones (пары зон рукавов);
                             # веха 5в (Э2б): edit/pattern/ (разбор DXF/SVG лекал), FlatView.pattern, admin/flats/PatternSection +
                             # patternAlign (импорт), export/buildPatternSvg + ui/stage/PatternSheet (лист «Выкройка»)
                             # веха 5в (Э3–Э7): assets/artStats, export/zipStore + printFiles + mockups, tz/kp + tz/pdf/kpPdf
                             # (КП), tz/model/layoutTzPrints.placementSheet (лист размещения);
                             # веха 5в (Э8): design/model/layoutTemplate + ui/panel/templateOps + MyLayouts («Мои раскладки»,
                             # api/layoutTemplates — единственный писатель order_templates), model/orderPaths + repeatOrder,
                             # api/artworkCopy (второй писатель order-artworks — только copy), workplace/repeatFlow,
                             # tz/ui/RepeatPanel («Повторить заказ» в «Итоге»)
                             # веха 5в (Э4б): bridge/launchPrintFiles (PNG 300 dpi нанесений вложением print при запуске,
                             # необязательный шаг после files, import() из bridge/launch; рендер — printFiles.rasterizePrint)
                             # веха 5в (Э9): виды флэта hood/pocket (FLAT_VIEW_KINDS, FLAT_PATH_RE; сервер — миграция O)
```

```
supabase/
├── migrations/              # SQL-миграции (Supabase CLI)
├── functions/               # edge-функции: storage-gc (уборка erp-attachments), order-files-gc (веха 8: отчёт о ничьих файлах заказа и флэтов)
├── probes/                  # пробы прав на бою (README там же)
├── rollout/m8/              # файлы выкатки L/K/M (build.mjs), README, чек-лист включения CHECKLIST.md
├── rollout/r1910a/          # правки 19.10, план A: README выкатки S1 → E1 → C1, откаты *_rollback.sql (сторож rollout1910a.test.ts)
├── rollout/r1910b/          # правки 19.10, план B («Бизнес-задачи»): README выкатки T1 → T2 → фронт, откат T2 (сторож rollout1910b.test.ts)
└── rollout/r2612/           # доска задач: номера, проверка, история — README выкатки и откат
```

## Роутинг

**С 23.12.2026 «Производство» скрыто** (`src/config/sections.ts`, `PRODUCTION_OPEN = false`): все, кроме выключателя,
попадают в общую оболочку: заказы, доска задач `/dev-board` и сотрудники — экраны одной страницы, одно меню, переход без перезагрузки (24.12). Новые разделы — так же: маршрут `OrderStudioApp`, шапка `PageHead` одного размера, строка в `TITLES` (`layout/SectionFallback.jsx`) для скелета загрузки — `docs/DESIGN.md`, «Новый раздел»; `?studio=0` открывает прежнее «Производство» только admin/director. `/` и адреса ERP
ведут в `/sales`, без доступа к продажам — «Разделы закрыты». «Обзор» (`src/overview/`) скрыт, адрес `/overview`. Меню — `OPEN_NAV` в `layout/orderNav.ts`; скрытые пункты лежат
в `ORDER_NAV`, их экраны работают по адресу с прежними правами. Правила ниже действуют при `PRODUCTION_OPEN = true`.

`App.jsx` выбирает оболочку чистой функцией `chooseShell` (`src/config/shellChoice.ts`, веха 8, решение К1)
в обёртке `ShellGate` — **один раз за загрузку страницы** на `user.id` (`key={user.id}`; перерисовка App,
`refreshProfile`, `TOKEN_REFRESHED` оболочку не меняют). Первое сработавшее правило решает:
1. аварийный выключатель `VITE_FEATURE_ORDER_STUDIO` = `'0'`/`'false'` → ERP всем, `?studio=1` его не обходит;
2. `?studio=1|0` — на один заход;
3. путь только раздела (`/sales…`, `/sales-staff`, `/order-settings`, `/express`, `/fabrics`, `/sku`, `/prices`, `/dev-board`) и `canUseSales` → раздел
   (F5 на `/sales/:id` остаётся в разделе);
4. выбор устройства `pinhead_feature_orderStudio` (`'1'` — кнопка «в ТЗ» у admin/director, `'0'` — `LeaveToProduction`
   и «в Производство» у admin/director; продавцу, МС и rop записанный `'0'` не мешает);
5. умолчание профиля: `canUseSales` и роль не admin/director (продавец, МС, rop) → раздел;
6. env `'1'`/`'true'` (dev, e2e) → раздел; 7. иначе **ErpApp** (Производство).
Env — тройка: `'0'`/`'false'` выключатель, `'1'`/`'true'` dev/e2e, пусто — по профилю (на бою пусто).
Выход стирает выбор (`pinhead_feature_orderStudio` в `APP_KEYS`). Маркер сборки = SHA + значение флага
(`scripts/build-id.mjs`): смена флага с redeploy даёт открытым вкладкам «Вышло обновление».
Выключатель гасит только интерфейс — права на сервере снимаются снятием отметок `is_sales`/`is_ms`.
Кнопка «Производство» в шапке раздела — всем с `canUseSales`; у продавца/МС/rop уводит одним заходом
(`/?studio=0`, без записи). Кнопка «в ТЗ» в ERP — только admin/director (ERP заморожен, Task 13 — по «да» владельца).

### 🏭 Производство — `src/erp/ErpApp.jsx`

| Путь | Компонент | Доступ |
|---|---|---|
| `/` | ErpDashboard (обзор производства) | Все |
| `/orders`, `/orders/:orderId` | OrdersScreen, OrderCard | Все |
| `/board` | ProductionBoard (таблица + канбан цехов) | Все |
| `/queue/:deptCode` | DepartmentQueue (очередь участка; `/queue` без кода убран 07.09) | Все |
| `/task/:stageId` | ProductionTask (производственное задание) | Все |
| `/plan` | PlanScreen (недельный план производства) | Все (правка — `plan.manage`) |
| `/load` | DeptLoad (загрузка цехов из плановых дат этапов) | Все |
| `/gantt` | GanttScreen (этапы полосами во времени) | Все |
| `/orders/:orderId/purchase-list` | PurchaseListPrint (печатный лист закупки) | Все |
| `/biz-tasks`, `/biz-tasks/:taskId` | BizTasksScreen — «Бизнес-задачи» (правки 19.10, п. 7): «Мне / Поставленные мной / Наблюдаю», фильтры в адресе; карточка задачи (на ≤ 760 px — вкладки «Задача / Обсуждение / История / Файлы»); вкладка заказа — `/orders/:id?tab=tasks` | Все читают (`erp_is_member`); ставят сотрудники ERP, управляют — `biz_task.manage` по должности |
| `/leftovers` | FabricLeftovers (остатки полотна по рулонам) | `warehouse.manage`, `material.receive`, `order.manage` |
| `/purchasing`, `/warehouse`, `/subcontracting`, `/experimental` | Закупка, Склад, Подряд, Эксперим. цех | admin, director |
| `/admin` | AdminScreen (пользователи, права, цеха, мощность, справочники, аварийный режим, заказы ТЗ, ошибки интерфейса) | admin, director |

### ✏️ Оформление заказа (ТЗ, Order Studio) — по профилю (`shellChoice`)

Весь раздел — только профилю с продажами (`canUseSales` в `orderstudio/layout/salesAccess.ts`, реэкспорт из `orderNav.ts`:
active + approved и `is_sales`, `is_ms` или роль admin/director/rop — зеркало `sales_is_seller() or
sales_is_lead() or sales_is_ms()`; МС без `is_sales` видит «Заказы в работе», своих не заводит). Остальных `LeaveToProduction` один раз переводит в «Производство»
(записывает `'0'`, `location.replace('/')`, петли нет). **Включение людям = отметка `is_sales`/`is_ms`
в `/sales-staff` по утверждённому владельцем списку, после зелёного чек-листа готовности** (веха 8).

| Путь | Компонент | Доступ |
|---|---|---|
| `/` | → redirect `/sales`; без доступа к продажам — «Разделы закрыты» | Все |
| `/overview` | Overview — «Обзор» (`src/overview/`, 23.12), из меню скрыт | Все |
| `/dev-board` | DevBoardApp — «Задачи разработки» (`src/devboard/`): колонки по этапам, фильтры в адресе, поиск `?q=`, архив `?archive=1`, задача `?task=OS-<номер>`; ленивый чанк | admin, director (решает база) |
| `/express` | ExpressCalc — «Экспресс-расчёт» (выбор параметров — `radiogroup`, итог `<output>`; бирок нет — К9 вехи 8) | С продажами |
| `/fabrics` | FabricsRefs — «Ткани и поставщики» (`orderstudio/refs/`): ткани, поставщики и палитры только для просмотра, цен закупки нет | С продажами |
| `/prices` | → redirect `/sku?tab=pricing` | admin, director |
| `/sku` | SkuEditor — «Каталог моделей и цен» (8 вкладок `?tab=`; «Зоны нанесения» с вехи 5б — только просмотр со ссылкой на `/order-settings?tab=flats&part=zones`; на ≤ 760 px — только просмотр, веха 8) | admin, director |
| `/admin` | «Сотрудники и доступ» (`src/admin/`, 24.12): «Люди», «Права», «Производство» (семь частей, `src/admin/production/`), «Журнал» (`src/admin/journal/`: ошибки, отметки продаж, старые заказы) | admin, director |
| `/sku-card/:id` | → redirect `/admin?tab=sku&card=<id>` | admin, director |
| `/orders`, `/print`, `/analytics`, `*` | → redirect `/sales` (`legacyRedirect`; старый `/sales/:id/item/:key` — тоже) | С продажами |
| `/sales` | SalesList — «Мои заказы» (продавец) / «Заказы отдела» (rop) / «Все заказы» (admin, director): доска по этапам или список (`pinhead_sales_view`), фильтры в адресе (`q`, `status`, `mine`, `mgr`, `pay`, `due`); колонки «Оплата», «Отправлен», «Готовность», порядок `sort=due\|updated`; пресет «К запуску» — `/sales?status=ready_to_launch&sort=due` (`LAUNCH_QUEUE_PATH`, МС и руководство, `canSeeLaunchQueue`) | С продажами |
| `/sales/:id` | OrderWorkplace — один экран без вкладок (23.12): шапка с клиентом и плитками, лента изделий, перед и спина, разделы изделия, справа «Итог» — готовность, оплата, цена и «Отправить в работу» (`#send`, единственная точка отправки). Изделие и панели — в адресе: `?item=<key>`, `tab=client` — «Заказ и клиент», `tab=design` — «Нанесения» с холстом konva (≤ 760 px — превью `<img>`), `tab=summary#send` — фокус на «Итоге». ТЗ по группам с предпросмотром — панель «ТЗ заказа» | С продажами |
| `/sales/:id/launch` | LaunchScreen — «К запуску» (веха 6+7): PDF ТЗ (`TzFrame`), чек-лист МС в форме факта, оплата, маршрут (просмотр), маржа, дата запуска; «Вернуть менеджеру» / «Запустить в производство»; итог — «Открыть PH-… в производстве», «Отметить: заказ сдан», «Следующий к запуску» | МС, admin, director (`canSeeLaunchQueue`) |
| `/sales-staff` | SalesStaff — «Сотрудники продаж»: «Ведёт заказы» (`is_sales`) и «Запускает в производство (МС)» (`is_ms`), `sales_set_staff(id, kind, on)`; веха 8 — журнал «Кто и когда менял (последние 50)» из `sales_staff_events` | admin, director, rop |
| `/order-settings` | OrderSettings — «Справочники заказа»: вкладки `?tab=suppliers\|labels\|packaging\|pricing\|tz\|flats` (поставщики и палитры, бирки и схемы, упаковка, правила цены, подвал ТЗ, «Флэты и зоны» — веха 5а: список силуэтов и кнопка «Загрузить типовые флэты» для admin/director; веха 5б — редактор флэта `?tab=flats&flat=<id>&view=<вид>` (`flat=new` — новый из SVG), режим «Зоны нанесения» `?tab=flats&part=zones`; правят admin/director, rop — просмотр); на ≤ 760 px — только просмотр (флэт — `FlatPreview` картинкой) | admin, director, rop |

## Документация

| Файл | Назначение |
|------|-----------|
| `CLAUDE.md` | Контекст для Claude (этот файл) |
| `docs/skills-pinhead.md` | Pinhead-часть скиллов, заменённых ECC |
| `docs/2026-10-05-ecc-review.md` | Обзор everything-claude-code |
| `docs/rules/INDEX.md` | **Указатель правил по темам** (75 файлов, перенос 15.09) |
| `docs/superpowers/plans/2026-10-26-order-flow-m5c-design-studio.md` | **Веха 5в «Дизайн» 2.0:** карта D0, этапы Э1–Э9, визуал (гибрид), решения владельца (3D отложено) |
| `docs/rules/react/INDEX.md` | **Карта подсистем React-приложения** (48 файлов, «где что лежит») |
| `pinhead-react/CLAUDE.md` | Контекст для Claude (вложенный, детали React-приложения) |
| `PROJECT.md` | История, статистика, roadmap |
| `docs/changelog/INDEX.md` | **Changelog** — записи сессий по файлу на месяц (перенос 26.09) |
| `docs/OPERATIONS.md` | Эксплуатация: инциденты, окружения, доступы |
| `SESSION-STATE.md` | Память проекта: текущее состояние, решения, next steps (две последние сессии) |
| `docs/sessions/INDEX.md` | **История сессий** — разделы «Состояние на …» по файлу на раздел (102 файла, перенос 24.09) |
| `supabase/rollout/r1910a/README.md` | **Правки 19.10, план A:** предусловия, порядок S1 → E1 → C1, откаты, триггеры, запрос «наследия» вышивки |
| `supabase/rollout/r1910b/README.md` | **Правки 19.10, план B («Бизнес-задачи»):** предусловие «A выкачена», T1 → T2 → фронт, смоук чата и `pg_cron`, откат T2, триггеры |
| `supabase/rollout/m8/CHECKLIST.md` | **Веха 8:** порядок выкатки L → фронт → K → M, триггеры отката, чек-лист «Готовность» и «Включение» |
| `docs/DESIGN.md` | Дизайн-система (токены, компоненты, UX-правила) |
| `docs/erp/*` | ERP: план, разборы таблицы/kontora24/ТЗ |
| `docs/erp/2026-09-27-order-v4-structure.md` | **Order v4** — целевая структура блока продаж, срезы 0–5; спека среза 0 и сверка с кодом 28.09 — рядом |
| `docs/PINHEAD-PORTAL-LOGIC.md` | Логика визарда |
| `docs/2026-07-27-erp-ux-audit.md` | Аудит UI/UX раздела ERP |
| `docs/2026-09-23-erp-code-review.md` | Код-ревью ERP: 13 находок, статус правок |
| `docs/2026-09-24-project-review.md` | Обзор проекта целиком: 15 находок по приоритетам, порядок работ |
| `docs/2026-09-26-project-review.md` | Обзор 26.09: 32 находки разведки, что сделано, бэклог |
| `docs/2026-07-29-full-audit.md`, `docs/2026-08-03-erp-audit.md`, `docs/2026-09-03-erp-audit.md`, `docs/2026-09-04-erp-ux-review.md`, `docs/2026-08-11-load-test.md` | Прежние аудиты — помечены superseded, читать как снимок на дату |
