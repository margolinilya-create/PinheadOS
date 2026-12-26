import React, { useEffect, useState, Suspense } from 'react'
import { Outlet, Routes, Route, Navigate, useBlocker, useNavigate, useParams } from 'react-router-dom'
/**
 * Стили раздела. Лежат ЗДЕСЬ, а не в глобальном `styles/index.css`: раздел
 * стоит за флагом `orderStudio` и по умолчанию выключен, а его CSS —
 * 128 кБ сырого — ехал каждому, кто открыл только «Производство».
 * Оболочка ERP не использует из этих файлов ни одного класса.
 * Vite кладёт CSS ленивого чанка вместе с ним.
 */
/* forms-buttons ПЕРВЫМ среди файлов раздела: он и был первым в прежнем
   `styles/index.css`, а его правила перебиваются последующими той же
   специфичностью — порядок внутри чанка держит это как раньше */
import '../styles/forms-buttons.css'
import '../styles/wizard.css'
import '../styles/extras-zones.css'
/* kanban.css — остаток канбана v3 (`.kanban-page`, `.kb-search` у AdminPanel).
   ExpressCalc на нём больше не живёт: express.css снят в вехе 8 (задача 4),
   у экспресса свой CSS-модуль */
import '../styles/kanban.css'
/* ПОСЛЕДНИМ: переопределяет базовые правила той же специфичности */
import '../styles/responsive.css'
import ErrorBoundary from '../components/shared/ErrorBoundary'
import { PRODUCTION_OPEN } from '../config/sections'
import { useStore } from '../store/useStore'
import { storageRemove } from '../lib/storage'
import { lazyScreen } from '../erp/lazyScreen';
import {
  shouldBlockSalesLeave, salesHasUnsaved, salesLeaveDialogText, salesLeaveDialogTitle,
  shouldBlockCatalogLeave, catalogHasUnsaved, CATALOG_LEAVE_TEXT,
} from './leaveGuard'
import { useSalesStore } from './store/useSalesStore'
import { canManageOrderCatalogs, canManageSalesStaff, canSeeLaunchQueue, canUseSales, legacyRedirect } from './layout/orderNav'
import { switchToProduction } from './switchToProduction'
import OrderLayout from './layout/OrderLayout'
import { SectionFallback } from './layout/SectionFallback'
import { NewOrderHost } from './screens/NewOrderHost'
import { Hosts } from '../ui/Hosts'
import { Question } from '../ui/Question'
import { PageHead } from '../ui/kit'

// PriceEditor is now embedded inside SkuEditor as the "Ценообразование" tab.
// /prices redirects to /sku?tab=pricing
const ExpressCalc = React.lazy(() => import('../components/editors/ExpressCalc'));
/**
 * Единая админка ERP смонтирована и здесь — значит и здесь она обязана
 * приехать вместе с доменными действиями стора (`lazyScreen`). Голый `lazy`
 * давал `/admin` в этом разделе экран со стором без половины действий:
 * «loadEmployees is not a function» вместо списка сотрудников.
 */
const AdminScreen = lazyScreen(() => import('../admin/Admin'));
// «Обзор» считает производство по данным ERP: действия стора приезжают вместе с экраном
const Overview = lazyScreen(() => import('../overview/Overview'));
// Доска задач разработки: кому она открыта, решает база
const DevBoardApp = React.lazy(() => import('../devboard/DevBoardApp'));
const SkuEditor = React.lazy(() => import('../components/editors/SkuEditor'));
// Заказы v4: продавцы (`is_sales`), МС (`is_ms`) и руководство продаж — `canUseSales`
const SalesList = React.lazy(() => import('./screens/SalesList'));
// Рабочее место заказа (веха 3): изделия, клиент, ТЗ и цена — ленивый чанк
const OrderWorkplace = React.lazy(() => import('./workplace/OrderWorkplace'));
// «К запуску» (веха 6+7): экран МС — PDF ТЗ, оплата, маршрут, запуск в ERP; стор ERP — только по кнопке
const LaunchScreen = React.lazy(() => import('./launch/LaunchScreen'));
// «Ткани и поставщики»: справочник только для просмотра, всем с продажами
const FabricsRefs = React.lazy(() => import('./refs/FabricsRefs'));
// Сотрудники продаж (вехи 3, 4): признаки is_sales и is_ms ставят admin, director, rop
const SalesStaff = React.lazy(() => import('./admin/SalesStaff'));
// Справочники заказа (веха 4): поставщики, бирки, упаковка, правила цены, подвал ТЗ — admin, director, rop
const OrderSettings = React.lazy(() => import('./admin/OrderSettings'));
/*
 * Agentation отсюда УБРАН и живёт в `components/shared/DevAnnotations`,
 * смонтированный один раз в `GlobalHosts` (`App.jsx`). Здесь он висел под
 * гейтом `isRealAdmin` и без проверки режима сборки, то есть 42 кБ gzip
 * инструмента разработки уезжали в прод (находка аудита 29.07, раздел D5:
 * комментарий «tree-shakes out of prod» коду не соответствовал).
 */

