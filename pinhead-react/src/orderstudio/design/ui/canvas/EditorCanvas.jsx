import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react';
import { Stage, Layer, Group, Image as KImage, Line, Rect } from '../konva';
import { Icon } from '../../../../ui/Icon';
import { placementOf } from '../../model/layout';
import { defaultAreaId } from '../../geometry/view';
import { polygonToZone, rotatedAabb } from '../../geometry/coords';
import { frameOnFront, shownOn, sleeveOnFront, toSleeve } from '../../geometry/sleeveOnFront';
import { NEUTRAL_GARMENT_HEX } from '../../assets/garmentHex';
import { useFlatImage } from '../../assets/useFlatImage';
import { toast } from '../../../../store/useToastStore';
import { FLAT_MM_FALLBACK, areaAt, fromNode, isDarkHex, isOutOfZone, snapCenter, snapMmAt, snapTargets, toNode } from './canvasMath';
import { CANVAS_LABELS } from './canvasChange';
import { ANNOUNCE_DELAY_MS, VIEW_NAMES, announcePrint, canvasHint, canvasLabel } from './canvasText';
import { useCanvasViewport } from './useCanvasViewport';
import { useCanvasKeys, LAYER_MIME } from './useCanvasKeys';
import { inkOnFabric, useCanvasTheme } from './useCanvasTheme';
import { usePlacementImages } from './usePlacementImages';
import { ZoneShapes, NamedAxes, DimensionOverlay, SnapGuides } from './canvasOverlays';
import { PlacementNode } from './PlacementNode';
import { PrintHandles } from './PrintHandles';
import { HANDLE_SIZE, handleSpots } from './handles';
import styles from './EditorCanvas.module.css';

/**
 * Холст вкладки «Дизайн» (веха 5а, задача 6а; перенос DM `EditorCanvas.tsx`,
 * разрезан на этот файл, `useCanvasViewport`, `useCanvasKeys`).
 *
 * КОНТРАКТ для панели (задача 6б):
 *
 *   <EditorCanvas flat view prints selectedKey readOnly onSelect onCommit onDropFile
 *                 orderId colorHex onUndo onRedo />
 *
 * - `flat` — флэт позиции (`GarmentFlat`, не null: без флэта холст не
 *   монтируется — плашка панели); `view` — 'front' | 'back';
 * - `prints` — нанесения позиции (`item.prints`); на холсте — те, у кого
 *   раскладка на этом флэте и виде (`placementOf`), а на переде — и макеты рукавов. Порядок слоёв = порядок
 *   `prints` (номер в ТЗ): первое рисуется ниже всех;
 * - `selectedKey` / `onSelect(key | null)` — выбор (стор дизайна `select`);
 * - `readOnly` — без перетаскивания, кнопок у макета и клавиш правки; выбор,
 *   обвязка и масштаб остаются;
 * - `onCommit(change)` — правка с холста (`canvasChange.ts`: `place`, `nudge`,
 *   `remove`); применяет панель через `applyCanvasChange` внутри
 *   `useDesignStore.commit(change.label, …, change.coalesceKey)`. Холст сам
 *   ничего не пишет, а открытие и перерисовка правок не порождают;
 * - `onDropFile(file, { at, areaId, view })` — файл брошен на холст или вставлен
 *   Ctrl+V (тогда без `at`): форма = `AddArtworkOpts`, можно отдать прямо
 *   `useAddArtwork(...).addFile`;
 * - `orderId` — заказ (картинки логотипов из его бакета); `colorHex` — цвет
 *   ткани (`garmentHexOf`), по умолчанию нейтральный;
 * - `onUndo` / `onRedo` — Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z (стор дизайна).
 *
 * - `overlay({ t, zoom, pan })` — кнопки свободных мест и рукава поверх изделия (`stage/GarmentSpots`);
 * - `copyMenu(key, close)` — пункты меню «Копия на другое место» у макета.
 *
 * Корзина у макета и Delete — `remove` (без подтверждения): строка «Нанесение
 * удалено · Вернуть» — у панели.
 * Холст занимает всю высоту родителя (высоту задаёт панель), кнопки масштаба
 * («−», «+», «Вписать») — внутри холста, масштаб и панорама — в сторе дизайна.
 *
 * Состояние готовности для эталонного снимка — `data-ready="true"` у области
 * холста: флэт и все картинки вида решились (пришли или не вышло).
 */

