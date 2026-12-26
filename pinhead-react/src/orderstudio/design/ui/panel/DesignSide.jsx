import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useStore } from '../../../../store/useStore';
import { makeOrderPricer } from '../../../screens/useOrderPrice';
import { techUnitPrices } from '../../../pricing/techPrices';
import { METHOD_ORDER } from '../../../model/printMethods';
import { flatsForModel } from '../../catalog/pickFlat';
import { viewFor } from '../../geometry/sleeveOnFront';
import { areaFor } from '../../model/areaFor';
import { placementOf, zoneNameOf } from '../../model/layout';
import FlatPicker from './FlatPicker';
import PrintRow from '../../../screens/PrintRow';
import { ISSUE_LABELS, rub } from '../../../screens/labels';
import { printTechText } from '../../../pricing/printTech';
import { useDesignStore } from '../../store/useDesignStore';
import ArtworkPicker from './ArtworkPicker';
import OrderLogos from './OrderLogos';
import TechFields from './TechFields';
import { SUB_METHODS } from './subMethods';
import PreflightList from './PreflightList';
import CopyToView from './CopyToView';
import { artContextOf, preflightIssues } from './preflightIssues';
import { useArtStats } from './useArtStats';
import { isLightFabric } from '../../assets/artStats';
import { printStatus } from './printStatus';
import LayerList from './LayerList';
import Step from './Step';
import { Icon } from '../../../../ui/Icon';
import ui from '../../../../ui/theme.module.css';
import { duplicateLayer, moveLayer, patchPrint, placeGeometry, shownPlacements } from './panelOps';
import { CANVAS_LABELS } from '../canvas/canvasChange';
import styles from '../DesignTab.module.css';

const LOW_QTY_ISSUE = { silkscreen: 'screen_low_qty', embroidery: 'emb_low_qty' };

/* Инспектор нужен только при выбранном нанесении — своим чанком (потолок холста 100 кБ) */
const GeometryInspector = lazy(() => import('./GeometryInspector'));
/* «Без холста» — тот же чанк, что у холста (`DesignTab`): список бывает редко */
const UnplacedList = lazy(() => import('./UnplacedList'));
/* «Мои раскладки» (Э8) — своим чанком: API таблицы и раскладка грузятся только в черновике «Дизайна» 2.0 */
const MyLayouts = lazy(() => import('./MyLayouts'));

/**
 * Колонка шагов справа от холста и подвал панели (перенос DM `SidePanel`):
 * «Макет» (слои вида и загрузка), «Техника» и «Расположение» выбранного, его поля
 * техники (Pantone, цвета, эффект, комментарий). Ниже шагов — то, что нужно не всегда:
 * проверка макета, «Логотипы заказа», «Мои раскладки», файлы, «Без холста», «Силуэт».
 * В подвале — цена изделия и «Готово». `presets`, `checks`, `files` — ленивые части сцены от панели.
 *
 * Все правки — `d.commitPrints` (история undo вкладки); только чтение —
 * без кнопок правки, выбор и просмотр остаются.
 */
