import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import PrintRow from '../../../screens/PrintRow';
import { ISSUE_LABELS, rub } from '../../../screens/labels';
import { printTechText } from '../../../pricing/printTech';
import { placementOf } from '../../model/layout';
import { useDesignStore } from '../../store/useDesignStore';
import ArtworkPicker from './ArtworkPicker';
import PreflightList from './PreflightList';
import CopyToView from './CopyToView';
import { artContextOf, preflightIssues } from './preflightIssues';
import { useArtStats } from './useArtStats';
import { isLightFabric } from '../../assets/artStats';
import { printStatus } from './printStatus';
import LayerList from './LayerList';
import UnplacedList from './UnplacedList';
import Step from './Step';
import { Icon } from '../../../../ui/Icon';
import ui from '../../../../ui/theme.module.css';
import { duplicateLayer, moveLayer, patchPrint, placeGeometry, viewPlacements } from './panelOps';
import { CANVAS_LABELS } from '../canvas/canvasChange';
import styles from '../DesignTab.module.css';

/* Инспектор нужен только при выбранном нанесении — своим чанком (потолок холста 100 кБ) */
const GeometryInspector = lazy(() => import('./GeometryInspector'));
/* «Мои раскладки» (Э8) — своим чанком: API таблицы и раскладка грузятся только в черновике «Дизайна» 2.0 */
const MyLayouts = lazy(() => import('./MyLayouts'));

/**
 * Колонка шагов справа от холста и подвал панели (перенос DM `SidePanel`):
 * «Макет» (слои вида и загрузка), «Техника» и «Расположение» выбранного, его поля
 * строки (Pantone, цвета, эффект), проверка макета, «Без холста»; в подвале —
 * цена позиции. `presets`, `checks`, `total` — ленивые части сцены от вкладки.
 *
 * Все правки — `d.commitPrints` (история undo вкладки); только чтение —
 * без кнопок правки, выбор и просмотр остаются.
 */
export default function DesignSide({ d, order, item, price, readOnly, onOpenItem, presets = null, checks = null, total = null }) {
  const { ctx, view, selectedKey } = d;
  const [focusKey, setFocusKey] = useState(null);
  const [focusWidth, setFocusWidth] = useState(null);
  const undoRef = useRef(null);
  const select = useDesignStore((s) => s.select);

  const entries = useMemo(() => viewPlacements(item.prints, ctx, view), [item.prints, ctx, view]);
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
  const selectedTech = selected ? unitOf(selected.print.key)?.tech ?? null : null;

  useEffect(() => {
    if (d.unplaced) undoRef.current?.focus();
  }, [d.unplaced]);
  const clearFocus = useCallback(() => setFocusKey(null), []);
  const clearWidth = useCallback(() => setFocusWidth(null), []);

  const onAdded = (key) => {
    select(key);
    setFocusWidth(key);
  };
  const onMove = (key, dir) => {
    if (d.commitPrints('Порядок', (prints) => moveLayer(prints, key, dir, ctx))) setFocusKey(key);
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
  const onUnplace = (key) => d.onCanvasCommit({ kind: 'unplace', key, label: CANVAS_LABELS.unplace });
  const onShow = (key) => {
    const pl = placements.find((p) => p.print_key === key);
    if (pl && pl.view !== view) useDesignStore.getState().setView(pl.view);
    select(key);
    setFocusKey(key);
  };

  const copy = d.studio && !readOnly && selected ? <CopyToView d={d} entry={selected} /> : null;
  const extra = selected && (
    <details className={styles.exact}>
      <summary><span><b>Цвета, Pantone, эффект</b></span><Icon name="chevronDown" /></summary>
      <fieldset className={styles.foldBody} disabled={readOnly}>
        <PrintRow
          print={selected.print}
          index={selected.index}
          itemSizes={item.size_grid.sizes}
          zones={[]}
          unitPrice={unitOf(selected.print.key)?.unit ?? null}
          qty={unitOf(selected.print.key)?.qty ?? 0}
          placed
          embedded
          onChange={(patch) => d.commitPrints('Нанесение', (prints) => patchPrint(prints, selected.print.key, patch), `row:${selected.print.key}`)}
        />
      </fieldset>
    </details>
  );
  const empty = (
    <>
      <Step n={2} title="Техника">
        <p className={styles.muted}>Нанесение не выбрано. Выберите слой в{'\u00a0'}списке или на{'\u00a0'}изделии{'\u00a0'}— появятся техника и{'\u00a0'}размеры.</p>
      </Step>
      {presets && <Step n={3} title="Расположение">{presets}</Step>}
    </>
  );

  return (
    <>
      <aside className={styles.side} aria-label="Панель дизайна">
        {d.unplaced && (
          <p className={styles.notice} role="status">
            Нанесение снято с холста — строка осталась на вкладке «Изделие».
            <button ref={undoRef} type="button" className={`${ui.btn} ${ui.sm}`} onClick={() => { useDesignStore.getState().undo(); d.clearUnplaced(); }}>
              Вернуть
            </button>
          </p>
        )}

        <Step n={1} title="Макет" done={entries.length > 0}>
          <section className={styles.stack} aria-label="Нанесения вида">
            <LayerList
              entries={entries}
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
          {!readOnly && <ArtworkPicker order={order} art={d.art} onAdded={onAdded} />}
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
              onMethod={(method) => d.commitPrints('Техника', (prints) => patchPrint(prints, selected.print.key, { method }))}
              unit={unitOf(selected.print.key)?.unit ?? null}
              presets={presets}
              copy={copy}
              extra={extra}
            />
          </Suspense>
        ) : empty}

        {d.studio && !readOnly && (
          <Suspense fallback={null}>
            <MyLayouts d={d} item={item} selected={selected} />
          </Suspense>
        )}

        {d.studio ? checks : <PreflightList flat={ctx.flat} placements={placements} rules={d.rules} modelMismatch={d.pick.modelChanged} art={art} onShow={onShow} />}
        <UnplacedList
          prints={free}
          flatId={item.flat_id}
          readOnly={readOnly}
          onOpenItem={onOpenItem}
          onRelease={d.releaseLayout}
        />
      </aside>

      <footer className={styles.foot}>
        <section className={styles.price} aria-label="Цена позиции">
          <h3>Цена за штуку: {rub(price?.calc_unit)}</h3>
          {selectedTech && <p className={styles.muted}>Нанесение {selected.index + 1} — {printTechText(selectedTech)}</p>}
          {(price?.issues ?? []).map((iss) => <p key={iss} className={`${styles.muted} ${styles.warnText}`}>{ISSUE_LABELS[iss]}</p>)}
        </section>
        {total}
      </footer>
    </>
  );
}