/**
 * Старт раздела: каталоги и уборка черновика визарда v3.
 *
 * ЗДЕСЬ — МОДУЛЬНАЯ ОБЛАСТЬ, А НЕ `main.jsx`: стор Order Studio со всеми
 * слайсами и каталогами ехал бы во входном чанке каждому, кто открыл только
 * «Производство» (там раздел выключен флагом). Код модуля выполняется один
 * раз — при загрузке чанка раздела, до его первого рендера.
 *
 * `pinhead_draft` — автосохранение визарда v3 (веха 3: визард убран, решение
 * владельца 17.10 — старые черновики из браузера удаляются). Удаляется РАЗОВО
 * при старте раздела; ключ остаётся и в `APP_KEYS` (выход), пометкой «наследие».
 */
storageRemove('pinhead_draft');
useStore.getState().loadCatalogs().catch(() => {});

/**
 * Граница внутри оболочки: не загрузился один экран — меню, сообщения и вопрос о несохранённом
 * остаются. «Позже» — на предыдущий экран; `idx` роутера равен нулю, когда его не было.
 */
function Screen({ user, children }) {
  const navigate = useNavigate();
  return (
    <ErrorBoundary section onLater={window.history.state?.idx > 0 ? () => navigate(-1) : undefined}>
      <Suspense fallback={<SectionFallback user={user} />}>{children}</Suspense>
    </ErrorBoundary>
  );
}

/** Без доступа к заказам v4 — уход в «Производство» (один раз, без рендера маршрутов) */
function LeaveToProduction() {
  useEffect(() => { switchToProduction(); }, []);
  return null;
}

/** Экраны заказа: только тем, у кого есть продажи, и когда пришли справочники. Остальным — `NoSections` */
function SalesOnly({ user, ready }) {
  if (!canUseSales(user)) return <Navigate to="/" replace />;
  return ready ? <Outlet /> : <SectionFallback user={user} />;
}

/** Одобренный сотрудник без доступа к заказам: открытых разделов для него пока нет */
function NoSections() {
  return <PageHead title="Разделы закрыты" text="Чтобы работать с&nbsp;заказами, попросите администратора открыть вам доступ." />;
}

/**
 * Экран не для этой роли — в список заказов. До маршрутов доходят только те,
 * у кого `canUseSales` (остальных `OrderStudioApp` отправил в «Производство»),
 * а `/sales` открыт им всем — значит, петли редиректов нет.
 */
function RoleGuard({ allowed, children }) {
  if (!allowed) return <Navigate to="/sales" replace />;
  return children;
}

/** «К запуску» — только МС и руководству производства; прочим — карточка заказа */
function LaunchGuard({ allowed, children }) {
  const { id } = useParams();
  if (!allowed) return <Navigate to={`/sales/${id}`} replace />;
  // Ключ — id заказа: «Следующий к запуску» открывает экран заново, без итога и ошибки прежнего
  return <React.Fragment key={id}>{children}</React.Fragment>;
}

/**
 * Основная оболочка: `/` ведёт в заказы. «Обзор» скрыт из меню и открывается по адресу `/overview`.
 * Какие пункты видны в меню — `layout/orderNav.ts`, `OPEN_NAV`.
 */
/** Прежний адрес карточки модели: ссылки на неё остались в переписке */
function ToModel() {
  return <Navigate to={`/admin?tab=sku&card=${useParams().cardId}`} replace />;
}

export default function OrderStudioApp({ user }) {
  // Пока «Производство» скрыто, профилю без продаж уходить некуда: он видит `NoSections`
  if (PRODUCTION_OPEN && !canUseSales(user)) return <LeaveToProduction />;
  return <OrderStudioShell user={user} />;
}

