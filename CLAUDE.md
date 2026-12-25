# CLAUDE.md — Pinhead OS

Здесь только то, что нужно в каждой сессии. Подробности — по ссылкам: файлы и маршруты — `docs/STRUCTURE.md`,
база и права — `docs/DATABASE.md`, правила по темам — `docs/rules/INDEX.md`. Трогаете область — сначала прочитайте её файл.

## Сервер и ветки (25.12.2026)

Рабочая система — **https://os.pnhd.ru** на своём сервере: сайт, база, файлы, вход, функции.
Порядок веток, проверок и выкладки — `AGENTS.md`, эксплуатация — `docs/OPERATIONS.md`. Коротко:
- Слияние в `main` рабочий сайт **не** обновляет. Выкладка — отдельным скриптом и только после «да» пользователя.
- Новые миграции и функции ставят на сервер до выкладки сайта, с отдельного разрешения.
- Задача — ветка от `main` и PR в `main`. PR сливает пользователь.
- Изменения рабочей базы, файлов и прав — только с отдельного разрешения.
- Репозиторий публичный: оценки, деньги, отчёты безопасности, доступы к серверу — только в `private/`.
- Для просмотра — встроенный браузер, вкладку проекта переиспользовать.
- Vercel и облачная Supabase — прошлое. Рабочая система от них не зависит, удаляет их Илья (решение 24.12.2026).
  До удаления проекта на Vercel не убирать `vercel.json`: на нём держится переадресация старого адреса.

## Проект

Внутренняя ERP/CRM Pinhead (печать на одежде). Пользователи: менеджеры, дизайнеры, производство, директор.

1. **Оформление заказа** (в коде — Order Studio, Order v4) — заказ, нанесения, цена, КП и ТЗ в PDF. Открыто людям.
2. **Производство (ERP)** — заказ попадает сюда после ТЗ и идёт по цехам до сдачи. С 23.12.2026 скрыто
   (`src/config/sections.ts`, `PRODUCTION_OPEN = false`) до переделки под новый дизайн; руководство видит его по `?studio=0`.
3. **Задачи разработки** (`/dev-board`) и **Сотрудники и доступ** (`/admin`) — в одной оболочке с заказами.

Все разделы — одна страница, одно меню, шапка `PageHead` одного размера. Новый раздел — `docs/DESIGN.md`, «Новый раздел».

## Где что лежит

| Что | Где |
|---|---|
| Фронт | `pinhead-react/` — React 19, Vite 7, Zustand 5, react-router-dom 7; TypeScript в логике, JSX в компонентах |
| Оформление заказа | `pinhead-react/src/orderstudio/`, панели изделия — `src/components/steps/garment/` |
| Производство | `pinhead-react/src/erp/` |
| Сотрудники, доска задач | `pinhead-react/src/admin/`, `src/devboard/` |
| Общие детали и токены | `pinhead-react/src/ui/`, правила — `docs/DESIGN.md` |
| Цена | `src/utils/pricingCore.ts`, `costRules.ts`, `printRules.ts` — формула одна на все экраны |
| База, права, функции | `supabase/` (миграции, `functions/`, `probes/`, `rollout/`); на сервере — своя установка Supabase |
| Скрипты сервера | `private/pereezd/` (не в git) |

Полный список файлов, выбор оболочки и все маршруты с доступами — `docs/STRUCTURE.md`.
CSS — обычный и CSS Modules на токенах. Холст — `konva`, PDF — `jspdf` + `svg2pdf.js`, чтение PDF — `pdfjs-dist`,
схемы — `zod/mini`; всё это только в ленивых чанках. Библиотеки графиков нет. Тесты — Vitest и Playwright.

## Роли

Учётная запись (`profiles.role`): admin, director, manager, rop, designer, production

Супер-администратор — признак `profiles.is_super` поверх роли admin (миграция `20261223120000`), а не отдельная роль.
Только он назначает, снимает и приглашает администраторов; его запись из приложения не меняет никто. Сервер —
`is_super_admin()`, стражи `profiles_super_guard` и `invites_admin_guard`, проверка `adminTargetDenied` в функции
`admin-users`; экран — `erp/utils/profileAccess.ts`. Признак ставится только служебным доступом, проба — `probes/super_admin.sql`.

