import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useShallow } from 'zustand/react/shallow';
import ErrorBoundary from '../../components/shared/ErrorBoundary';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { useAuthStore } from '../../store/useAuthStore';
import { useStore } from '../../store/useStore';
import { Dialog, Drawer } from '../../ui/Drawer';
import { Empty, PageSkeleton } from '../../ui/kit';
import kit from '../../ui/kit.module.css';
import ui from '../../ui/theme.module.css';
import { factoryDate } from '../../utils/date';
import { isEditable } from '../model/editable';
import { sectionId } from '../model/itemHref';
import { rulesFromPrices, useOrderPrice } from '../screens/useOrderPrice';
import { isTerminalSaveState, useSalesStore } from '../store/useSalesStore';
import { APP_ORIGIN } from '../tz/appOrigin';
import { useTzCatalogs } from '../tz/tzCatalogs';
import { blockingRows } from '../tz/model/checklistRows';
import ReturnBanner from '../tz/ui/ReturnBanner';
import { loadTzEngineOrNull } from '../tz/ui/tzExport';
import { useSendChecklist } from '../tz/useSendChecklist';
import ItemList from './ItemList';
import ItemPreview from './ItemPreview';
import ItemTab from './ItemTab';
import OrderHead from './OrderHead';
import OrderTotal from './OrderTotal';
import { ADD_ITEM_ID, useItemOps } from './useItemOps';
import styles from './Order.module.css';

/** Холст нанесений — ленивый чанк (konva): в оболочку раздела он не попадает (`bundle-budget`) */
const DesignTab = lazy(() => import('../design/ui/DesignTab'));
/** Панели и окна открывают по нажатию — первому показу их код не нужен */
const ClientPanel = lazy(() => import('./ClientPanel'));
const TzDialog = lazy(() => import('../tz/ui/TzDialog'));

/**
 * Заказ одним экраном `/sales/:id`: шапка с клиентом и сроками, лента изделий,
 * превью и разделы выбранного изделия, справа — «Итог» с отправкой.
 *
 * Изделие и открытая панель живут в адресе: `item=<key>`, `tab=design` —
 * «Нанесения», `tab=client` — «Заказ и клиент», `tab=summary` — к «Итогу».
 * На эти адреса ведут чек-лист отправки и старые ссылки. `sec=<раздел>` —
 * разовая просьба показать раздел изделия (`itemHref`): выполнили — её в адресе нет.
 *
 * Открытие заказа ничего не пишет; уход с экрана сохраняет несохранённое сразу.
 */
