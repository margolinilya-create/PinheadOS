/**
 * Вьюпорт холста (веха 5а, задача 6а; вынесено из DM `EditorCanvas.tsx` —
 * файл резался по правилу ≤ 500 строк): размер стейджа по контейнеру,
 * развёртка мм → px, экранный зум и панорама.
 *
 * Зум и панорама — в сторе дизайна (`zoom`, `pan`): их сбрасывает смена
 * позиции, а кнопки масштаба могут стоять и в шапке холста (задача 6б).
 * Метрика мм от них не зависит (`makeTransform` — только размер и флэт).
 *
 * Колесо над холстом масштабирует к курсору, страница под ним не листается.
 * Сдвиг меньше щелчка колеса (трекпад) — соразмерный шаг; щипок трекпада
 * (браузер шлёт его как Ctrl+колесо с мелкими сдвигами) — полный. Без `ResizeObserver` (jsdom) — размер по умолчанию.
 */
import { useCallback, useEffect, useMemo, useState, type RefObject } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useDesignStore } from '../../store/useDesignStore';
import { clampZoom, clientToMm, makeTransform, zoomAround, type MmPoint, type Point, type Size, type Transform } from './canvasMath';

export const DEFAULT_STAGE: Size = { width: 800, height: 640 };
/** Шаг кнопок и клавиш масштаба */
export const ZOOM_STEP = 1.2;
/** Шаг колеса */
export const WHEEL_STEP = 1.08;
/** Сдвиг одного щелчка колеса, px; Firefox считает строками */
const WHEEL_NOTCH = 100;
const LINE_PX = 33;

function wheelFactor(e: WheelLike['evt']): number {
  if (!e.deltaY) return 1;
  const px = e.deltaMode === 1 ? e.deltaY * LINE_PX : e.deltaY;
  const notches = e.ctrlKey || e.metaKey ? Math.sign(px) : Math.max(-1, Math.min(1, px / WHEEL_NOTCH));
  return WHEEL_STEP ** -notches;
}

/** Событие колеса konva в той мере, в какой его читает вьюпорт */
export interface WheelLike {
  evt: Pick<WheelEvent, 'ctrlKey' | 'metaKey' | 'deltaY' | 'preventDefault'> & Partial<Pick<WheelEvent, 'deltaMode'>>;
  target: { getStage: () => { getPointerPosition: () => Point | null } | null };
}

/** Перетаскивание на стейдже: панорама — только если тащили сам стейдж */
export interface DragEndLike {
  target: { x: () => number; y: () => number; getStage: () => unknown };
}

export interface Viewport {
  size: Size;
  t: Transform;
  zoom: number;
  pan: Point;
  onWheel: (e: WheelLike) => void;
  zoomBy: (dir: 1 | -1) => void;
  fit: () => void;
  /** Фон тянут: кнопки у макета стоят поверх стейджа и должны идти вместе с ним */
  onStageDrag: (e: DragEndLike) => void;
  /** Точка экрана → мм флэта; контейнера нет — `null` */
  toMm: (clientX: number, clientY: number) => MmPoint | null;
}

function useContainerSize(ref: RefObject<HTMLElement | null>): Size {
  const [size, setSize] = useState<Size>(DEFAULT_STAGE);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    // Нулевой размер (скрытый контейнер) не берём: флэт «уехал» бы делением на ~0
    const measure = () => {
      const { clientWidth: width, clientHeight: height } = el;
      if (width > 0 && height > 0) setSize((s) => (s.width === width && s.height === height ? s : { width, height }));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return size;
}

export function useCanvasViewport(containerRef: RefObject<HTMLElement | null>, flatMm: { w: number; h: number }): Viewport {
  const size = useContainerSize(containerRef);
  const { zoom, pan, setZoom, setPan } = useDesignStore(useShallow((s) => ({
    zoom: s.zoom, pan: s.pan, setZoom: s.setZoom, setPan: s.setPan,
  })));
  const t = useMemo(() => makeTransform(size, flatMm), [size, flatMm]);

  // Свежие значения стора: события колеса приходят чаще перерисовок
  const scaleAt = useCallback((factor: number, at: Point) => {
    const now = useDesignStore.getState();
    const z = clampZoom(now.zoom * factor);
    if (z === now.zoom) return;
    setPan(zoomAround(at, now.zoom, z, now.pan));
    setZoom(z);
  }, [setPan, setZoom]);

  const onWheel = useCallback((e: WheelLike) => {
    e.evt.preventDefault();
    const pointer = e.target.getStage()?.getPointerPosition();
    if (pointer) scaleAt(wheelFactor(e.evt), pointer);
  }, [scaleAt]);

  const zoomBy = useCallback((dir: 1 | -1) => {
    scaleAt(ZOOM_STEP ** dir, { x: size.width / 2, y: size.height / 2 });
  }, [scaleAt, size]);

  const fit = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, [setZoom, setPan]);

  const onStageDrag = useCallback((e: DragEndLike) => {
    if (e.target === e.target.getStage()) setPan({ x: e.target.x(), y: e.target.y() });
  }, [setPan]);

  const toMm = useCallback((clientX: number, clientY: number) => {
    const el = containerRef.current;
    if (!el) return null;
    return clientToMm({ x: clientX, y: clientY }, el.getBoundingClientRect(), pan, zoom, t);
  }, [containerRef, pan, zoom, t]);

  return { size, t, zoom, pan, onWheel, zoomBy, fit, onStageDrag, toMm };
}