Должность в ERP (`erp_employees.role`) — ДРУГОЙ перечень и другой вопрос
(«что человек делает на фабрике»): worker, foreman, dispatcher, purchaser,
storekeeper, hr, manager, director, production_head, technologist, dtf,
silkscreen, embroidery, designer, pending. Совпадение имени `designer`
в обоих списках не делает их одной величиной: профильный `designer`
резолвится в цехового `worker` (`PROFILE_ROLE_FALLBACK`), поэтому роль ERP
и заведена отдельно (правка 14.09).

## База

Все таблицы, RPC, стражи и бакеты — `docs/DATABASE.md`. Прочитать перед любой миграцией или правкой прав. Главное:
- `orders` со `schema_version = 4` — живые заказы; 3 — старые, только чтение.
- Статус, оплата и связь с ERP у v4 — только RPC `order_v4_transition` / `_launch_check` / `_set_payment`.
  Прямую запись отклоняют стражи `order_v4_guard`, `_delete_guard`, `_child_guard`.
- Переходы v4: `draft` → `ready_to_launch` → `production` → `done`; возврат `ready_to_launch` → `draft` с причиной; `draft` → `archived`.
- Справочники — `app_config` и `catalog_config`, пишут только RPC `catalog_put` и `prices_patch`.
- Файлы заказа — закрытый бакет `order-artworks`, флэты — `garment-flats`, производство — `erp-attachments` (открыт по ссылке).
- Продажи включает отметка `profiles.is_sales` / `is_ms`, права ERP — должность в `erp_employees`.

## Правило конца сессии и каждого исправления (обязательное)

**Исправил — сразу закрой запись.** Баг или хвост починен, функция поставлена на сервер, сайт выложен — в той же
задаче найти, где это записано (`grep` по `SESSION-STATE.md`, `docs/OPERATIONS.md`, `private/CHECKLIST.md`), и обновить.
Состояние сервера сверять с сервером, а не с прошлой записью.

В конце каждой сессии обновить:
1. `SESSION-STATE.md` — состояние, решения, что дальше. В файле живут ДВЕ последние сессии: старший раздел переезжает
   в `docs/sessions/` и вписывается в `docs/sessions/INDEX.md` (сторож `src/sessionsIndex.test.ts`).
2. `docs/changelog/<YYYY-MM>.md` — что сделано, выше прежних; новый месяц — строка в `docs/changelog/INDEX.md`.
3. `docs/DESIGN.md` — если менялся вид; `docs/STRUCTURE.md` и `docs/DATABASE.md` — если менялось устройство.
4. `CLAUDE.md` — только правило, нужное в каждой сессии. Подробности — в `docs/`: у файла есть потолок (`src/rulesIndex.test.ts`).

Удалить временные QA-политики из базы (`tmp_*`), остановить свои dev-серверы.

## Правила кода

Полный свод с пояснениями — `docs/rules/pravila-koda-svod-do-25-12.md`. Здесь — то, что ломают чаще всего.

**Общее**
- Общение и интерфейс — на русском. Коммиты — conventional commits.
- Компоненты — `.jsx`, логика и типы — `.ts`. Тест — рядом с файлом. Тест, читающий файлы, — `// @vitest-environment node` первой строкой.
- `useShallow` для объектных селекторов; `useErpStore()` без селектора запрещён, живой канал realtime ровно один.
- Ошибка Supabase — `toast.error`, из async — `return null`. Optimistic update — только с откатом, удаление — после ответа сервера.
- Ключи — только из `.env`. Выход — `storageClearAll()` и `registerAppReset`. Людей не удаляют, а отключают.
- Дата для показа — `utils/date.parseDateLocal`, «сегодня» — `factoryToday()` (Москва).
- Тяжёлое — ленивым `import()`. После сборки — `npm run bundle:budget`; упёрлись — поднять предел с запасом.

