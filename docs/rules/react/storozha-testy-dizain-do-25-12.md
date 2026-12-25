# Сторожа, тесты, ключевые правила и дизайн «Производства» (снимок до 25.12.2026)

> Перенесено дословно из `pinhead-react/CLAUDE.md` 25.12.2026. Снимок на эту дату: числа тестов и сборка Chromium в облачном контейнере устарели, раздел Design System описывает «Производство».
> Действующие правила — `pinhead-react/CLAUDE.md`, файлы и маршруты — `docs/STRUCTURE.md`.

## Ключевые правила
- Общение с пользователем: всегда на русском языке
- Цены: getPrices() -> store -> localStorage -> DEFAULT_PRICES
- Каталоги: Supabase (app_config + catalog_config) -> localStorage -> defaults
- Все каталоги в Zustand store (catalogSlice): skuCatalog, fabricsCatalog, trimCatalog, extrasCatalog, hardwareCatalog, labelsCatalog
- app_config хранит: sku_catalog, prices (+ `packOptions`/`prepFees`/`minMarginPct`, `flexMatrix`), extrasCatalog, hardwareCatalog, categoryRules, zonesCatalog, labelLibrary, tzSettings (веха 4), garmentFlats (веха 5а: флэты изделий; в `loadAllCatalogs` не входит — холст читает сам; веха 5б — `history[]` прежних версий, рукава, `tz_row` у зоны); zonesCatalog с вехи 5б — `tz_row`, `active` (правит только «Флэты и зоны»; `ph_zones` больше не читается)
- catalog_config хранит: fabricsCatalog, trimCatalog, suppliers (веха 4: поставщики с палитрами)
- Запись справочников — только `orderstudio/api/catalogAdmin.ts` (RPC с базой; сторож `catalogWrites.test.ts`); стор знает `catalogSource: 'db' | 'fallback'` — на запасном пути редактор не сохраняет
- hex из справочника в стиль — только через `utils/sanitizeHex`
- SKU Editor: 8 табов (items, fabrics, trims, extras, hardware, pricing, rules, zones)
- CategoryRules: per-категория (allowedTechs, moq, availableSizes, defaultExtras, allowedZoneTechs)
- Per-SKU overrides: allowedFabrics, allowedExtras, availableSizes, overrides (techs/moq/colors), priceMultiplier
- Зоны нанесения: динамические (ZoneDefinition в zonesCatalog), не хардкод
- Визард: useEffectiveRules() → фильтрация техник, цветов, размеров, тканей, обработок
- SKU фото: Supabase Storage bucket `sku-photos`, до 4 фото на артикул, поле `photos[]` (photoUrl удалён)
- Черновик визарда v3 (`pinhead_draft`) убран в вехе 3: ключ стирается разово при загрузке раздела ТЗ; заказ v4 сохраняется автосохранением `useSalesStore` (ревизия клиента `SALES_CLIENT_REV`, `expected_updated_at`)
- Роли: admin > director > rop > manager > production > designer
- Auth states (ProfileStatus): active | pending_approval | disabled | no_profile
- Пользователи: soft-delete (active=false), не hard delete
- RLS: manager видит только свои заказы
- Supabase ключи только через .env (VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY)
- Dark mode: html[data-theme="dark"], переключатель — в меню профиля (Order, доска задач) и в шапке ERP, persist в localStorage

## Не трогать без тестов
- utils/pricing.ts + pricingCore.ts — 88 тестов (pricing.test.js + pricing-extended.test.js)
  и pricingCore.test.ts; формула — в ядре, pricing.ts — обёртки с getPrices()
- utils/costRules.ts + printRules.ts — формула правок CRM 13.10 (накладные, группы наценки,
  срочность, DTF/DTG/вышивка); контрольные примеры документа — costRules.test.ts, printRules.test.ts
