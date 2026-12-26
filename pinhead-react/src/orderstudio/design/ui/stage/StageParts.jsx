import { useEffect, useId, useMemo, useState } from 'react';
import { pluralize } from '../../../../utils/i18n';
import { defaultAreaId } from '../../geometry/view';
import { placementOf, zoneNameOf } from '../../model/layout';
import { VIEW_LABELS } from '../../catalog/flatLabels';
import ViewTabs from '../panel/ViewTabs';
import { Icon } from '../../../../ui/Icon';
import { garmentHexOf } from '../../assets/garmentHex';
import { useDesignStore } from '../../store/useDesignStore';
import { placeGeometry, viewPlacements, whereOf } from '../panel/panelOps';
import { LEVEL_LABELS, artContextOf, preflightIssues } from '../panel/preflightIssues';
import { useArtStats } from '../panel/useArtStats';
import { isLightFabric } from '../../assets/artStats';
import { PRESET_WIDTH_MM, currentPreset, presetSize, studioPresets, withStudioPreset } from '../panel/presetOps';
import PresetPic from '../panel/PresetPic';
import { placeStub } from '../panel/placeStub';
import { defaultMethod } from '../../../model/printMethods';
import { MockupsButton, PrintFilesButton } from './PrintFilesButton';
import { Seg } from '../../../../ui/kit';
import kit from '../../../../ui/kit.module.css';
import ui from '../../../../ui/theme.module.css';
import a11y from '../../../ui/a11y.module.css';
import styles from './stage.module.css';

/*
 * Части сцены вкладки «Дизайн» 2.0 (веха 5в, Э2) — ОДИН ленивый модуль:
 * `DesignTab` берёт их через `React.lazy` от одного `import()`, поэтому
 * чанк один и запрос один. В чанк холста отсюда не попадает ничего.
 */

export const MSG_PICK_PRINT = 'Выберите нанесение на холсте';

/** Выбранное нанесение текущего вида и его зона; без выбора — зона по умолчанию вида */
function targetOf(d, item) {
  const entry = viewPlacements(item.prints, d.ctx, d.view).find((e) => e.print.key === d.selectedKey) ?? null;
  if (entry) {
    const where = whereOf(entry.pl, d.ctx);
    return where ? { entry, ...where } : null;
  }
  const view = d.flat.views.find((v) => v.kind === d.view);
  const areaId = defaultAreaId(d.flat, d.view);
  const area = view?.print_areas.find((a) => a.id === areaId);
  return view && area ? { entry: null, view, area } : null;
}

/** «Стандарты Pinhead»: места вида картинками, нынешнее отмечено; без выбора — недоступны с причиной */
export function Presets({ d, item }) {
  const id = useId();
  if (!d.flat || !d.ctx) return null;
  const t = targetOf(d, item);
  if (!t) return null;
  const reasonId = `${id}-reason`;
  const current = t.entry && currentPreset(t.view, t.area, t.entry.pl);
  const apply = (p) => {
    if (!t.entry) return;
    const sized = p.key in PRESET_WIDTH_MM;
    const g = withStudioPreset(t.view, t.area, t.entry.pl, p.key);
    d.commitPrints(sized ? `${p.label} (стандарт)` : p.label, (prints) => placeGeometry(prints, t.entry.print.key, g, d.ctx));
  };
  return (
    <div className={styles.presets} role="group" aria-label="Стандарты Pinhead">
      <p className={styles.groupTitle} aria-hidden="true">Стандарты Pinhead</p>
      <div className={styles.tpls}>
        {studioPresets(t.view, t.area).map((p) => (
          <button
            key={p.key}
            type="button"
            className={styles.tpl}
            aria-label={p.label}
            aria-pressed={p.key === current}
            title={p.hint}
            aria-disabled={t.entry ? undefined : 'true'}
            aria-describedby={t.entry ? `${id}-${p.key}` : `${id}-${p.key} ${reasonId}`}
            onClick={() => apply(p)}
          >
            <PresetPic preset={p.key} view={t.view.kind} garment={d.flat.garment_type} />
            <span className={styles.tplText}>
              <b>{p.label}</b>
              <small aria-hidden="true">{presetSize(p, t.view, t.area, t.entry?.pl ?? null)}</small>
              <span id={`${id}-${p.key}`} className={a11y.srOnly}>{p.hint}</span>
            </span>
          </button>
        ))}
      </div>
      {!t.entry && <p id={reasonId} className={styles.hint}>{MSG_PICK_PRINT}</p>}
    </div>
  );
}