/**
 * Рукав на переде: группа konva кладет вид рукава на рисунок переда. Внутри нее — обычные координаты вида рукава,
 * поэтому макет, магнит, размеры и запись в заказ те же, что на своем виде
 */
const tilt = (at, t) => (at ? {
  x: t.px(at.to.x), y: t.py(at.to.y), offsetX: t.px(at.from.x), offsetY: t.py(at.from.y), rotation: at.deg,
} : {});

/** Полосы кнопок поверх холста сверху и снизу: под ними ни подписи, ни кнопки макета не видно */
const BARS_PX = 56;

const geometryOf = (p) => ({
  x_mm: p.x_mm, y_mm: p.y_mm, width_mm: p.width_mm, height_mm: p.height_mm,
  rotation_deg: p.rotation_deg, flip_h: p.flip_h, flip_v: p.flip_v,
});
const nodeAttrs = (n) => ({
  x: n.x(), y: n.y(), width: n.width(), height: n.height(), rotation: n.rotation(), scaleX: n.scaleX(), scaleY: n.scaleY(),
});

const NO_BOXES = [];

/** Кнопки вокруг макета `pl`, экранные px без панорамы */
function spotsOf(pl, t, zoom, bounds, coarse) {
  const [x, y, s] = [(mm) => t.px(mm) * zoom, (mm) => t.py(mm) * zoom, (mm) => t.s(mm) * zoom];
  const box = rotatedAabb({ x: pl.x_mm, y: pl.y_mm, w: pl.width_mm, h: pl.height_mm }, pl.rotation_deg);
  return handleSpots(
    { cx: x(pl.x_mm + pl.width_mm / 2), cy: y(pl.y_mm + pl.height_mm / 2), w: s(pl.width_mm), h: s(pl.height_mm), rotation: pl.rotation_deg },
    { x: x(box.x), y: y(box.y), w: s(box.w), h: s(box.h) },
    bounds, coarse,
  );
}

function handleBoxes({ at }, coarse) {
  const { r } = HANDLE_SIZE[coarse ? 'coarse' : 'fine'];
  return Object.values(at).map((p) => ({ x: p.x - r, y: p.y - r, w: 2 * r, h: 2 * r }));
}

/** Рамки кнопок в координатах группы рукава, экранные px */
function tiltedBoxes(boxes, at, t, zoom) {
  if (!at) return boxes;
  const mm = (px, zero) => (px / zoom - zero) / t.pxPerMM;
  return boxes.map((b) => {
    const c = toSleeve(at, { x: mm(b.x + b.w / 2, t.px(0)), y: mm(b.y + b.h / 2, t.py(0)) });
    return { ...b, x: t.px(c.x) * zoom - b.w / 2, y: t.py(c.y) * zoom - b.h / 2 };
  });
}

const shifted = (at, pan) => Object.fromEntries(Object.entries(at).map(([id, p]) => [id, { x: p.x + pan.x, y: p.y + pan.y }]));

