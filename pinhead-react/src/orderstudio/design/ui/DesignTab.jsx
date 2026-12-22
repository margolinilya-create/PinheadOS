import { lazy, Suspense, useEffect, useMemo, useRef } from 'react';
import { EditorCanvas } from './canvas/EditorCanvas';
import { DesignIcon } from './DesignIcon';
import ExportPdfButton from './panel/ExportPdfButton';
import FlatNotices from './FlatNotices';
import FlatPicker from './panel/FlatPicker';
import UnplacedList from './panel/UnplacedList';
import ViewTabs from './panel/ViewTabs';
import { hasPlacedLayout } from '../model/layoutMark';
import { placementOf } from '../model/layout';
import { flatsForModel } from '../catalog/pickFlat';
import { useDesignTab } from './useDesignTab';
import { useDesignStore } from '../store/useDesignStore';
import kit from '../../../ui/kit.module.css';
import ui from '../../../ui/theme.module.css';
import styles from './DesignTab.module.css';

/*
 * Превью нужно только на телефоне (≤ 760 px) — своим чанком, не в чанке
 * холста (потолок 100 кБ gzip, README модуля). Кнопка PDF — статически:
 * её листы (`maketPages`) читает и движок PDF, и в чанке кнопки они
 * засчитывались бы ещё и PDF макета.
 */
const DesignPreview = lazy(() => import('./DesignPreview'));
/*
 * Панель справа — своим чанком (раунд 1 ревью 6б): с ней чанк холста не влезал
 * в потолок 100 кБ gzip. Грузится одновременно с первой отрисовкой холста;
 * пока не пришла — пустая колонка той же ширины (`aria-busy`), без сдвига вёрстки.
 * Кэши картинок (`assets/imageLayer`) и листы PDF (`maketTools`) — тоже по требованию.
 */
const DesignSide = lazy(() => import('./panel/DesignSide'));
const SIDE_FALLBACK = <aside className={styles.side} aria-label="Панель дизайна" aria-busy="true" />;
/*
 * Части сцены «Дизайн» 2.0 (веха 5в, Э2, флаг `designStudio`) — один ленивый
 * модуль: все они — от одного `import()`, чанк и запрос — один. Из `stage/`
 * сюда не импортируется ничего статически (потолок холста).
 */
const loadStage = () => import('./stage/StageParts');
const part = (name) => lazy(() => loadStage().then((m) => ({ default: m[name] })));
const Presets = part('Presets');
const ViewControls = part('ViewControls');
const CanvasChecks = part('CanvasChecks');
const ItemFiles = part('ItemFiles');
/* Лист «Выкройка» (веха 5в, Э2б) — свой ленивый чанк: только с лекалами и по кнопке */
const PatternSheet = lazy(() => import('./stage/PatternSheet'));
const later = (node) => <Suspense fallback={null}>{node}</Suspense>;

/**
 * Вкладка «Дизайн» рабочего места `/sales/:id?tab=design&item=<key>` (веха 5а,
 * задача 6б). Ленивый корень чанка холста: `OrderWorkplace` грузит её через
 * `React.lazy`, konva и панель в оболочку Order не попадают (маркер
 * `data-design-canvas` сторожит `bundle-budget`).
 *
 * Источник правды — заказ: холст и панель выводят размещения из нанесений
 * позиции и пишут через стор дизайна (`commit` → `useSalesStore.edit`).
 * Открытие вкладки ничего не пишет — ни нанесений, ни `flat_id`.
 *
 * - живёт телом панели «Нанесения»: сверху виды (перед, спина, рукава — 5б),
 *   силуэт, отмена и возврат, «Скачать PDF макета»;
 * - плашки силуэта (`FlatNotices`): модель сменилась, силуэт обновлён до новой
 *   версии, появился точный силуэт; холст — по флэту версии позиции (`useItemFlat`);
 * - холст (`EditorCanvas`), колонка шагов и подвал с ценой (`DesignSide`, своим чанком);
 * - ≤ 760 px (`compact`) — только просмотр: статичное превью `<img>`;
 * - только чтение (не черновик) — холст без правки, PDF доступен;
 * - `selectPrint` выделяет нанесение при открытии, `startView` открывает вид;
 *   выбранное нанесение важнее вида. Ничего из этого не пишется в заказ.
 */