const DISPLAYS = [
  { value: 'markup', label: 'Разметка' },
  { value: 'garment', label: 'Как на изделии' },
  { value: 'pattern', label: 'Выкройка' },
];

/** Цвета позиции без дублей и пустых — ключ — подпись цвета строки сетки */
function itemColors(item) {
  return [...new Set(item.size_grid.rows.map((r) => r.color.trim()).filter(Boolean))];
}

/** «Показать на цвете»: только показ холста, в заказ не пишется; один цвет — чипов нет */
function FabricChips({ d, item }) {
  const setFabricColor = useDesignStore((s) => s.setFabricColor);
  const colors = itemColors(item);
  if (colors.length < 2) return null;
  const current = d.fabricColor && colors.includes(d.fabricColor) ? d.fabricColor : colors[0];
  return (
    <div className={styles.colors} role="group" aria-label="Показать на цвете">
      {colors.map((c) => (
        <button key={c} type="button" className={styles.color} aria-pressed={c === current} onClick={() => setFabricColor(c)}>
          <span className={styles.swatch} style={{ background: garmentHexOf(item, d.suppliers ?? [], null, c) }} aria-hidden="true" />
          {c}
        </button>
      ))}
    </div>
  );
}

/** Сводка для читалки — с задержкой: при перетаскивании не перечитывается на каждый шаг */
const SUMMARY_DELAY_MS = 700;

function useSettled(value, ms) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return settled;
}

const LEVEL_CLS = { serious: styles.serious, warn: styles.warn, info: '' };

/**
 * Проверка макета: видна, пока двигаешь нанесение. Живой регион —
 * только короткая сводка, список — без `aria-live` (холст озвучивает своё).
 */