export default function OrderWorkplace() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const compact = useMediaQuery('(max-width: 760px)');
  const { order, loading, saveState, sending, open, flush, edit } = useSalesStore(useShallow((s) => ({
    order: s.current,
    loading: s.currentLoading,
    saveState: s.saveState,
    sending: s.sending,
    open: s.open,
    flush: s.flush,
    edit: s.edit,
  })));
  const user = useAuthStore((s) => s.user);
  const prices = useStore((s) => s.prices);
  const price = useOrderPrice(order);
  const { catalogs, failed: catalogsFailed } = useTzCatalogs();
  const checklist = useSendChecklist(order, catalogs, {
    marginPct: price?.margin_pct ?? null,
    minMarginPct: rulesFromPrices(prices ?? {}).minMarginPct ?? null,
  });
  const tab = params.get('tab');
  /** Куда поставить фокус в «Итоге»: старый адрес — на заголовок, кнопка шапки — на первый незаполненный пункт */
  const [focusSend, setFocusSend] = useState(tab === 'summary' ? 'head' : null);
  const onSendFocused = useCallback(() => setFocusSend(null), []);
  /** С чего открыть «Нанесения»: конкретное нанесение или вид изделия */
  const [designAt, setDesignAt] = useState({});
  const [tzOpen, setTzOpen] = useState(false);

  useEffect(() => {
    if (id) open(id);
  }, [id, open]);
  useEffect(() => () => { flush(); }, [flush]);

  /** Сменить панель и/или изделие в адресе; прочие параметры остаются */
  const go = useCallback((next) => {
    setParams((prev) => {
      const p = new URLSearchParams(prev);
      for (const [k, v] of Object.entries(next)) {
        if (v == null) p.delete(k);
        else p.set(k, v);
      }
      return p;
    }, { replace: true });
  }, [setParams]);

  const section = params.get('sec');
  const ready = !loading && !!order;
  // Раздел уже раскрыт (`ItemTab`): показать его и забыть просьбу. Раздела нет — к началу изделия
  useEffect(() => {
    if (!section || !ready) return undefined;
    const frame = requestAnimationFrame(() => {
      const el = document.getElementById(sectionId(section)) ?? document.getElementById(sectionId('item'));
      el?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      el?.querySelector('h2, summary, button')?.focus({ preventScroll: true });
      go({ tab: null, sec: null });
    });
    return () => cancelAnimationFrame(frame);
  }, [section, ready, go]);

  const items = order?.items ?? [];
  const ops = useItemOps(items, (key) => go({ tab: null, item: key }));

  if (loading) return <PageSkeleton />;
  if (!order) return id ? <p className={`${kit.card} ${kit.empty}`}>Заказ не&nbsp;найден</p> : null;

  const readOnly = !isEditable(order) || isTerminalSaveState(saveState);
  const selected = items.find((it) => it.key === params.get('item')) ?? items[0] ?? null;
  const itemPrice = selected ? price?.items.find((p) => p.key === selected.key) ?? null : null;
  const today = factoryDate(new Date());
  const set = (patch) => edit((o) => ({ ...o, ...patch }));
  const closePanel = () => go({ tab: null });
  const closeTz = () => setTzOpen(false);
  const openDesign = (at = {}) => { setDesignAt(at); go({ tab: 'design' }); };

  const goSend = () => {
    const p = new URLSearchParams(params);
    p.set('tab', 'summary');
    navigate({ search: `?${p}`, hash: '#send' }, { replace: true });
    setFocusSend('first');
  };

  return (
    <div className={styles.page}>
      <OrderHead
        order={order}
        user={user}
        price={price}
        catalogs={catalogs}
        today={today}
        saveState={saveState}
        readOnly={readOnly || sending}
        blocking={checklist ? blockingRows(order, checklist).length : 0}
        onGoSend={goSend}
        onOpenClient={() => go({ tab: 'client' })}
      />
      <ReturnBanner order={order} />

      <div className={kit.split}>
        {/* Идёт отправка — правка закрыта и в интерфейсе */}
        <fieldset className={styles.main} disabled={sending} aria-busy={sending || undefined}>
          {selected ? (
            <>
              <ItemList
                items={items}
                selectedKey={selected.key}
                onSelect={(key) => go({ tab: null, item: key })}
                onAdd={ops.add}
                onRemove={(key) => ops.remove(key, selected.key)}
                readOnly={readOnly}
              />
              <ItemPreview
                key={`preview-${selected.key}`}
                order={order}
                item={selected}
                catalogs={catalogs}
                catalogsFailed={catalogsFailed}
                readOnly={readOnly}
                compact={compact}
                onOpenDesign={openDesign}
                onOpenTz={() => setTzOpen(true)}
                onCopyColor={(color) => ops.copyColor(selected.key, color)}
                onSplit={() => ops.split(selected.key)}
                onRemove={() => ops.remove(selected.key, selected.key)}
              />
              <ItemTab
                key={selected.key}
                item={selected}
                price={itemPrice}
                readOnly={readOnly}
                compact={compact}
                onChange={(patch) => ops.setItem(selected.key, patch)}
                onSplit={ops.split}
                onOpenDesign={(print) => openDesign({ print })}
                section={section}
              />
            </>
          ) : (
            <section id={sectionId('item')} className={`${kit.card} ${kit.block}`}>
              <Empty
                title="В заказе пока нет изделий"
                text={readOnly ? undefined : 'Добавьте первое изделие: модель, ткань, цвет и\u00a0размеры.'}
              >
                {!readOnly && (
                  <button type="button" id={ADD_ITEM_ID} className={`${ui.btn} ${ui.primary}`} onClick={ops.add}>Добавить изделие</button>
                )}
              </Empty>
            </section>
          )}
        </fieldset>
        <OrderTotal
          order={order}
          item={selected}
          price={price}
          readOnly={readOnly || sending}
          onDiscount={(discount) => set({ discount })}
          onItemChange={ops.setItem}
          user={user}
          catalogs={catalogs}
          catalogsFailed={catalogsFailed}
          checklist={checklist}
          today={today}
          focusOn={focusSend}
          onFocused={onSendFocused}
        />
      </div>

      {tab === 'client' && (
        <ErrorBoundary
          onLater={closePanel}
          wrap={(notice) => <Drawer title="Заказ и клиент" auto narrow onClose={closePanel}>{notice}</Drawer>}
          fallback={(
            <Drawer title="Заказ и клиент" auto narrow onClose={closePanel}>
              <p className={`${kit.note} ${kit.noteErr}`} role="alert">Панель не&nbsp;открылась. Обновите страницу</p>
            </Drawer>
          )}
        >
          <Suspense fallback={null}>
            <ClientPanel order={order} readOnly={readOnly} disabled={sending} onChange={set} onClose={closePanel} />
          </Suspense>
        </ErrorBoundary>
      )}
      {tab === 'design' && selected && (
        <Drawer title="Нанесения" bodyClass={styles.designBody} onClose={closePanel}>
          {(close) => <ErrorBoundary onLater={close} wrap={(notice) => notice} fallback={<p className={kit.empty}>Холст не&nbsp;открылся. Обновите страницу; нанесения можно править в&nbsp;разделе изделия</p>}>
            <Suspense fallback={<p className={kit.empty} role="status">Загружаю холст…</p>}>
              <DesignTab
                key={selected.key}
                order={order}
                item={selected}
                price={itemPrice}
                readOnly={readOnly || sending}
                compact={compact}
                selectPrint={designAt.print}
                startView={designAt.view}
                onOpenItem={() => go({ tab: null, sec: 'prints' })}
                onClose={close}
              />
            </Suspense>
          </ErrorBoundary>}
        </Drawer>
      )}
      {tzOpen && selected && (
        <ErrorBoundary
          onLater={closeTz}
          wrap={(notice) => <Dialog title="ТЗ заказа" onClose={closeTz}>{notice}</Dialog>}
          fallback={(
            <Dialog title="ТЗ заказа" onClose={closeTz}>
              <p className={`${kit.note} ${kit.noteErr}`} role="alert">ТЗ&nbsp;не&nbsp;открылось. Обновите страницу</p>
            </Dialog>
          )}
        >
          <Suspense fallback={null}>
            <TzDialog order={order} itemKey={selected.key} catalogs={catalogs} catalogsFailed={catalogsFailed} today={today} appOrigin={APP_ORIGIN} loadEngine={loadTzEngineOrNull} onClose={closeTz} />
          </Suspense>
        </ErrorBoundary>
      )}
    </div>
  );
}