- orderstudio/ — priceOrder (16), tzToErpDraft (22, сторож контракта с формой ERP),
  salesOrders (7, туда-обратно с RPC), useSalesStore (очередь автосохранения),
  erpImports (сторож: без рантайм-импорта ERP; стор ERP — только шлюз `bridge/erpGateway.ts`, ровно
  пять модулей ERP, сам шлюз — только `import()` из `bridge/launch.ts`), salesTransitions (переходы v4, проверка запуска, оплата — только RPC),
  bridge/launch (запуск: launch_check → tzcheck → копии файлов → recheck → createOrder → transition
  с `p_erp_order_id`; 6+7), api/artworks
  (бакет order-artworks), сторожа orderV4Rights (стражи и RPC вехи 2), orderArtworksBucket,
  probesFiles (пробы `supabase/probes/`), wizardAdapter (`garmentPatch` — запись по разнице),
  leaveGuard, веха 3: workplace/itemBuffer (буфер позиции: быстрый переход, загрузка
  ничего не пишет), OrderWorkplace (адрес и панели, только чтение, тексты состояний), itemOps,
  orderNav (`canUseSales` — зеркало сервера), workplaceSource и deadCode (сторожа: нет
  `app_config` в рабочем месте, удалённые модули не импортируются и не названы живыми в CLAUDE.md),
  pricing/wizardParity (цена буфера = цена заказа); веха 4: catalog/seedsMatch (сид миграции G =
  `seeds.ts`, цены бирок = `pricingCore`), catalog/catalogKeys (ключи уникальны по двум таблицам),
  catalogWrites (единственный писатель справочников), useCatalogEditor (конфликт, запасной путь),
  catalog/suppliers и catalog/labels (снятое значение в заказе остаётся); веха 5а: design/designGuards
  (нет импортов ERP и HTML-строкой в DOM, ядро без React), design/assets/sanitizeSvg + sniff + assetGuards
  (белый список SVG, тип по байтам, object URL только в кэшах картинок), design/model/pricingParity (цена
  холста = цена строки), layoutMark (эталон против zod), useDesignStore (запись только в черновике, undo),
  DesignTab (открытие ничего не пишет), export/pdfGuards (PDF только `import()`), seed/garmentFlatsSeed
  (сид проходит санитайзер, `zone_id` есть в справочнике зон), garmentFlatsBucket / flatsWrites /
  artworkWrites (бакеты и единственные писатели), ui/konva (ядро konva без Tween, плагины сборки);
  веха 5б: catalog/flatVersion (классификация GEOMETRY_KEYS/META_KEYS по ключам схем, история),
  designGuards (`edit/` без api/стора/тостов), admin/flats/saveFlat (файлы до справочника, «v2…v6 заняты →
  v7», сбой переноса), zonesWrites (один писатель зон), flatsAdminGuards и canvas/canvasGuards (нет ERP,
  HTML-строк, иконок без aria-label), catalogKeys (паритет FLATS_CASES ↔ пробы I, ZONE_ID_RE в SQL),
  bundleBudget5b (konva не в OrderSettings/FlatsTab/FlatPreview);
  веха 6+7: orderV4Launch (J — тела B/F + блоки правок, md5, гейты экрана = J, эталон 960 сочетаний,
  `SERVER_SEND_RULES`), mockContract (мок e2e = тексты J), tz/model (5 фикстур образцов, хэш, глифы, цены
  не в ТЗ — tzModelGuards), design/export/pdfGuards (jsPDF только в pdfCore, tzPdf только `import()`, ссылки
  только после `isSafeHttpUrl`), sceneGolden (лист макета 5а побайтно), bridge/launchFiles + erpKeys (ключи,
  тип по байтам, 409), tzCheck, erpFilesWrites и artworkWrites (единственные писатели), tz/bundleBudgetM67;
  веха 8: config/shellChoice (таблица правил и их порядок) + App.test (оболочка не меняется на перерисовке),
  orderV4M8 (L/K/M: порядок, md5-цепочка, лексика файлов контроллера, CHECK = `ZONE_ID_RE`), orderFilesGc и
  scripts/lib/orderFileHolders.test.mjs (носители, ворота, удаление только `apply` + секрет), ordersReadOnly
  (нет записи `orders` в обход RPC), devProfilesGuard, ui/a11yGuards, skuGuards / expressGuards /
  garmentCss / deadCss (модули на токенах, мёртвый CSS), bundleBudgetM8, ciVisualGuard (пересъёмка только `studio-`),
  mockContract (тексты и порог K), deadCode (удалённые модули вехи 8)
- store/slices/ — 796 тестов зависят от них
- erp/utils/ progress · filterStages · queueOrder · stageMove · permissions — чистая логика
  волны 1, 88 тестов
- erp/utils/tz.ts — резолюция версий и гейт ТЗ, 38 тестов
- erp/utils/queueEntries.js — единый источник групп очереди, 21 тест

Сторожа, читающие файлы, — под `// @vitest-environment node` (сторож `guardEnv.test.ts`);
обходчик исходников один — `src/testutil/sourceFiles.ts`. Полный прогон и линт
в контейнере 16 ГБ — по очереди (`--maxWorkers=3`), иначе процесс убивается.