**Оформление заказа**
- Правка заказа — только `useSalesStore.edit` и только в `draft`. Открытие заказа ничего не пишет.
- Панели изделия работают через буфер ОДНОЙ позиции `workplace/itemBuffer.ts`.
- Ответ RPC кладёт только `applyServer`: он несёт `updated_at`, без него будет ложный «изменён в другой вкладке».
- `SALES_CLIENT_REV` (`api/salesOrders.ts`) и порог в `order_v4_save_full` меняются парой: фронт, потом миграция; откат — наоборот.
- Новая колонка `orders` — классифицировать в страже (`orderV4Rights.test.ts`).
- Холст пишет только через `useDesignStore.commit`. SVG — через санитайзер, `innerHTML` в `design/**` запрещён.
- Геометрия флэта неизменяема: правка — новая версия. Зоны и значения справочников отключают, а не удаляют.
- jsPDF — только в `design/export/pdfCore.ts`; тексты в PDF — текстовым API, ссылки — после `isSafeHttpUrl`.
- Из ERP брать только типы, чистые хелперы и стор через `bridge/erpGateway.ts` (`erpImports.test.ts`).
- Кнопка, закрытая по условию, — `aria-disabled` с причиной; `disabled` — только на время запроса.

**Производство**
- `src/erp` и миграции ERP **заморожены** (`orderstudio/erpFrozen.test.ts`). Правка — с согласия владельца, затем `npm run erp:freeze`.
- Доступ — `useErpAccess`, кнопки этапа — `useStagePermissions`. Прогресс — в штуках.
- Бизнес-задачи пишут только RPC `erp_biz_task_*`. План ставит `production_head`, факт — цех.

**База и права**
- RLS — политика на команду, `auth.uid()` — в `(select …)`. `revoke` — `from public, anon`, затем `grant … to authenticated`.
- Права по колонкам держит триггер-страж. Он перечисляет исключения и разрешает ровно то, что интерфейс: правятся одним коммитом.
- `is_admin()`, `erp_is_manager()`, `erp_is_member()` открыты REST намеренно, не «чинить».
- Миграция: сухой прогон (`begin; …; rollback`), отдельное разрешение, свой сервер. Применённую правят новой. MCP Supabase ведёт в старую базу.
- Ключ в Storage — строго ASCII. Файл грузится при выборе, а не при отправке формы.

**Вид и тексты**
- Токены и детали — только `src/ui/`, вторых копий не заводить. Без `!important`; `var(--x, запас)` запрещён.
- Строка не кончается предлогом: свои абзацы — с `&nbsp;`, тексты из данных — через `typograph()`.
- Имя кнопки и поля тесты ищут дословно — в нём обычный пробел.
- Тач-цель — не меньше 44 px, у таблицы есть компактный вид. Выбранная вкладка в прокручиваемом ряду — `hooks/useVisiblePart`.

## Планы

После каждого плана, до одобрения, — проверка скиллами: архитектура, тесты, безопасность (отдельный агент-атакующий для прав,
RLS, Storage, RPC), выкатка, техдолг; для экранов — `design-critique`, `accessibility-review`, `ux-copy`. Находки вносятся в план.

## Где искать правило

| Тема | Где |
|---|---|
| Правила по темам и датам | `docs/rules/INDEX.md`; по слову — `grep -rn "слово" docs/rules/` |
| Устройство React-приложения | `pinhead-react/CLAUDE.md`, `docs/rules/react/INDEX.md` |
| Дизайн-система | `docs/DESIGN.md` |
| Сервер, инциденты, откат | `docs/OPERATIONS.md` |
| Состояние и история | `SESSION-STATE.md`, `docs/sessions/INDEX.md`, `docs/changelog/INDEX.md`, `PROJECT.md` |
| Разборы ERP, аудиты, планы | `docs/erp/`, `docs/2026-*.md`, `docs/superpowers/plans/` — снимки на свою дату |
| Выкатки базы | `supabase/rollout/*/README.md` |

Правило, записанное позже, отменяет раннее. Сверять с кодом и базой: устаревшее правило хуже отсутствующего.

## Инструменты Claude

Плагин `ecc@ecc` закреплён тегом `v2.2.3` в `.claude/settings.json`. Расходится с этим файлом — прав проект: порога
покрытия 80 % нет, язык — русский. Установка в облаке, сверка тега и выключение — `docs/skills-pinhead.md`.

## Команды

```bash
cd pinhead-react
npm run dev            # Dev-сервер
npm run typecheck      # Типы
npm run lint           # ESLint
npm run test           # Vitest
npm run e2e            # Playwright
npm run build          # Сборка, затем npm run bundle:budget
```