export function EditorCanvas({
  flat, view, prints, selectedKey, readOnly, onSelect, onCommit, onDropFile, targetAreaId,
  orderId, colorHex = NEUTRAL_GARMENT_HEX, onUndo, onRedo, display = 'markup',
  onDuplicate, onCopyLayer, onPasteLayer, copyMenu, overlay,
}) {
  // «Как на изделии» (веха 5в, Э2): без зон, осей, размеров и гайдов — правка та же
  const markup = display !== 'garment';
  const containerRef = useRef(null);
  const nodeRefs = useRef(new Map());
  const hintId = useId();
  const [guides, setGuides] = useState(null);
  // Рамка макета, пока его тянут или растягивают: размеры на холсте идут за рукой, в заказ это не пишется
  const [live, setLive] = useState(null);
  const [dropActive, setDropActive] = useState(false);
  // Счётчик концов перетаскивания: после правки узлы сверяются с пропсами (правка не прошла — откат)
  const [settleRev, bumpSettle] = useReducer((n) => n + 1, 0);

  const flatView = flat.views.find((v) => v.kind === view) ?? null;
  const flatImg = useFlatImage(flat, view, colorHex);
  const flatMm = flatImg.flatMm ?? FLAT_MM_FALLBACK;
  const vp = useCanvasViewport(containerRef, flatMm);
  const { t } = vp;
  const { colors, coarse } = useCanvasTheme(containerRef);
  const darkFabric = isDarkHex(colorHex);

  const items = useMemo(
    () => prints
      .map((print, index) => ({ print, index, pl: placementOf(print, flat) }))
      .filter((x) => x.pl && shownOn(flat, x.pl.view, view))
      .map((x) => ({
        ...x,
        home: flat.views.find((v) => v.kind === x.pl.view) ?? null,
        at: x.pl.view === view ? null : sleeveOnFront(flat, x.pl.view),
      })),
    [prints, flat, view],
  );
  /** Геометрия на экране: у макета, который сейчас тянут, — та, что под рукой */
  const shown = (pl) => (live?.key === pl.print_key ? { ...pl, ...live.geometry } : pl);
  const refs = useMemo(
    () => items.map(({ pl }) => ({ key: pl.print_key, path: pl.artwork_path, hasPreview: pl.asset.has_preview })),
    [items],
  );
  const { images, settled } = usePlacementImages(orderId, refs);
  const selected = items.find((x) => x.pl.print_key === selectedKey) ?? null;

  // Макет на рукаве переда ходит только вдоль рукава, как в прототипе: и рукой, и любой стрелкой
  const commitKey = (change) => onCommit(change.kind === 'nudge' && selected?.at
    ? { ...change, dx_mm: 0, dy_mm: change.dx_mm + change.dy_mm }
    : change);
  const onKeyDown = useCanvasKeys({
    readOnly, selectedKey: selected ? selected.pl.print_key : null, onSelect, onCommit: commitKey, onUndo, onRedo, onDuplicate, zoomBy: vp.zoomBy, fit: vp.fit,
  });

  /** Узел konva нанесения по ключу — сверяется с пропсами после правки */
  const registerRef = useCallback((key, node) => {
    if (node) nodeRefs.current.set(key, node);
    else nodeRefs.current.delete(key);
  }, []);

  // Узлы = пропсы: react-konva не переставит узел, если пропсы не изменились (правка отклонена)
  useLayoutEffect(() => {
    if (!settleRev) return;
    for (const { pl } of items) nodeRefs.current.get(pl.print_key)?.setAttrs(toNode(pl, t));
  }, [settleRev, items, t]);

  // Пересказ выбранного — с паузой
  const liveText = selected?.home ? announcePrint(selected.index, selected.print, isOutOfZone(selected.home, selected.pl)) : '';
  const [spoken, setSpoken] = useState('');
  useEffect(() => {
    const id = setTimeout(() => setSpoken(liveText), ANNOUNCE_DELAY_MS);
    return () => clearTimeout(id);
  }, [liveText]);

  const centerOf = (node) => ({ cx: (node.x() - t.px(0)) / t.pxPerMM, cy: (node.y() - t.py(0)) / t.pxPerMM });

  /** Куда встает середина макета: магнит к осям и середине зоны; у рукава на переде ось одна — вдоль рукава */
  const snapped = (pl, { home, at }, node) => {
    const { cx, cy } = centerOf(node);
    const s = snapCenter(cx, cy, snapTargets(home, pl.area_id), snapMmAt(t.pxPerMM * vp.zoom));
    return at ? { ...s, cx: pl.x_mm + pl.width_mm / 2, guideX: undefined, guideY: undefined } : s;
  };

  const onDragMove = (pl, node) => {
    const own = items.find((x) => x.pl.print_key === pl.print_key);
    if (!own?.home) return;
    const s = snapped(pl, own, node);
    node.position({ x: t.px(s.cx), y: t.py(s.cy) });
    const next = s.guideX === undefined && s.guideY === undefined ? null : { x: s.guideX, y: s.guideY };
    setGuides((g) => (g?.x === next?.x && g?.y === next?.y ? g : next));
    setLive({ key: pl.print_key, geometry: fromNode(nodeAttrs(node), t) });
  };

  const onDragEnd = (pl, node) => {
    setGuides(null);
    setLive(null);
    const own = items.find((x) => x.pl.print_key === pl.print_key);
    if (!own?.home || readOnly) return;
    const s = snapped(pl, own, node);
    onCommit({
      kind: 'place', key: pl.print_key, label: CANVAS_LABELS.move,
      geometry: { ...geometryOf(pl), x_mm: s.cx - pl.width_mm / 2, y_mm: s.cy - pl.height_mm / 2 },
    });
    bumpSettle();
  };

  const onStageClick = (e) => {
    if (e.target === e.target.getStage()) onSelect(null);
  };

  const canDrop = !readOnly && typeof onDropFile === 'function';
  // По одному файлу; сбой одного — тост, остальные не теряются молча и промис не повисает
  const dropFiles = (files, opts) => {
    void (async () => {
      for (const file of files) {
        try {
          await onDropFile(file, opts);
        } catch (err) {
          console.error('EditorCanvas: onDropFile', err);
          toast.error(`Логотип «${file.name}» не добавлен — попробуйте ещё раз`);
        }
      }
    })();
  };
  const hasFiles = (e) => Array.from(e.dataTransfer?.types ?? []).includes('Files');
  const onDragOver = (e) => {
    if (!canDrop || !hasFiles(e)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    setDropActive(true);
  };
  const onDragLeave = (e) => {
    if (!e.currentTarget.contains(e.relatedTarget)) setDropActive(false);
  };
  const onDrop = (e) => {
    setDropActive(false);
    if (!canDrop || !hasFiles(e)) return;
    e.preventDefault();
    const files = Array.from(e.dataTransfer.files ?? []);
    if (!files.length) return;
    dropFiles(files, dropAt(vp.toMm(e.clientX, e.clientY)));
  };
  /** Куда бросили файл: зона вида, зона рукава на переде или мимо зон */
  const dropAt = (at) => {
    if (!at || !Number.isFinite(at.x_mm) || !Number.isFinite(at.y_mm)) return {};
    const areaId = flatView ? areaAt(flatView, at.x_mm, at.y_mm) : undefined;
    if (areaId) return { at, areaId, view };
    for (const v of view === 'front' ? flat.views : []) {
      const on = sleeveOnFront(flat, v.kind);
      const p = on && toSleeve(on, { x: at.x_mm, y: at.y_mm });
      const zone = p && areaAt(v, p.x, p.y);
      if (zone) return { at: { x_mm: p.x, y_mm: p.y }, areaId: zone, view: v.kind };
    }
    // Мимо зон файл ждет выбранный макет; если он на рукаве, точка переда ему ни о чем не говорит
    return selected?.at ? {} : { at, areaId: undefined };
  };
  const onPaste = (e) => {
    const files = Array.from(e.clipboardData?.files ?? []);
    // Файл важнее слоя; слой — только по метке своего копирования (веха 5в, Э2)
    const token = files.length ? '' : e.clipboardData?.getData(LAYER_MIME);
    if (token && onPasteLayer) {
      e.preventDefault();
      onPasteLayer(token);
      return;
    }
    if (!canDrop || !files.length) return;
    e.preventDefault();
    dropFiles(files, {});
  };
  const onCopy = (e) => {
    const token = selected && onCopyLayer ? onCopyLayer(selected.pl.print_key) : null;
    if (!token) return;
    e.clipboardData?.setData(LAYER_MIME, token);
    e.preventDefault();
  };

  const statusAreaId = selected?.pl.area_id ?? targetAreaId ?? defaultAreaId(flat, view);
  const statusArea = (selected?.home ?? flatView)?.print_areas.find((a) => a.id === statusAreaId) ?? null;
  const statusZone = statusArea ? polygonToZone(statusArea.polygon_mm) : null;
  const ready = flatImg.status !== 'loading' && settled;

  let notice = null;
  if (flatImg.status === 'loading') notice = 'Загружаю силуэт…';
  else if (flatImg.status === 'error') notice = 'Силуэт не загрузился — нанесения видны без него';
  else if (!flatView) notice = `У силуэта нет вида «${VIEW_NAMES[view]}»`;
  const empty = flatView && items.length === 0;

  const picked = selected && shown(selected.pl);
  const pickedAt = selected?.at ?? null;
  // Экранные px без панорамы — в них стоят размеры; кнопкам панорама прибавляется
  const bounds = { x: -vp.pan.x, y: -vp.pan.y + BARS_PX, w: vp.size.width, h: Math.max(0, vp.size.height - 2 * BARS_PX) };
  const spots = picked && !readOnly ? spotsOf(pickedAt ? frameOnFront(pickedAt, picked) : picked, t, vp.zoom, bounds, coarse) : null;
  // Кнопки считают в мм вида, где макет живет
  const toOwnMm = (x, y) => {
    const p = vp.toMm(x, y);
    if (!p || !pickedAt) return p;
    const own = toSleeve(pickedAt, { x: p.x_mm, y: p.y_mm });
    return { x_mm: own.x, y_mm: own.y };
  };
  const ink = inkOnFabric(darkFabric, colors.accent);
  const focusCanvas = () => containerRef.current?.focus({ preventScroll: true });
  const menuOpen = () => !!containerRef.current?.querySelector('[aria-haspopup][aria-expanded="true"]');

  return (
    <div className={styles.root}>
      {/* eslint-disable jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/no-noninteractive-tabindex --
          role="application" — свой виджет холста (план, «Клавиатура»): фокус, клавиши, сброс и вставку
          файла он обрабатывает сам; jsx-a11y относит эту роль к неинтерактивным */}
      <div
        ref={containerRef}
        className={styles.canvas}
        role="application"
        tabIndex={0}
        aria-label={canvasLabel(flat.name, view, !markup)}
        aria-describedby={hintId}
        data-ready={ready ? 'true' : 'false'}
        // Открыто меню у макета — клавиши его
        onKeyDown={(e) => { if (!menuOpen()) onKeyDown(e); }}
        // Escape снимает выделение и не закрывает панель: она слушает нативно и иначе успела бы раньше React
        onKeyDownCapture={(e) => {
          if (e.key !== 'Escape' || !selected || menuOpen()) return;
          e.preventDefault();
          e.stopPropagation();
          // Кнопки у макета исчезнут вместе с выбором: фокус остается на холсте
          focusCanvas();
          onSelect(null);
        }}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        onPaste={onPaste}
        onCopy={onCopy}
      >
        <Stage
          width={vp.size.width}
          height={vp.size.height}
          scaleX={vp.zoom}
          scaleY={vp.zoom}
          x={vp.pan.x}
          y={vp.pan.y}
          draggable
          onWheel={vp.onWheel}
          onClick={onStageClick}
          onTap={onStageClick}
          onDragMove={vp.onStageDrag}
          onDragEnd={vp.onStageDrag}
        >
          <Layer listening={false}>
            {flatImg.image && (
              <KImage image={flatImg.image} x={t.px(0)} y={t.py(0)} width={t.s(flatMm.w)} height={t.s(flatMm.h)} />
            )}
            {markup && flatView && <ZoneShapes view={flatView} t={t} colors={colors} darkFabric={darkFabric} />}
            {markup && flatView && <NamedAxes view={flatView} t={t} zoom={vp.zoom} flatH={flatMm.h} colors={colors} />}
          </Layer>
          <Layer>
            {items.map(({ pl, home, at }) => home && (
              <Group key={pl.print_key} {...tilt(at, t)}>
                <PlacementNode
                  placement={shown(pl)}
                  view={home}
                  t={t}
                  zoom={vp.zoom}
                  image={images[pl.print_key]}
                  draggable={!readOnly}
                  coarse={coarse}
                  colors={colors}
                  onSelect={onSelect}
                  registerRef={registerRef}
                  onDragMove={onDragMove}
                  onDragEnd={onDragEnd}
                  sidesMarked={markup && pl.print_key === selectedKey}
                />
              </Group>
            ))}
          </Layer>
          <Layer listening={false}>
            {spots?.stem && (
              <Line points={spots.stem.flatMap((p) => [p.x / vp.zoom, p.y / vp.zoom])} stroke={ink.line} strokeWidth={1.5} strokeScaleEnabled={false} />
            )}
            {picked && (
              <Group {...tilt(pickedAt, t)}>
                {markup && pickedAt && <ZoneShapes view={selected.home} t={t} colors={colors} darkFabric={darkFabric} />}
                <Rect {...toNode(picked, t)} stroke={ink.line} strokeWidth={1} strokeScaleEnabled={false} dash={[4, 3]} />
                {markup && selected.home && (
                  <DimensionOverlay
                    view={selected.home}
                    garment={flat.garment_type}
                    placement={picked}
                    others={items.filter((x) => x !== selected && x.pl.view === selected.pl.view).map((x) => x.pl)}
                    t={t}
                    zoom={vp.zoom}
                    bounds={bounds}
                    handles={spots ? tiltedBoxes(handleBoxes(spots, coarse), pickedAt, t, vp.zoom) : NO_BOXES}
                    colors={colors}
                    darkFabric={darkFabric}
                    tilted={pickedAt}
                  />
                )}
              </Group>
            )}
            {markup && <SnapGuides guides={guides} t={t} flatMm={flatMm} colors={colors} />}
          </Layer>
        </Stage>

        {flatView && flatImg.status !== 'loading' && overlay?.({ t, zoom: vp.zoom, pan: vp.pan })}
        {spots && (
          <PrintHandles
            spots={{ at: shifted(spots.at, vp.pan) }}
            placement={selected.pl}
            geometry={geometryOf(picked)}
            coarse={coarse}
            size={vp.size}
            toMm={toOwnMm}
            centred={!!pickedAt}
            onLive={setLive}
            onCommit={onCommit}
            onRefocus={focusCanvas}
            copyMenu={copyMenu}
          />
        )}

        {notice && <p className={styles.notice}>{notice}</p>}
        {!notice && empty && (
          <p className={`${styles.empty} ${overlay ? styles.emptyLow : ''}`}>
            {readOnly ? 'На этом виде нанесений нет' : 'Перетащите логотип сюда или нажмите «Загрузить логотип»'}
          </p>
        )}
        {dropActive && <p className={styles.drop}>Отпустите, чтобы поставить логотип на&nbsp;изделие</p>}
        {markup && statusArea && statusZone && (
          <p className={styles.status}>
            {statusArea.name}: {Math.round(statusZone.zw)} × {Math.round(statusZone.zh)} мм
          </p>
        )}
      </div>
      {/* eslint-enable jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/no-noninteractive-tabindex */}

      <div className={styles.zoomBar} role="group" aria-label="Масштаб холста">
        <button type="button" className={styles.zoomBtn} onClick={() => vp.zoomBy(-1)} aria-label="Уменьшить">
          <Icon name="zoomOut" />
        </button>
        <output className={styles.zoomValue} aria-live="off">{Math.round(vp.zoom * 100)} %</output>
        <button type="button" className={styles.zoomBtn} onClick={() => vp.zoomBy(1)} aria-label="Увеличить">
          <Icon name="zoomIn" />
        </button>
        <button type="button" className={styles.zoomBtn} onClick={vp.fit} aria-label="Вписать в окно">
          <Icon name="fit" />
        </button>
      </div>

      <p id={hintId} className={styles.srOnly}>{canvasHint(readOnly)}</p>
      <p className={styles.srOnly} aria-live="polite">{spoken}</p>
    </div>
  );
}