export default function DesignSide({ d, order, item, price, readOnly, onOpenItem, onClose, presets = null, checks = null, files = null }) {
  const { ctx, view, selectedKey } = d;
  const [focusKey, setFocusKey] = useState(null);
  const [focusWidth, setFocusWidth] = useState(null);
  const undoRef = useRef(null);
  const select = useDesignStore((s) => s.select);

  const entries = useMemo(() => shownPlacements(item.prints, ctx, view), [item.prints, ctx, view]);
  const placements = useMemo(() => item.prints.map((p) => placementOf(p, ctx.flat)).filter(Boolean), [item.prints, ctx]);
  const free = useMemo(
    () => item.prints.map((print, index) => ({ print, index })).filter(({ print }) => !placementOf(print, ctx.flat)),
    [item.prints, ctx],
  );
  const selected = entries.find((e) => e.print.key === selectedKey) ?? null;
  // «Дизайн» 2.0: проверки — под холстом, здесь — статус у каждой строки
  // Макеты клиента (Э3): прозрачность и цвета — из картинок холста, на лету
  const artStats = useArtStats(order.id, placements);
  const art = useMemo(() => artContextOf(item.prints, artStats, isLightFabric(d.colorHex)), [item.prints, artStats, d.colorHex]);
  const issues = useMemo(
    () => (d.studio ? preflightIssues(ctx.flat, placements, d.rules, d.pick.modelChanged, art) : []),
    [d.studio, ctx, placements, d.rules, d.pick.modelChanged, art],
  );
  const unitOf = (key) => price?.prints.find((x) => x.key === key) ?? null;
  const selectedPrice = selected ? unitOf(selected.print.key) : null;

  // О малом тираже выбранной техники уже сказано под списком техник
  const shownAbove = new Set(selected ? [LOW_QTY_ISSUE[selected.print.method]] : []);

  const catalogs = useStore(useShallow((s) => ({
    prices: s.prices, skuCatalog: s.skuCatalog, fabricsCatalog: s.fabricsCatalog, trimCatalog: s.trimCatalog,
    extrasCatalog: s.extrasCatalog, usdRate: s.usdRate, labelLibrary: s.labelLibrary, zonesCatalog: s.zonesCatalog,
  })));
  const pricer = useMemo(() => makeOrderPricer(catalogs), [catalogs]);
  const techPrices = selected ? techUnitPrices(pricer, order, item, selected.print.key, METHOD_ORDER) : {};
  const destination = areaFor(ctx.flat, d.workView, ctx.areaAllowed, d.targetAreaId ?? selected?.pl.area_id);
  const silhouettes = useMemo(() => flatsForModel(d.flats.catalog, item, d.sku), [d.flats.catalog, item, d.sku]);

  useEffect(() => {
    if (d.gone) undoRef.current?.focus();
  }, [d.gone]);
  const clearFocus = useCallback(() => setFocusKey(null), []);
  const clearWidth = useCallback(() => setFocusWidth(null), []);

  const onAdded = (key) => {
    select(key);
    setFocusWidth(key);
  };
  const onMove = (key, dir) => {
    if (d.commitPrints('Порядок', (prints) => moveLayer(prints, key, dir, ctx, view))) setFocusKey(key);
  };
  const onDuplicate = (key) => {
    let next = null;
    d.commitPrints('Дубль', (prints) => {
      const res = duplicateLayer(prints, key, ctx);
      next = res?.key ?? null;
      return res?.prints ?? null;
    });
    if (next) {
      select(next);
      setFocusKey(next);
    }
  };
  // Место без файла снимать некуда: пустая строка с ценой осталась бы в заказе — убирается целиком
  const onUnplace = (key) => {
    const kind = item.prints.find((p) => p.key === key)?.artwork_path ? 'unplace' : 'remove';
    d.onCanvasCommit({ kind, key, label: CANVAS_LABELS[kind] });
  };
  const onShow = (key) => {
    const pl = placements.find((p) => p.print_key === key);
    const next = pl && viewFor(ctx.flat, pl.view, view);
    if (next && next !== view) useDesignStore.getState().setView(next);
    select(key);
    setFocusKey(key);
  };

  const copy = d.studio && !readOnly && selected ? <CopyToView d={d} entry={selected} /> : null;
  const patchSelected = (patch) => d.commitPrints('Нанесение', (prints) => patchPrint(prints, selected.print.key, patch), `row:${selected.print.key}`);
  const fields = selected && <TechFields print={selected.print} readOnly={readOnly} onChange={patchSelected} />;
  const extra = selected && (
    <details className={styles.exact}>
      <summary><span><b>Еще настройки</b><small>Где наносим, привязка, размеры</small></span><Icon name="chevronDown" /></summary>
      <fieldset className={styles.foldBody} disabled={readOnly}>
        <PrintRow
          print={selected.print}
          index={selected.index}
          itemSizes={item.size_grid.sizes}
          zones={[]}
          unitPrice={selectedPrice?.unit ?? null}
          qty={selectedPrice?.qty ?? 0}
          placed
          embedded
          onChange={patchSelected}
        />
      </fieldset>
    </details>
  );
  const empty = (
    <>
      <Step n={2} title="Техника">
        <p className={styles.muted}>Нанесение не&nbsp;выбрано. Выберите слой в{'\u00a0'}списке или&nbsp;на{'\u00a0'}изделии{'\u00a0'}— появятся техника и{'\u00a0'}размеры.</p>
      </Step>
      {presets && <Step n={3} title="Расположение">{presets}</Step>}
    </>
  );

  return (
    <>
      <aside className={styles.side} aria-label="Панель дизайна">
        {d.gone && (
          <p className={styles.notice} role="status">
            {d.gone === 'remove' ? 'Нанесение удалено.' : 'Нанесение снято с\u00a0холста, строка осталась в\u00a0разделе «Нанесения».'}
            <button ref={undoRef} type="button" className={`${ui.btn} ${ui.sm}`} onClick={d.undoGone}>
              Вернуть
            </button>
          </p>
        )}

        <Step n={1} title="Макет" done={entries.length > 0 && (selected ? [selected] : entries).every((e) => e.print.artwork_path)}>
          <section className={styles.stack} aria-label="Нанесения вида">
            <LayerList
              entries={entries}
              orderId={order.id}
              colorHex={d.colorHex}
              busy={d.art.busy}
              onReplace={d.art.replaceFile}
              selectedKey={selectedKey}
              readOnly={readOnly}
              focusKey={focusKey}
              onFocused={clearFocus}
              onSelect={select}
              onMove={onMove}
              onDuplicate={onDuplicate}
              onUnplace={onUnplace}
              statusOf={d.studio ? (key) => printStatus(issues, key) : undefined}
            />
          </section>
          {!readOnly && destination && <p className={styles.where}>Место: {zoneNameOf(destination, ctx.zonesCatalog)}</p>}
          {!readOnly && <ArtworkPicker art={d.art} onAdded={onAdded} more={Boolean(selected?.print.artwork_path)} />}
        </Step>

        {selected ? (
          <Suspense fallback={<p className={styles.muted} role="status">Открываю размеры нанесения…</p>}>
            <GeometryInspector
              entry={selected}
              ctx={ctx}
              rules={d.rules}
              readOnly={readOnly}
              studio={d.studio}
              autoFocus={focusWidth === selected.print.key}
              onFocused={clearWidth}
              onGeometry={(g, label, key) => d.commitPrints(label, (prints) => placeGeometry(prints, selected.print.key, g, ctx), key)}
              onMethod={(method) => d.commitPrints('Техника', (prints) => patchPrint(prints, selected.print.key, {
                method,
                // Подрядчик задаётся только у вышивки и DTG: уходя с них, не оставлять его невидимым в ТЗ
                ...(SUB_METHODS.includes(selected.print.method) && !SUB_METHODS.includes(method) ? { contractor: '', contractor_days: null } : {}),
              }))}
              prices={techPrices}
              onContract={(patch) => d.commitPrints('Подряд', (prints) => patchPrint(prints, selected.print.key, patch), `contractor:${selected.print.key}`)}
              presets={presets}
              qty={selectedPrice?.qty ?? 0}
              catalogPrices={catalogs.prices}
              copy={copy}
              fields={fields}
              extra={extra}
            />
          </Suspense>
        ) : empty}

        {d.studio ? checks : <PreflightList flat={ctx.flat} placements={placements} rules={d.rules} modelMismatch={d.pick.modelChanged} art={art} onShow={onShow} />}
        {!readOnly && <OrderLogos order={order} art={d.art} onAdded={onAdded} />}
        {d.studio && !readOnly && (
          <Suspense fallback={null}>
            <MyLayouts d={d} item={item} selected={selected} />
          </Suspense>
        )}
        {files && (
          <section className={styles.step}>
            <h3 className={styles.stepHead}>Файлы изделия</h3>
            <div className={styles.stepBody}>{files}</div>
          </section>
        )}
        {free.length > 0 && (
          <Suspense fallback={null}>
            <UnplacedList prints={free} flatId={item.flat_id} readOnly={readOnly} onOpenItem={onOpenItem} onRelease={d.releaseLayout} />
          </Suspense>
        )}
        <section className={styles.step}>
          <h3 className={styles.stepHead}>Силуэт</h3>
          <div className={styles.stepBody}>
            <FlatPicker flats={silhouettes} current={d.flat} readOnly={readOnly} onPick={d.switchFlat} />
          </div>
        </section>
      </aside>

      <footer className={styles.foot}>
        <section className={styles.price} aria-label="Цена изделия">
          <dl className={styles.sum}>
            {selected && <><dt>Это нанесение</dt><dd>{selectedPrice?.unit != null ? `+${rub(selectedPrice.unit)} за\u00a0штуку` : '—'}</dd></>}
            {price?.qty > 0 ? (
              <>
                <dt>{price.manual ? 'Ручная цена за\u00a0штуку' : 'Цена за\u00a0штуку'}</dt>
                <dd><b data-testid="design-unit">{rub(price.unit)}</b></dd>
                <dt className={styles.sumTotal}>Итог за{'\u00a0'}тираж, {price.qty}{'\u00a0'}шт</dt>
                <dd className={styles.sumTotal}>{rub(price.total)}</dd>
              </>
            ) : <><dt>Цена за{'\u00a0'}штуку</dt><dd>Не{'\u00a0'}посчитана: нет размеров</dd></>}
          </dl>
          {selectedPrice?.tech && <p className={styles.muted}>Нанесение {selected.index + 1} — {printTechText(selectedPrice.tech)}</p>}
          {(price?.issues ?? []).filter((iss) => !shownAbove.has(iss)).map((iss) => <p key={iss} className={`${styles.muted} ${styles.warnText}`}>{ISSUE_LABELS[iss]}</p>)}
        </section>
        <div className={styles.footActs}>
          <button type="button" className={`${ui.btn} ${ui.primary}`} onClick={onClose}>Готово</button>
        </div>
      </footer>
    </>
  );
}