function OrderStudioShell({ user }) {
  const [catalogsReady, setCatalogsReady] = useState(false);
  // Состояние сохранения читается В МОМЕНТ перехода, а не из прошлого рендера.
  // Блокировщик у роутера один: он же спрашивает об уходе с несохранённым
  // справочником (`/order-settings`; смена `?tab=` — не уход, путь тот же)
  const blocker = useBlocker(({ currentLocation, nextLocation }) => shouldBlockSalesLeave({
    saveState: useSalesStore.getState().saveState,
    sending: useSalesStore.getState().sending,
    from: currentLocation.pathname,
    to: nextLocation.pathname,
  }) || shouldBlockCatalogLeave({ from: currentLocation.pathname, to: nextLocation.pathname }));

  useEffect(() => {
    useStore.getState().loadCatalogs().finally(() => setCatalogsReady(true));
  }, []);

  useEffect(() => {
    const handleBeforeUnload = (e) => {
      const { saveState, sending } = useSalesStore.getState();
      if (salesHasUnsaved(saveState, sending) || catalogHasUnsaved()) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, []);

  const isAdmin = ['admin', 'director'].includes(user.role);
  // Свой ключ у каждого раздела: без него роутер держит прежний экран, пока грузится новый, и клик выглядит пустым
  const screen = (key, element) => <Screen key={key} user={user}>{element}</Screen>;

  return (
    <>
      <OrderLayout user={user}>
      <Routes>
        <Route path="/" element={canUseSales(user) ? <Navigate to="/sales" replace /> : <NoSections />} />
        <Route path="/overview" element={screen('Overview', <Overview />)} />
        <Route path="/dev-board" element={screen('DevBoardApp', <DevBoardApp user={user} />)} />
        {/* Меню видно сразу, экран — когда пришли каталоги */}
        <Route element={<SalesOnly user={user} ready={catalogsReady} />}>
        {/* Убраны канбан v3, аналитика продаж и печать v3 — закладки ведут в список заказов */}
        <Route path="/orders" element={<Navigate to={legacyRedirect('/orders')} replace />} />
        <Route path="/print" element={<Navigate to={legacyRedirect('/print')} replace />} />
        <Route path="/analytics" element={<Navigate to={legacyRedirect('/analytics')} replace />} />
        <Route path="/express" element={screen('ExpressCalc', <ExpressCalc />)} />
        <Route path="/fabrics" element={screen('FabricsRefs', <FabricsRefs />)} />
        <Route path="/prices" element={<Navigate to="/sku?tab=pricing" replace />} />
        <Route path="/sku" element={<RoleGuard allowed={isAdmin}>{screen('SkuEditor', <SkuEditor />)}</RoleGuard>} />
        <Route path="/sku-card/:cardId" element={<ToModel />} />
        <Route path="/admin" element={<RoleGuard allowed={isAdmin}>{screen('AdminScreen', <AdminScreen />)}</RoleGuard>} />
        <Route path="/sales" element={screen('SalesList', <SalesList />)} />
        <Route path="/sales/:id" element={screen('OrderWorkplace', <OrderWorkplace />)} />
        <Route path="/sales/:id/launch" element={<LaunchGuard allowed={canSeeLaunchQueue(user)}>{screen('LaunchScreen', <LaunchScreen />)}</LaunchGuard>} />
        <Route path="/sales-staff" element={<RoleGuard allowed={canManageSalesStaff(user)}>{screen('SalesStaff', <SalesStaff />)}</RoleGuard>} />
        <Route path="/order-settings" element={<RoleGuard allowed={canManageOrderCatalogs(user)}>{screen('OrderSettings', <OrderSettings />)}</RoleGuard>} />
        {/* Старый мастер позиции `/sales/:id/item/:key` — в список */}
        <Route path="/sales/*" element={<Navigate to="/sales" replace />} />
        </Route>
        {/* Скрытые разделы «Производства» и неизвестный адрес — на главную */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </OrderLayout>

      <Hosts>
        <NewOrderHost />
        {/* Чей диалог — решает то, что держит правки: справочник или заказ */}
        {blocker.state === 'blocked' && (catalogHasUnsaved()
          ? <CatalogLeaveDialog blocker={blocker} />
          : <SalesLeaveDialog blocker={blocker} />)}
      </Hosts>
    </>
  );
}

/**
 * Диалог ухода с карточки v4. Подписка на состояние сохранения живёт только
 * пока диалог открыт — оболочка из-за неё не перерисовывается.
 */
function SalesLeaveDialog({ blocker }) {
  const saveState = useSalesStore((s) => s.saveState);
  const sending = useSalesStore((s) => s.sending);
  return (
    <Question
      title={salesLeaveDialogTitle(sending)}
      message={salesLeaveDialogText(saveState, sending)}
      onClose={() => blocker.reset()}
      answers={[
        { label: 'Всё равно уйти', onClick: () => blocker.proceed() },
        { label: 'Остаться', onClick: () => blocker.reset(), kind: 'primary', autoFocus: true },
      ]}
    />
  );
}

/** Диалог ухода со «Справочников заказа» с несохранённым справочником */
function CatalogLeaveDialog({ blocker }) {
  return (
    <Question
      title="Правки справочника не сохранены"
      message={CATALOG_LEAVE_TEXT}
      onClose={() => blocker.reset()}
      answers={[
        { label: 'Уйти без сохранения', onClick: () => blocker.proceed() },
        { label: 'Остаться', onClick: () => blocker.reset(), kind: 'primary', autoFocus: true },
      ]}
    />
  );
}
