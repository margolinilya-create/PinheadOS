# CLAUDE.md — pinhead-react

Здесь только то, что нужно при любой правке приложения. Общие правила, роли, база и порядок работы — `../CLAUDE.md`
и `../AGENTS.md`, они главнее. Файлы и маршруты — `../docs/STRUCTURE.md`, вид — `../docs/DESIGN.md`.

## Оболочки

- С 23.12.2026 «Производство» скрыто: `src/config/sections.ts`, `PRODUCTION_OPEN = false`. Все разделы — одна страница
  и одно меню (`OPEN_NAV` в `orderstudio/layout/orderNav.ts`), переход без перезагрузки.
- `?studio=0` открывает прежнее «Производство» только admin и director. `/` и адреса ERP ведут в `/sales`.
- Оболочку выбирает `chooseShell` (`config/shellChoice.ts`) в `ShellGate` (`App.jsx`) один раз за загрузку.
- `src/erp` заморожен: правка — с согласия владельца, затем `npm run erp:freeze`.

## Данные

- Цены: `getPrices()` → стор → localStorage → `DEFAULT_PRICES`. Формула — `utils/pricingCore.ts`, `costRules.ts`, `printRules.ts`.
- Каталоги: база (`app_config`, `catalog_config`) → localStorage → сиды. В сторе — `catalogSlice`.
- Пишет справочники только `orderstudio/api/catalogAdmin.ts`. При `catalogSource: 'fallback'` редактор не сохраняет.
- `hex` из справочника — в стиль только через `utils/sanitizeHex`.
- Ограничения модели (техники, цвета, размеры, ткани, обработки) — `useEffectiveRules()`. Зоны — из `zonesCatalog`, не хардкод.
- `useStore` держит буфер ОДНОЙ позиции, сам заказ — `useSalesStore`.

## Вид

- Новые экраны — детали и токены `src/ui/`, иконки Lucide через `ui/Icon`. Из `src/erp` ни деталей, ни вёрстки не брать.
- Прежние примитивы, шрифты и кнопки «Производства» — `docs/rules/react/storozha-testy-dizain-do-25-12.md`.
- Ширина и высота инлайном требуют блочного элемента: на строчном `span` они не работают.
- Подпись поля связана с контролом: `htmlFor` или обёртка `<label>`.
- Тёмная тема — `html[data-theme="dark"]`, переключатель — в меню профиля.

## Не трогать без тестов

Правите строку слева — прогоните тесты справа. Полный список с пояснениями — в том же файле `storozha-testy-dizain-do-25-12.md`.

| Что | Чем проверено |
|---|---|
| Цена: `utils/pricing*.ts`, `costRules.ts`, `printRules.ts` | `pricing.test.js`, `pricingCore.test.ts`, `costRules.test.ts`, `printRules.test.ts` |
| Цена заказа: `orderstudio/pricing/` | `priceOrder.test.ts`, `wizardParity.test.ts`, `pricingParity.test.ts` |
| Сохранение: `useSalesStore`, `api/salesOrders.ts`, `workplace/itemBuffer.ts` | тесты рядом; `leaveGuard`, `workplaceSource` |
| Статус и права: `api/salesTransitions.ts`, миграции заказов | `orderV4Rights`, `orderV4Launch`, `orderV4M8`, `mockContract` |
| Связь с «Производством»: `bridge/` | `erpImports`, `tzToErpDraft`, `launch`, `launchFiles`, `erpKeys` |
| Справочники | `catalogWrites`, `useCatalogEditor`, `seedsMatch`, `catalogKeys` |
| Холст и флэты: `design/`, `admin/flats/` | `designGuards`, `sanitizeSvg`, `layoutMark`, `useDesignStore`, `flatVersion`, `saveFlat` |
| ТЗ и КП: `tz/`, `design/export/` | `tzModelGuards`, `pdfGuards`, `sceneGolden` |
| Файлы заказа | `artworkWrites`, `flatsWrites`, `erpFilesWrites` — у каждого бакета один писатель |
| Очередь и этапы: `erp/utils/` | `progress`, `stageMove`, `permissions`, `queueEntries`, `tz` |
| Вес сборки, старые модули | `bundleBudget*`, `deadCode`, `deadCss` |

Сторож, читающий файлы, начинается с `// @vitest-environment node`. Обход исходников один — `src/testutil/sourceFiles.ts`.

## Команды

```bash
npm run typecheck      # 0 ошибок
npm run lint           # 0 ошибок
npm run test           # Vitest; одна папка: npx vitest run src/orderstudio
npm run e2e            # Playwright; ключи Supabase не нужны, их подставляет playwright.config.ts
npm run build          # затем npm run bundle:budget
npm run shots          # снимки экранов для осмотра глазами, не эталоны
```

`.env` нужен только для `npm run dev`. Тесты подменяют `lib/supabase` целиком.
Если e2e пишет «element(s) not found» на каждом локаторе — приложение упало до React: сначала смотреть консоль страницы.

## Где искать «как это устроено»

- Карта подсистем — `docs/rules/react/INDEX.md`; по слову — `grep -rn "слово" docs/rules/react/`.
- Модули по вехам — `docs/rules/react/sostav-prilozheniya-do-25-12.md`.
- Правила проекта — `docs/rules/INDEX.md`.