function Checks({ d, item }) {
  const { ctx } = d;
  const placements = useMemo(() => item.prints.map((p) => placementOf(p, ctx.flat)).filter(Boolean), [item.prints, ctx]);
  const artStats = useArtStats(d.orderId, placements);
  const art = useMemo(() => artContextOf(item.prints, artStats, isLightFabric(d.colorHex)), [item.prints, artStats, d.colorHex]);
  const issues = useMemo(() => preflightIssues(ctx.flat, placements, d.rules, d.pick.modelChanged, art), [ctx, placements, d.rules, d.pick.modelChanged, art]);
  const n = issues.length;
  const summary = n === 0 ? 'Замечаний нет' : `${n} ${pluralize(n, 'замечание', 'замечания', 'замечаний')}`;
  const spoken = useSettled(summary, SUMMARY_DELAY_MS);
  const show = (key) => {
    const pl = placements.find((p) => p.print_key === key);
    const s = useDesignStore.getState();
    // `setView` снимает выбор — сначала вид, потом выбор
    if (pl && pl.view !== d.view) s.setView(pl.view);
    s.select(key);
  };
  return (
    <section className={styles.checks} aria-label="Проверка макета">
      <h3 className={styles.checksTitle}>Проверка макета <span aria-hidden="true" className={`${ui.badge} ${n === 0 ? ui.ok : ui.warn}`}>{summary}</span></h3>
      <p className={a11y.srOnly} role="status">{spoken}</p>
      {n > 0 && (
        <ul className={styles.issues}>
          {issues.map((iss, i) => (
            <li key={`${iss.printKey ?? ''}-${i}`} className={styles.issue}>
              <span className={LEVEL_CLS[iss.level]}>{LEVEL_LABELS[iss.level]}: {iss.message}</span>
              {iss.printKey && <button type="button" className={`${ui.btn} ${ui.sm}`} onClick={() => show(iss.printKey)}>Показать</button>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Карточка проверок (и в только чтении — их видно всем) */
export function CanvasChecks({ d, item }) {
  if (!d.flat || !d.ctx) return null;
  return <Checks d={d} item={item} />;
}

/** Зоны всех видов флэта с нанесениями в каждой; свободная недопустимая для модели не показывается */
function placesOf(d, item, readOnly) {
  const placed = item.prints.map((p) => placementOf(p, d.ctx.flat)).filter(Boolean);
  const list = d.views.flatMap((view) => d.flat.views.find((v) => v.kind === view).print_areas.map((area) => ({
    view,
    area,
    name: zoneNameOf(area, d.ctx.zonesCatalog),
    keys: placed.filter((pl) => pl.view === view && pl.area_id === area.id).map((pl) => pl.print_key),
  }))).filter((x) => x.keys.length > 0 || (!readOnly && d.ctx.areaAllowed?.(x.area) !== false));
  // Одно имя на двух видах (служебные зоны) — с видом, иначе две одинаковые кнопки
  return list.map((x) => (list.some((y) => y !== x && y.name === x.name) ? { ...x, name: `${x.name}, ${VIEW_LABELS[x.view]}` } : x));
}

/**
 * «Места» изделия в шапке окна: занятое открывает вид и выбирает верхнее
 * нанесение, свободное («+») сразу получает заглушку «нет макета» с техникой и ценой.
 * Заглушку ставить нельзя (силуэт другой модели, в зоне ждет строка с файлом) —
 * место только запоминается для следующего макета
 */
export function Places({ d, item, readOnly }) {
  if (!d.flat || !d.ctx) return null;
  const add = (view, area) => {
    const s = useDesignStore.getState();
    // `setView` снимает выбор и место — сначала вид
    s.setView(view);
    let key = null;
    if (!d.addBlocked) {
      s.commit('Место нанесения', (it) => {
        const res = placeStub(it.prints, area.id, {
          flat: d.flat, zonesCatalog: d.ctx.zonesCatalog, category: d.category, view,
          itemKind: it.kind, method: defaultMethod(area, d.rules), textile: d.textile,
        });
        key = res?.key ?? null;
        return res && { prints: res.prints, flat_id: d.flat.id };
      });
    }
    if (key) s.select(key);
    else s.setTargetArea(area.id);
  };
  const open = (view) => {
    if (view !== d.view) useDesignStore.getState().setView(view);
  };
  return (
    <div className={kit.groups} role="group" aria-label="Места нанесения">
      {placesOf(d, item, readOnly).map(({ view, area, name, keys }) => {
        const id = `${view}:${area.id}`;
        if (keys.length === 0) {
          return (
            <button
              key={id}
              type="button"
              className={`${kit.group} ${styles.place} ${styles.free}`}
              aria-label={`Добавить нанесение: ${name}`}
              aria-pressed={view === d.view && d.targetAreaId === area.id}
              onClick={() => add(view, area)}
            >
              <Icon name="plus" />{name}
            </button>
          );
        }
        const chosen = keys.includes(d.selectedKey);
        return (
          <button
            key={id}
            type="button"
            className={`${kit.group} ${styles.place}`}
            aria-pressed={chosen}
            onClick={() => {
              open(view);
              useDesignStore.getState().select(chosen ? d.selectedKey : keys.at(-1));
            }}
          >
            {name}{keys.length > 1 && <>{' '}<small>{keys.length}</small></>}
          </button>
        );
      })}
    </div>
  );
}

/** Поверх холста: вид изделия, режим и цвет ткани — только показ; «Выкройка» — только с лекалами */
export function ViewControls({ d, item }) {
  const setDisplay = useDesignStore((s) => s.setDisplay);
  if (!d.flat) return null;
  return (
    <div className={styles.overlay}>
      <div className={styles.switches}>
        {d.views.length > 1 && (
          <div className={styles.plate}>
            <ViewTabs flat={d.flat} views={d.views} prints={item.prints} view={d.view} onView={d.openView} />
          </div>
        )}
        {d.studio && (
          <div className={styles.plate}>
            <Seg label="Вид холста" value={d.display} options={DISPLAYS.filter((x) => x.value !== 'pattern' || d.hasPattern)} onChange={setDisplay} />
          </div>
        )}
      </div>
      {d.studio && <FabricChips d={d} item={item} />}
    </div>
  );
}

/** Файлы изделия внизу колонки шагов: мокапы для клиента и файлы для печати */
export function ItemFiles({ d, order, item }) {
  return (
    <div className={styles.files} role="group" aria-label="Файлы изделия">
      {d.flat && <MockupsButton order={order} item={item} flat={d.flat} suppliers={d.suppliers} />}
      <PrintFilesButton order={order} item={item} />
    </div>
  );
}