export default function DesignTab({ order, item, price, readOnly, compact = false, onOpenItem, onClose, selectPrint = null, startView }) {
  const d = useDesignTab({ order, item, readOnly: readOnly || compact });
  const { flats, flat } = d;
  const ro = readOnly || compact;
  // «Справочник пуст» — по всем активным; в выборе — только силуэты этой модели (B1, веха 5в)
  const choices = useMemo(() => flats.catalog.flats.filter((f) => f.active), [flats.catalog]);
  const forModel = useMemo(() => flatsForModel(flats.catalog, item, d.sku), [flats.catalog, item, d.sku]);
  const { select, undo, redo } = useDesignStore.getState();

  // Один раз за монтаж и только когда флэт пришёл; идёт после `bind` в `useDesignTab`
  const opened = useRef(false);
  useEffect(() => {
    if (opened.current || !flat) return;
    opened.current = true;
    const print = selectPrint ? item.prints.find((p) => p.key === selectPrint) : null;
    const placed = print ? placementOf(print, flat) : null;
    const kind = placed?.view ?? startView;
    const s = useDesignStore.getState();
    if (kind && d.views.includes(kind)) s.setView(kind);
    if (placed) s.select(selectPrint);
  }, [flat, d.views, item.prints, selectPrint, startView]);

  let notice = null;
  if (flats.status === 'loading' && !flat) {
    notice = <p className={styles.notice} role="status">Загружаю силуэты изделий…</p>;
  } else if (flats.status === 'error') {
    notice = (
      <p className={`${styles.notice} ${styles.warn}`} role="alert">
        Силуэты изделий не&nbsp;загрузились.
        <button type="button" className={`${ui.btn} ${ui.sm}`} onClick={flats.reload}>Повторить</button>
      </p>
    );
  } else if (!flat && !item.sku_code) {
    notice = (
      <p className={styles.notice}>
        Сначала выберите модель изделия{'\u00a0'}— силуэт подберётся по{'\u00a0'}ней.
        <button type="button" className={`${ui.btn} ${ui.sm}`} onClick={onClose}>К{'\u00a0'}изделию</button>
      </p>
    );
  } else if (!flat && choices.length === 0) {
    notice = (
      <p className={styles.notice}>
        Типовых силуэтов пока нет. Загрузите 35 моделей одной кнопкой&nbsp;— «Справочники заказа», вкладка «Флэты и&nbsp;зоны».
        Пока нанесения задаются строками в{'\u00a0'}разделе «Нанесения».
      </p>
    );
  } else if (!flat) {
    notice = (
      <p className={styles.notice}>
        Для&nbsp;этой модели нет силуэта&nbsp;— задайте нанесения строками.
        <button type="button" className={`${ui.btn} ${ui.sm}`} onClick={onOpenItem}>Открыть нанесения</button>
      </p>
    );
  }

  return (
    <section className={styles.tab} data-design-canvas="" aria-label="Дизайн изделия">
      <div className={styles.head}>
        {flat && !compact && <ViewTabs flat={flat} views={d.views} prints={item.prints} view={d.view} onView={(v) => useDesignStore.getState().setView(v)} />}
        <FlatPicker flats={forModel} current={flat} readOnly={ro} onPick={d.switchFlat} />
        <span className={styles.headGrow} />
        {flat && !ro && (
          <div className={styles.history} role="group" aria-label="История правок">
            <button type="button" className={kit.iconBtn} onClick={undo} disabled={!d.undoLabel}
              aria-label={d.undoLabel ? `Отменить: ${d.undoLabel}` : 'Отменить — нечего'}>
              <DesignIcon name="undo" />
            </button>
            <button type="button" className={kit.iconBtn} onClick={redo} disabled={!d.redoLabel}
              aria-label={d.redoLabel ? `Вернуть: ${d.redoLabel}` : 'Вернуть — нечего'}>
              <DesignIcon name="redo" />
            </button>
          </div>
        )}
        <ExportPdfButton order={order} item={item} flat={flat} disabled={flats.status === 'loading'} />
      </div>

      {notice}
      {/* Силуэта нет (снят, не подобрался), а раскладка осталась — на «Изделии» строка заперта: освободить здесь */}
      {!flat && flats.status === 'ready' && (
        <UnplacedList
          prints={item.prints.map((print, index) => ({ print, index })).filter(({ print }) => hasPlacedLayout(print.layout, item.flat_id))}
          flatId={item.flat_id}
          readOnly={ro}
          onOpenItem={onOpenItem}
          onRelease={d.releaseLayout}
        />
      )}
      <FlatNotices d={d} readOnly={ro} />

      {flat && compact && (
        <Suspense fallback={<p className={styles.muted} role="status">Готовлю превью…</p>}>
          <DesignPreview orderId={order.id} item={item} flat={flat} colorHex={d.colorHex} />
        </Suspense>
      )}
      {flat && !compact && (
        <div className={styles.body}>
          <div className={styles.stageCol}>
            {d.studio && later(<ViewControls d={d} item={item} />)}
            {d.display === 'pattern' ? (
              <Suspense fallback={<p className={styles.muted} role="status">Открываю выкройку…</p>}>
                <PatternSheet
                  orderId={order.id}
                  item={item}
                  flat={flat}
                  colorHex={d.colorHex}
                  onEdit={(kind) => { const s = useDesignStore.getState(); s.setDisplay('markup'); s.setView(kind); }}
                />
              </Suspense>
            ) : (
              <div className={styles.stage}>
                <EditorCanvas
                  flat={flat}
                  view={d.view}
                  prints={item.prints}
                  selectedKey={d.selectedKey}
                  readOnly={ro}
                  onSelect={select}
                  onCommit={d.onCanvasCommit}
                  onDropFile={ro ? undefined : d.art.addFile}
                  orderId={order.id}
                  colorHex={d.colorHex}
                  display={d.display}
                  onDuplicate={ro ? undefined : (key) => d.layerOp('duplicate', key)}
                  onCopyLayer={d.copyLayer}
                  onPasteLayer={ro ? undefined : (token) => d.layerOp('paste', token)}
                  onUndo={undo}
                  onRedo={redo}
                />
              </div>
            )}
          </div>
          <Suspense fallback={SIDE_FALLBACK}>
            <DesignSide
              d={d}
              order={order}
              item={item}
              price={price}
              readOnly={ro}
              onOpenItem={onOpenItem}
              onClose={onClose}
              presets={d.studio && !ro ? later(<Presets d={d} item={item} />) : null}
              checks={d.studio ? later(<CanvasChecks d={d} item={item} />) : null}
              files={d.studio ? later(<ItemFiles d={d} order={order} item={item} />) : null}
            />
          </Suspense>
        </div>
      )}
    </section>
  );
}
