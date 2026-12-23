/**
 * Измерение швов вида по контуру силуэта в браузере. Разметка — уже очищенная
 * санитайзером (`loadFlatMarkup`), в документ попадает через `DOMParser` + `importNode`,
 * невидимо и только на время измерения. Грузится по требованию: холсту нужен лишь кэш.
 */
import type { FlatView, GarmentFlat } from '../types';
import { flatImagesModule } from '../assets/imageLayer';
import { rememberSeams, seamsFrom, seamsOf, type OutlineShape, type ViewSeams } from './seams';

const STEP_MM = 2;
const SHAPES = 'path, rect, polygon, polyline, ellipse, circle';

function shapeOf(el: SVGGeometryElement, toView: DOMMatrix, scale: number): OutlineShape {
  const mm = (x: number, y: number): [number, number] => {
    const p = new DOMPoint(x, y).matrixTransform(toView);
    return [p.x * scale, p.y * scale];
  };
  const b = el.getBBox();
  const corners = [mm(b.x, b.y), mm(b.x + b.width, b.y), mm(b.x, b.y + b.height), mm(b.x + b.width, b.y + b.height)];
  const [xs, ys] = [corners.map((c) => c[0]), corners.map((c) => c[1])];
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  return {
    box: { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y },
    points: () => {
      const len = el.getTotalLength();
      const n = Math.ceil((len * scale) / STEP_MM);
      return Array.from({ length: n + 1 }, (_, i) => {
        const p = el.getPointAtLength((len * i) / Math.max(1, n));
        return mm(p.x, p.y);
      });
    },
  };
}

/** Швы вида; якоря горловины или оси нет, рисунок не читается — `null` */
export function measureSeams(markup: string, view: FlatView, flatMm: { w: number; h: number }): ViewSeams | null {
  const { neckline_point: neck, center_axis_x: axisX } = view.anchors;
  if (!neck || axisX === undefined) return null;
  const doc = new DOMParser().parseFromString(markup, 'image/svg+xml');
  if (doc.documentElement.localName !== 'svg') return null;
  const root = document.importNode(doc.documentElement, true) as unknown as SVGSVGElement;
  const host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true');
  host.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;visibility:hidden';
  host.append(root);
  document.body.append(host);
  try {
    // Не движок браузера (jsdom) или рисунок без площади — мерить нечем
    const base = root.getScreenCTM?.();
    if (!base || !(base.a * base.d)) return null;
    const inverse = base.inverse();
    const shapes = [...root.querySelectorAll<SVGGeometryElement>(SHAPES)]
      .filter((el) => !el.closest('defs, clipPath, mask') && getComputedStyle(el).fill !== 'none')
      .flatMap((el) => {
        const own = el.getScreenCTM();
        return own ? [shapeOf(el, inverse.multiply(own), view.scale_mm_per_unit)] : [];
      });
    return seamsFrom(shapes, { axisX, neckY: neck.y, w: flatMm.w, h: flatMm.h });
  } finally {
    host.remove();
  }
}

async function ensureView(view: FlatView): Promise<boolean> {
  const flat = await (await flatImagesModule.get())?.loadFlatMarkup(view);
  const seams = flat ? measureSeams(flat.markup, view, flat.flatMm) : null;
  if (seams) rememberSeams(view.svg_path, seams);
  return !!seams;
}

/** Измерить перед и спину верхней одежды, если ещё не измерены; `true` — в кэше появилось новое */
export async function ensureSeams(flat: GarmentFlat): Promise<boolean> {
  if (flat.garment_type === 'pants' || flat.garment_type === 'shopper') return false;
  const views = flat.views.filter((v) => (v.kind === 'front' || v.kind === 'back') && v.anchors.neckline_point && !seamsOf(v));
  let fresh = false;
  for (const view of views) {
    try {
      fresh = await ensureView(view) || fresh;
    } catch (e) {
      console.error('ensureSeams', view.svg_path, e);
    }
  }
  return fresh;
}