## Тесты
```bash
npm run test      # unit-тесты (Vitest); сколько — PROJECT.md, «Статистика» (с датой)
npm run typecheck # tsc --noEmit, strict: true — 0 ошибок обязательно
npm run e2e       # E2E (Playwright, 24 спеки на 24.09 + визуальные эталоны).
                  # @playwright/test ждёт сборку 1208, а предустановлена 1194 —
                  # вместо временного конфига проще разложить ожидаемые пути
                  # из имеющихся бинарников:
                  #   mkdir -p /opt/pw-browsers/chromium_headless_shell-1208/chrome-headless-shell-linux64
                  #   ln -s .../chromium_headless_shell-1194/chrome-linux/headless_shell \
                  #         .../chromium_headless_shell-1208/chrome-headless-shell-linux64/chrome-headless-shell
                  #   ln -s .../chromium-1194/chrome-linux .../chromium-1208/chrome-linux
                  # Тогда работает штатная команда, без своего конфига
npm run lint      # 0 ошибок обязательно
npm run build     # успешный билд обязательно
```

**E2E `.env` больше не требует** (правка 31.08). Фиктивные ключи Supabase
задаёт сам `playwright.config.ts` обоим серверам, поэтому `npm run e2e`
работает на чистом клоне и в свежем контейнере. `.env` по-прежнему нужен
для `npm run dev` против боевой базы; unit-тестам он не нужен вовсе —
`setupTests.js` мокает `lib/supabase` целиком.

**Почему это чинилось.** `lib/supabase.ts` бросает «Missing Supabase
credentials» на уровне модуля — до React, поэтому ErrorBoundary
не срабатывает, а Playwright видит пустой `<div id="root">` и сообщает
«element(s) not found» про КАЖДЫЙ локатор. Мок сети не спасает: он
перехватывает запросы, а падает импорт. Отказ читается как десяток
сломанных спек, и найти в нём «нет настройки» нельзя — прежняя редакция
этого раздела прямо советовала «сначала проверьте `.env`, а не спеки», то
есть держала ловушку советом вместо починки. Сторож — `src/lib/e2eEnv.test.ts`.

## Design System
- Токены: src/index.css (:root) — --type-*, --space-*, --z-*, --radius-*, --color-*
- Dark mode: html[data-theme="dark"] с полным набором override-токенов
- Шрифты: Oswald (заголовки, `--font-display`) / Inter (текст) / Roboto Mono (числа).
  С 06.09 вместо Barlow Condensed: у того НЕТ кириллицы, и на русских заголовках
  он не применялся вовсе — валидное правило с нулевым эффектом. Сторож
  «каждое семейство покрывает кириллицу» — в `styles/fonts.test.ts`
- Кнопки: в ERP — примитив `erp/components/Button` (variant/size/icon/loading);
  глобальные .btn + variants остаются языком Order Studio
- Иконки ERP: `erp/components/Icon` + набор в icons.js. Эмодзи вместо иконок не использовать;
  иконка участка — `deptIcon(code)`, значение это ИМЯ иконки, не глиф
- Высоты контролов — токены `--control-h-sm/md/lg` (32/40/48; на `pointer: coarse`
  40/44/48, переопределение стоит рядом с объявлением в `index.css`, как
  у `--dept-tab-h`). Своих медиазапросов высоты у модулей примитивов НЕТ:
  два таких, в примитиве и в монолите, уже разъезжались (кнопка 36 против
  поля 40). Общий список классов ≥44px для НЕпримитивов — в erp.module.css
- Кегли — только ступени шкалы (`--type-label/body-sm/body/body-lg/title/h4/h3/h2/h1`
  + `--type-metric`), и все они ПРОСТЫЕ px: сторож мелкого текста разворачивает
  токен регуляркой по `px`, и ступень через `clamp()` он объявит ссылкой в пустоту
- Движение — `--dur-fast/base/slow` + `--ease-out`; тени — `--shadow-card/raise/modal`;
  кольцо фокуса — `--focus-ring`/`--focus-ring-error`. Литералы сторожат
  `styles/motion.test.ts` и `styles/shadows.test.ts`
- Анимации: fadeSlideIn, slideInRight, scaleIn, skeleton shimmer
- **Размер, заданный разметкой инлайном, требует блочного отображения.**
  `<span className={styles.X} style={{ width }}/>` на строчном элементе
  не работает ВООБЩЕ: так не рисовались три полосы прогресса сразу.
  Сторож — `erp/inlineSizing.test.ts`
- Пустое состояние собирают только `EmptyState`/`EmptyResult` (сторож
  `erp/emptyStates.test.ts`). Подпись поля обязана быть связана с контролом —
  `htmlFor` либо обёртка `<label>`; сторожится РЕЗУЛЬТАТ, а не способ
  (`erp/labelBinding.test.ts`), поэтому массовая миграция рукописных полей
  на примитив `Field` не требуется и НЕ делалась
- Обход вёрстки глазами — `npm run shots` (стенд `playwright.bench.config.ts`,
  29 состояний × 3 ширины × 2 темы) + `npm run shots:index -- before after`.
  Это НЕ эталоны: вывод в `.shots/` вне гита, сравнения нет, страница
  намеренно разжата. Сторож — `styles/screenshotBench.test.ts`
