# Состав приложения: модули и вехи (снимок до 25.12.2026)

> Перенесено дословно из `pinhead-react/CLAUDE.md` 25.12.2026. Снимок на эту дату: «Производство» здесь названо разделом по умолчанию, но с 23.12 оно скрыто.
> Действующие правила — `pinhead-react/CLAUDE.md`, файлы и маршруты — `docs/STRUCTURE.md`.

## Два раздела (выбор оболочки по профилю — `config/shellChoice.ts`, веха 8)

**С 23.12.2026 «Производство» скрыто** (`src/config/sections.ts`, `PRODUCTION_OPEN = false`): все, кроме выключателя,
попадают в общую оболочку: заказы, доска задач `/dev-board` и сотрудники — экраны одной страницы, одно меню, переход без перезагрузки (24.12); `?studio=0` открывает прежнее «Производство» только admin/director. `/` и адреса ERP
ведут в `/sales`, без доступа к продажам — «Разделы закрыты». «Обзор» (`src/overview/`) скрыт, адрес `/overview`. Меню — `OPEN_NAV` в `layout/orderNav.ts`; скрытые пункты лежат
в `ORDER_NAV`, их экраны работают по адресу с прежними правами. Правила ниже действуют при `PRODUCTION_OPEN = true`.

Оболочку выбирает `chooseShell` в `ShellGate` (`App.jsx`) один раз за загрузку на `user.id`:
выключатель `VITE_FEATURE_ORDER_STUDIO=0|false` → ERP всем; `?studio=1|0` на заход; путь раздела
(`/sales…`, `/sales-staff`, `/order-settings`, `/express`, `/sku`, `/prices`, `/dev-board`) + `canUseSales` → раздел;
записанный выбор устройства; продавец/МС/rop по умолчанию — раздел «Оформление заказа»,
admin/director — Производство. Подробно — `docs/STRUCTURE.md`, «Роутинг».
- **erp/** — 🏭 Производство (по умолчанию): ErpApp (lazy-экраны), layout,
  screens (Dashboard/Orders/OrderCard/ProductionBoard+Kanban/DepartmentQueue/
  ProductionTask/FabricPurchasing/AdminScreen; крупные экраны разбиты на под-компоненты:
  screens/orders/ — DueCell/OrderRow/OrderCardMobile/CreateOrderModal
  (+ create/: useTzDocs (ТЗ формы: загрузка при выборе, снимок для черновика
  с именем/типом/размером — 27.09 п. 12), SizeGridEditor (не даёт завести вторую строку того же цвета —
  дубли удваивали ввод, правка 21.09 п. 8), DraftPicker (выбор черновика прямо
  в форме; окна подтверждения при выходе больше нет — 21.09 п. 6),
  FormParts, ItemBlock (+ PrintBlock/CopyPrintPicker/TechBlock/LabelsBlock/PackagingBlock/
  RouteBlock — блоки позиции), TzSection, useOrderSubmit (сабмит), useOrderDraft (черновик),
  orderPayload.ts (сборка payload правки и создания) — форма разрезана, 09.10);
  screens/queue/ — Lightbox/PhotoAttach/TzBlock/QueueCard/QueueRow (компактная строка)/
  StageActionsPanel + useStageActions (действия цеха, общие со страницей задания)/
  MoveStageSelect (перенос в цех из панели)/форма закроя (правки 19.10):
  useCutReport (состояние, ошибки, payload) + CutResultTable («Результат кроя» —
  выпуск один раз по сетке позиции, «Размер вне заказа…») + CutUsageSection
  («Расход ткани» — группы «материал · цвет», режимы «Не использован / Полностью /
  Частично», «Использованы полностью», «Уточнить метраж рулона») + CutTotalsBar
  (липкая полоса итогов, один role="status"); рулоны «в работе» прежних сдач —
  окном RollFinishModal «Завершить рулон»/
  DefectWizard (мастер брака: 2 шага в Drawer);
  screens/DeptLoad.jsx — «Загрузка цехов» (/load): сетка «цех × день» из плановых дат этапов;
  screens/GanttScreen.jsx — «Гант» (/gantt): этапы полосами во времени, даты
  цепочкой «план → факт → срок заказа» с подписью источника (utils/gantt);
  screens/PlanScreen.jsx — «План производства» (/plan): недельная доска по дням,
  вкладки цехов, сводка «Все цеха», отклонения; screens/plan/ — PlanTaskCard/
  PlanSlotDrawer (план+факт+проблема+переписка)/PlanAddModal (постановка из общего плана);
  screens/queue/DeptPlanPanel.jsx — вкладка «План» в кабинете цеха;
  screens/orderCard/ — format/PlanCell/StageStepper/OrderItemSection/CommentsSection/HistorySection +
  useOrderDetail (общий хук данных)/OrderDrawer/OrderDrawerHost (боковая карточка, редизайн)/
  TzDocsSection (ТЗ в PDF: загрузка, назначение цехам, версии)/
  EconomicsSection (вкладка «Экономика позиции», правка 20.09 п. 9: расход и стоимость
  полотна, средняя сборка, прямая себестоимость — считает сервер, право `economics.view`;
  с 27.09 п. 8 расход в метрах, «Себестоимость годной единицы» и «Затраты
  на единицу клиентского тиража») + LossesSection («Остатки и потери
  по заказу»: пригодные и списанные остатки, корректировки, плюсы, брак,
  в работе — раскрываются до рулона и этапа);
  components/chat/ — ChatWindow (окно поверх ERP, смонтировано в ОБОЛОЧКЕ: переживает
  переход между разделами)/ChatPanel (лента: дни, группы по 5 минут, граница
  непрочитанного, «Новые сообщения, N»)/ChatMessage/ChatComposer/ChatSection (вход
  с экранов)/ChatNotifyMenu (режим подписки)/ChatReadReceipts («Прочитали N»);
  layout/NotificationCenter + layout/NoticePopups (центр и всплывающие под колоколом;
  очередь показа считает `utils/noticePopups`, первая загрузка сессии молчит);
  «Бизнес-задачи» (правки 19.10, план B): screens/BizTasksScreen.jsx (`/biz-tasks` и `/biz-tasks/:taskId` —
  один ленивый вход) + screens/bizTasks/ (BizTaskList, BizTaskCreateForm + PersonPicker, BizTaskCard — на ≤ 760 px
  вкладки, BizTaskActions + диалоги перехода/срока/людей/описания, BizTaskChecklist, BizTaskHistory, BizTaskFiles,
  bizTaskView/bizTaskCardView), вкладка заказа screens/orderCard/OrderBizTasksTab + useOrderBizTasks, менеджер
  заказа OrderManagerField, предупреждение при отгрузке screens/useShipConfirm; модель и права — utils/bizTasks.ts
  (`BIZ_TASK_TRANSITIONS`, `isBizTaskStaff`, `canManageBizTasks`, `bizTaskActions`, `isOverdue`), диалог задачи —
  тот же ChatPanel с `taskId` (components/chat/useTaskChat + utils/bizTaskChat), стор — store/slices/bizTasksSlice.ts,
  переход из уведомлений — utils/noticeNav (`inAppLink`). Пишут только RPC `erp_biz_task_*`; правила —
  `docs/rules/pravila-biznes-zadach-19-10.md`;
  screens/admin/ — PermissionsTab (матрица прав)/DictionariesTab (справочники + статусы r/o)/
  SkuCatalogTab (каталог моделей: сетка, поиск и фильтры в адресе)/
  InviteModal (выдача ссылок)/UserModal (карточка учётной записи: имя, логин, пароль, удаление);
  screens/skuCard/ — SkuCardPage (/sku-card/:cardId: Описание · Технический пакет · Заказы ·
  История) + SkuCardLink (ссылка на карточку из разработки и из позиции заказа);
  screens/warehouse/ — MaterialReceiptCard → AcceptMaterialForm (форма материала с 05.10 п. 4:
  рулоны строками, итог в закреплённом низу, план/факт/документы/история свёрнуты;
  ReceiptHistory — поставки и рулоны по receipt_id) (план/факт, правка 4.1.3; веса рулонов
  и дозаполнение веса у принятых до правки — 21.09 п. 2; ширина/плотность/метраж
  поставщика на рулон — 27.09 п. 4) + RollParamsFields (поля рулонов при приёмке
  и дозаполнение параметров у принятых до правки)/MarkingCard/PackShipCard/
  SubcontractReceiptCard (приёмка от подрядчика, правка 4.2.1) — задачи склада),
  screens/FabricLeftovers.jsx — «Остатки ткани» (/leftovers, правка 21.09 п. 5):
  рулоны с ненулевым остатком, вес, цена и заказ-источник; остаток это САМ рулон,
  отдельной сущности нет; с 27.09 п. 4 — в метрах с источником, ширина,
  плотность, цена за метр, кг «расчёт» рядом;
  screens/purchasing/ — AddPurchaseModal (модалка «Новая закупка», подсветка
  обязательных полей — 27.09 п. 1; ширина и плотность у ткани — п. 4),
  PurchaseFields (+ FabricParamsFields: ширина/плотность в таблице закупки),
  SupplierOptionsModal (сравнение вариантов поставщика, правка 10),
  purchaseLabels.js (подписи; `pricePerUnitLabel` — цена по ЕДИНИЦЕ материала,
  одна функция на таблицу, карточку планшета, инлайн-правку и модалку),
  components (StageReportForm + SizeReportSection (размерная таблица сдачи, остаток
  по размерам) + useStageReports (отчёты предков и свои — 27.09 пп. 6, 7) +
  RollParamsForm (параметры рулона для учёта в метрах: общая для закроя
  и склада, расчёт виден до нажатия — 27.09 п. 4; чистый вес у рулона без веса — 28.09) +
  useForeignRolls (остатки других заказов для формы закроя),
  ErpKanban + kanban/ KanbanCard/useTouchDndPolyfill, InlineEdit, PageHead, ErpSkeletons,
  ErpStates (LoadFailed/EmptyResult/EmptyState — единые состояния раздела, вид в States.module.css),
  Icon + icons.js (свой SVG-набор 48 иконок вместо эмодзи), Button (`ariaDisabledReason` — блок по условию
  с причиной, правки 19.10), Field (свои *.module.css),
  RouteProgress (маршрут в штуках), QueueFilters, DictionaryDatalist, TzViewer (PDF в iframe) +
  редизайн-примитивы: Badge/Drawer/Pagination/FilterBar/Stepper/Pipeline), store/ (composition-root
  useErpStore.ts + слайсы в slices/ + useOrderDrawer.ts (боковая карточка) + useErpSearch.ts (глоб. поиск)
  + useErpAccess.ts (права: can/canActIn/canDo) + useStagePermissions.ts (права на этап по действиям) + useDictionary.js (активные значения справочника);
  orders/stages (+ stageGates.ts — гейты закрытия у писателя: файл → программа
  вышивки → тираж → закупка/рулоны, не учтённые изделия)/materials/procurement/subcontracting/employees/permissions/dictionaries/tz/plan/realtime;
  realtimeCoalesce.ts (серия событий → одно перечитывание), realtimeHelpers.ts, reworkEvents.ts (журнал
  переделок с кэшем по `id:qty`), slices/rollActions.ts (действия с рулонами: судьба остатка,
  параметры, место хранения, остатки по всем заказам — 28.09), attempts.ts (ключи попыток сдачи по этапу —
  в модуле, не в состоянии: повтор не спишет метры дважды, 27.09 п. 4),
  authHelpers.ts у useAuthStore;
  контракт+DTO в types.ts, плумбинг в shared.ts, чистые хелперы в orderHelpers.ts;
  точечный realtime, ленивый архив, RPC erp_create_order, pendingMutations),
  utils (routes/time/stageUi/orderForm (+ orderDraftEnvelope — снимок черновика,
  файлы проходят нормализацию)/stageRemaining (не учтено = принято − сдано − брак,
  пока предшественник в работе — от большего из тиража; stageDonePatch пишет принятое)/
  stageInput (выход этапа = факт, прозрачный этап, itemProducedQty — 05.10)/progress/filterStages/queueEntries/queueOrder/
  stageMove/permissions/kanbanDrop/stageDone/tz + tzFile/deptLoad/planCard/planDay/
  sizeGrid (схлопывает дубли `(цвет, размер)` при ЧТЕНИИ — один раз на пятерых
  читателей)/cutUsage (+ cutUsage.examples — модель «Расхода ткани» 19.10: три режима рулона,
  payload без размеров, средний по материалу)/embroideryPhase (фаза вышивки одной строки, зеркало
  `erp_embroidery_is_phased`; тексты экранов — embroideryPhaseText)/fileLimitText («До 30 МБ на один файл»,
  сводка пачки)/cutRolls (расход в метрах, доступно по рулону, тексты отказов
  общие с RPC)/cutExtras (производственный «плюс», накопительно)/
  rollFinish (сводка метража рулона в закройке и план завершения рулона:
  замер → уточнение полного метража, 05.10 п. 5)/
  fabricMetres (формулы кг ↔ м и ₽/м, `fmtM`/`fmtKg`, рабочий метраж рулона
  с источником — 27.09 п. 4)/rollParams (параметры рулонов приёмки → payload
  `p_roll_params`)/foreignRolls (рулоны других заказов как варианты закроя — 28.09)/
  analyticsCsv (выгрузка аналитики в CSV)/reportTotals (числа отчёта из разбивки — правило одно
  с сервером)/itemEconomics (подписи экономики: пробелы, покрытие, пересчёт)/
  fabricLeftovers/attachmentView/deptMap (карты участков, WeakMap по массиву)/cellKey (`CELL_SEP`)),
  orderFormGrid.ts (размерная сетка формы, реэкспорт из orderForm),
  data/departments, types.ts, erp.module.css (брейкпоинты 760/480,
  pointer:coarse). Touch-DnD канбана: mobile-drag-drop (dynamic import).
  PWA: public/manifest.webmanifest + icon-192/512.
- **orderstudio/** — ✏️ «Оформление заказа» (ТЗ, Order Studio; по профилю, `shellChoice`): визард,
  SKU, Order v4 (без аналитики продаж и канбана v3 — убраны в вехе 1, 16.10). Оболочка —
  `orderstudio/layout/` (OrderLayout/OrderSidebar/orderNav, новый дизайн из `src/ui/`). Компоненты ниже — его состав.
  Веха 2 (17.10): `api/salesTransitions` (статус и оплата v4 — только RPC), `api/artworks`
  (закрытый бакет `order-artworks`), `bridge/launch` (прототип запуска через стор ERP).
  Правила — `docs/rules/pravila-prav-i-strazhey-order-v4-veha-2-17-10.md`.
  Новый дизайн (23.12): весь раздел — на деталях `src/ui/` (`theme.module.css` — токены и кнопки, `kit.jsx` —
  PageHead/Select/Seg/Section/Empty/PageSkeleton, `Drawer.jsx` — Drawer и Dialog, `Question.jsx` — окно-вопрос, `Hosts.jsx` — сообщения, вопросы
  и «Вышло обновление» (ставит оболочка), `ScrollBox.jsx`, `Icon.jsx` — Lucide,
  `growFrom.ts`); из `src/erp` не берёт ни деталей, ни вёрстки. Правила — `docs/DESIGN.md`, первый раздел.
  Веха 3 (17.10, экран переделан 23.12): `workplace/` — экран заказа `/sales/:id` без вкладок. OrderWorkplace держит
  адрес (`item`, `tab=client|design|summary`, разовая `sec=<раздел>` — `model/itemHref`), буфер и панели; OrderHead — шапка и плитки; ItemList — лента изделий;
  ItemPreview — перед и спина (ленивый `design/preview/FlatViews`), меню изделия; ItemTab — разделы на `Section`
  (GarmentPanel на панелях визарда, QtyScale — шкала тиража на `pricing/qtyScale`, PrintLine, `screens/LabelCards` —
  бирки карточками, `screens/LabelArt` — макет бирки, упаковка с ценами); OrderTotal — «Итог» справа (готовность, оплата,
  цена, отправка); ClientPanel — ленивая панель «Заказ и клиент»; `screens/orders/orderFacts` — подписи и силуэты в цвете ткани;
  `itemSummary` — что внутри свёрнутого раздела; SaveIndicator; `itemBuffer` — буфер позиции в `useStore`;
  `screens/SalesList` — «Мои / Отдела / Все заказы»; `admin/SalesStaff` (`/sales-staff`,
  признак `profiles.is_sales`); `model/itemOps` (копия в другом цвете, разнесение);
  `model/editable`; доступ `canUseSales` (с вехи 8 — `layout/salesAccess.ts`, реэкспорт из `layout/orderNav.ts`). Визард v3 как экран, перенос
  «Оформить как заказ v4», мастер позиции и старая карточка SalesCard убраны.
  Правила — `docs/rules/pravila-rabochego-mesta-i-revizii-klienta-veha-3-17-10.md`.
  Веха 4 (17.10): `admin/OrderSettings` — «Справочники заказа» `/order-settings` (admin, director, rop;
  вкладки `?tab=suppliers|labels|packaging|pricing|tz`, реестр `admin/orderSettingsTabs.ts`, на ≤ 760 px
  только просмотр), `admin/useCatalogEditor` (свежее чтение, конфликт, запасной путь),
  `admin/tabs/*` (поставщики и палитры, бирки и схемы, упаковка, правила цены, подвал ТЗ);
  `catalog/` (типы и сиды справочников, `suppliers` — палитра по поставщику ткани, `labels` — цена
  бирки из библиотеки); `api/catalogAdmin` — единственный писатель `app_config`/`catalog_config`
  (RPC `catalog_put`/`prices_patch`); «Сотрудники продаж» `/sales-staff` — `is_sales` и `is_ms`
  (МС на стороне ТЗ), правит и rop. Правила — `docs/rules/pravila-spravochnikov-zakaza-i-ms-veha-4-17-10.md`.
  Веха 5а (17–18.10): `design/` — панель «Нанесения» в заказе (`/sales/:id?tab=design&item=`): холст
  konva с флэтом позиции, логотипы (PNG/JPEG/WEBP/SVG/PDF/AI → бакет `order-artworks`), инспектор,
  слои, undo, «Скачать PDF макета» (jsPDF + svg2pdf, ленивый по клику); на ≤ 760 px — превью `<img>`.
  Ленивые чанки: `DesignTab` (холст ≤ 100 кБ gzip), `DesignSide`, `DesignPreview`, `exportPdf`, `loadPdf`
  (pdfjs), `seedFlats`. Источник правды — заказ: запись только `useDesignStore.commit` → `useSalesStore.edit`;
  `layout` нанесения — геометрия v1 без путей (`model/layoutMark` — разбор без zod для оболочки Order);
  `PrintRow placed` в разделе «Нанесения». Флэты — приватный бакет `garment-flats` (`api/garmentFlats`) +
  `app_config.garmentFlats` (`catalog/flatsSchema` на `zod/mini`, `useFlatsCatalog`, `pickFlat`);
  вкладка «Флэты и зоны» `/order-settings?tab=flats` (`admin/tabs/FlatsTab`, кнопка «Загрузить
  типовые флэты» — admin/director). Техники — `model/printMethods.ts`. Карта модуля и бюджет —
  `src/orderstudio/design/README.md`; правила — `docs/rules/pravila-dizain-meikera-veha-5a-18-10.md`.
  Веха 5б (18.10): админка «Флэты и зоны» — `admin/flats/` (ленивые `FlatEditor` с холстом konva
  `canvas/` и `FlatPreview` без konva для ≤ 760 px; `saveFlat` + `useFlatEditor` — файлы всех видов
  → `putCatalog` одного флэта; `ZonesCatalogEditor` + `zonesEdit` — справочник зон с `tz_row`
  и «снять / вернуть»), чистое ядро `design/edit/` (виды, зоны, якоря,
  размеры, id, новый флэт из SVG, зеркальный рукав, калибровка, `validateFlat`), версии —
  `design/catalog/flatVersion.ts` (`history[]`, `flatAtVersion`, `geometryOf`); строки ТЗ —
  `catalog/tzRows.ts`. Адрес: `?tab=flats&flat=<id>&view=<вид>`, `flat=new`, `part=zones`.
  Холст рабочего места — рукава и геометрия по версии позиции (`design/ui/useItemFlat`,
  `FlatNotices`). Миграция I `20261018090000_flats_admin` — форма и триггер-страж справочников;
  правила — `docs/rules/pravila-flety-i-zony-veha-5b-18-10.md`.
  Веха 6+7 (18.10): ТЗ в PDF, отправка, оплата, «К запуску», запуск в ERP. `tz/model/` — чистая модель
  (группы `tzGroups` по модели, ткани, цветам деталей и набору нанесений; документ `tzDocument`; раскладка
  `layoutTz`/`layoutTzPrints`/`layoutPager`/`layoutGrid`, `fitText`; глифы шрифта `pdfGlyphs`/`sendGlyphs`;
  `tzHash` (sha-256 зависимостью `digest`, без `issuedOn`/`footer.link`), `tzFileName`, `sendChecklist`
  (+ `SERVER_SEND_RULES`), `groupDiff`, `safeUrl`); `tz/pdf/` — движок (`tzPdf`, `drawBoxes`, `tzImages`,
  `tzPdfError`) на `design/export/pdfCore.ts`, грузится только `tz/ui/tzExport.ts`; `tz/sendToWork.ts` —
  цепочка «Отправить в работу»; `tz/ui/` — ленивый `TzSummary` внутри «Итога» (`SendPanel` + `ChecklistView`,
  `RepeatPanel`), ленивый `TzGroupsPanel` — панель «ТЗ заказа» (группы с предпросмотром), `KpButton`, `ReturnBanner`; `tz/tzCatalogs.ts` — одна сборка
  справочников для хэша; `tz/appOrigin.ts` (`VITE_APP_ORIGIN`). `payment/PaymentPanel` — оплата кнопками,
  «без оплаты» с причиной (lead). Стор: `applyServer`, `beginSend`/`endSend`/`editDuringSend`.
  Запуск: `bridge/launch.ts` (шаги `check → bootstrap → payload → tzcheck → files → recheck → create →
  transition`, `onStage`), `launchFiles` (копия ТЗ на каждую позицию ERP, макеты к нанесениям и биркам, тип
  по байтам), `erpKeys`, `tzCheck`, шлюз `erpGateway` (стор ERP — единственный путь); `api/erpFiles.ts` —
  писатель `erp-attachments`; `api/salesEvents.ts` — последний возврат и «без оплаты». Экран «К запуску» —
  `launch/` (`/sales/:id/launch`, ленивый `LaunchScreen`, `LaunchCheck`, `LaunchOutcome`, `ReturnDialog`,
  `TzFrame`, `RouteView`), пресет списка `LAUNCH_QUEUE_PATH`. Миграция J `20261018120000_order_v4_launch`.
  Сверка имён и замеры — `src/orderstudio/tz/README.md`; правила —
  `docs/rules/pravila-tz-i-zapuska-veha-6-7-18-10.md`.
  Веха 8 (18.10): выбор оболочки `config/shellChoice.ts` + `ShellGate`, `layout/salesAccess.ts`, маркер
  сборки SHA + флаг (`scripts/build-id.mjs`), кнопка «Производство» всем с доступом; общий `.srOnly` —
  `orderstudio/ui/a11y.module.css`. Зона нанесения по id (`zone_id`: холст, `PrintRow`, цена кармана, строка ТЗ),
  «Комментарий для цехов» `workplace/OrderNotesField.jsx` (только когда сервер знает поле —
  `api/serverZoneNotes.ts`), ревизия клиента 4; журнал признаков `admin/SalesStaffJournal.jsx`;
  палитра модели `catalog/allowedColors.ts`; подложка по цвету изделия `model/garmentTextile.ts`.
  `components/editors/SkuEditor` и `ExpressCalc` (+ `express/`), панели `steps/garment/*` — на CSS-модулях
  (с 23.12 — на деталях `src/ui/`), `AdminPanel` — старые заказы только просмотр;
  удалены `editors.css`, `express.css`, `garment.css`, `PageHeader.jsx`, `useCommentsStore.ts`. Миграции L/K/M — файлы
  `supabase/rollout/m8/`, отчёт о ничьих файлах — `supabase/functions/order-files-gc/`. Правила —
  `docs/rules/pravila-vklyucheniya-i-restayla-veha-8-18-10.md`.
  Веха 5в, Э1 (26.10): силуэт только своей модели — `design/catalog/pickFlat` (`flatFitsModel`, `flatsForModel`,
  `flatMismatch`), блок новых логотипов в `useDesignTab`, пункт `flat:<key>` чек-листа по `layout.flat_id`; пределы
  размера по технике — `size` в профилях `model/printMethods.ts` + `methodSizeIssue` (подсказка `PrintRow`, PDF
  макета, чек-лист); строка техники в цене — `PrintPrice.tech` + `pricing/printTech.ts`; отступ в ERP — `offsetNote`.
  План — `docs/superpowers/plans/2026-10-26-order-flow-m5c-design-studio.md`; правила —
  `docs/rules/pravila-dizain-veha-5v-e1-26-10.md`.
  Веха 5в, Э2 (26.10, флаг `designStudio`, `?design2=0` — прежний вид): части сцены — один ленивый модуль
  `design/ui/stage/StageParts.jsx` («Стандарты Pinhead» — `panel/presetOps`, «Разметка / Как на изделии»,
  проверки под холстом + статус строк `panel/printStatus`, «Показать на цвете», итог позиции); копия на вид,
  Ctrl+D и вставка слоя — `panel/copyOps` (через `import()`); в чанк холста — только пропы и поля стора,
  лёгкие функции — `panel/printList.ts`.
  Веха 5в, Э2б: лекало детали `FlatView.pattern` (GEOMETRY вида), разбор DXF/SVG — `design/edit/pattern/`
  (в редакторе флэта — `import()`), вкладка «Лекала» `admin/flats/PatternSection.jsx` + `patternAlign.ts`,
  лист «Выкройка» — `export/buildPatternSvg.ts` + ленивый `ui/stage/PatternSheet.jsx`.
- Админка: в новой оболочке — `src/admin/` («Сотрудники и доступ», 24.12), в «Производстве» — прежний erp/screens/AdminScreen.
  Меню профиля — `src/profile/` (тема, пароль, сообщение о проблеме, выход).
- Правила ERP: см. SESSION-STATE.md и docs/DESIGN.md в корне репо.

## Структура src/
- components/ — UI-компоненты
  - steps/garment/ — панели визарда: SkuList (expandable cards; `readOnly`, `reorderable`), FabricGrid,
    ColorPicker, SizeTable (`readOnly`, `children` — шкала тиража под сеткой), ExtrasAccordion — разделы экрана заказа
    (шаги визарда v3 убраны в вехе 3)
  - editors/ — SkuEditor («Каталог моделей и цен», 8 вкладок; ≤ 760 px — только просмотр), ExpressCalc («Экспресс-расчёт»); CSS-модули (веха 8)
  - editors/express/ — четыре режима `?t=` (ItemMode, PrintMode, WorksMode, FabricMode; кроме первого — ленивые), модели expressModel / printModel / worksModel / fabricModel, OptionGroup, ModelSelect, QtyField, блоки техник, зон, обработок и итога
  - editors/sku/ — SkuItemsTab, SkuFabricsTab, SkuTrimsTab, ExtrasEditor, SkuHardwareTab, PricingTabContent (+ PricingMatrixTabs, PricingRulesTabs), CategoryRulesTab, ZonesCatalogTab (просмотр со ссылкой, веха 5б), AddSkuModal, ZonesModal, SkuDetailModal (+ skuDetail/), RateBar, ScrollTable, skuExcel, useSkuSave
  - auth/ — AuthLayout (каркас экранов входа), AuthScreen, JoinScreen, NewPasswordScreen, AccessWall, AdminPanel (старые заказы v3 — только просмотр, примитивы ERP)
  - shared/ — ErrorBoundary, Skeleton; Toast, UpdateBanner, ConfirmDialog — вид «Производства» (у входа, «Оформления заказа» и доски задач — `ui/Hosts.jsx` на тех же сторах)
  - шапка и меню Order — orderstudio/layout/; общие детали нового дизайна — ui/
- store/ — Zustand (все .ts)
  - useStore.ts — store визарда (6 слайсов); с вехи 3 — буфер ОДНОЙ позиции рабочего места
    (`resetItemFields`, сброс при выходе через `appReset.registerAppReset`)
  - slices/ — все .ts: wizardSlice, productSlice, itemsSlice, detailsSlice, catalogSlice, orderSlice (действия зон визарда убраны в вехе 5а)
  - useAuthStore.ts (+ devAutologin.ts, devProfiles.ts — подмена профиля только в DEV), useOrdersStore.ts (v3 только чтение), useToastStore.ts, useConfirmStore.ts (useCommentsStore удалён в вехе 8)
- utils/ — все .ts: pricing, skuRules, validate, mockup, deadline, i18n, typograph (неразрывные пробелы), quoteRules (округление до 5 ₽, порог шелкографии)
- config/ — features.ts (флаги, env-тройка, `FEATURE_STORAGE_KEYS`), shellChoice.ts (выбор оболочки)
- lib/ — все .ts: supabase, api, storage (+ Supabase Storage: sku-photos), catalogs
- types/ — TypeScript типы: order, catalog, auth, pricing
- data/ — fallback данные: prices, skuCatalog (с description, sizeChart, photos), extras, fabrics, colors
- hooks/ — useFocusTrap.js, useEffectiveRules.ts, useMediaQuery.js, useScrollHints.js, useScrollRestore.js

