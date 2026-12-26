/**
 * Раскладка размеров выбранного нанесения на холсте: где идут линии и где стоят подписи.
 * Все — в экранных px (точка стейджа × масштаб), поэтому при любом приближении размеры одного вида.
 *
 * Порядок — как в прототипе: линия отступа вынесена за край макета, к ней от опоры и от края идут
 * тонкие выносные. Вертикальный отступ — сбоку от макета, горизонтальный — под ним, а у макета,
 * отмеренного от низа, — над ним: под ним линия до низа. Подписи макетов не закрывают (`labelPlace`).
 */
import type { Bbox } from '../../geometry/coords';
import { placeBeside, placeLabel, type PushDir } from '../../geometry/labelPlace';
import type { DimTone, PlacementDims, ZoneSide } from '../../model/placementDims';

type Segment = [number, number, number, number];

export interface DimensionMarks {
  /** Размерные линии с наконечниками */
  measures: { points: Segment; tone: DimTone }[];
  /** Тонкие выносные */
  extensions: Segment[];
  /** Стороны зоны, у которых макет стоит плохо */
  edges: { points: Segment; tone: DimTone }[];
  labels: { key: string; box: Bbox; text: string; tone: DimTone }[];
  plate: { box: Bbox; text: string };
}

export interface LayoutOpts {
  /** мм → экранные px */
  x: (mm: number) => number;
  y: (mm: number) => number;
  /** Макеты вида, кроме выбранного, мм */
  others: readonly Bbox[];
  /** Видимая часть холста */
  bounds: Bbox;
  /** Кнопки у макета: рамки кружков, px. Без правки их нет */
  handles: readonly Bbox[];
  /** С какой стороны макета вести вертикальный отступ; нет — где есть место */
  outer?: 'left' | 'right';
}

const LABEL_H = 18;
const PLATE_H = 18;
const LABEL_GAP = 6;
/** Вынос размерной линии за край макета и за кнопки у него */
const ART_GAP = 14;
const HANDLE_GAP = 7;
/** Полширины линии вместе с наконечником */
const LINE_HALF = 4;
/** Выносная заходит за размерную линию */
const OVERSHOOT = 5;
/** Макет сдвинут левее оси больше чем на столько — вертикальная линия справа, со стороны центра, а не на рукаве */
const SHIFTED_MM = 5;

const labelWidth = (text: string) => Math.ceil(text.length * 6.6) + 12;
const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), Math.max(min, max));

/** Середина видимой части отрезка: опора может остаться за краем экрана */
function visibleMid(a: number, b: number, min: number, max: number): number {
  const lo = Math.max(Math.min(a, b), min);
  const hi = Math.min(Math.max(a, b), max);
  return lo < hi ? (lo + hi) / 2 : (a + b) / 2;
}

export function layoutDimensions(dims: PlacementDims, opts: LayoutOpts): DimensionMarks {
  const { x, y, bounds, handles } = opts;
  const { info: { aabb, zone, safeInsetMm }, axisX, vertical, side, problems } = dims;
  const rect = (b: Bbox): Bbox => ({ x: x(b.x), y: y(b.y), w: x(b.x + b.w) - x(b.x), h: y(b.y + b.h) - y(b.y) });
  const art = rect(aabb);
  const [right, bottom] = [art.x + art.w, art.y + art.h];
  // Кнопки выступают за рамку макета: линии идут мимо них
  const past = (reach: number[]) => Math.max(ART_GAP, Math.max(0, ...reach) + HANDLE_GAP);
  const gap = {
    left: past(handles.map((b) => art.x - b.x)),
    right: past(handles.map((b) => b.x + b.w - right)),
    top: past(handles.map((b) => art.y - b.y)),
    bottom: past(handles.map((b) => b.y + b.h - bottom)),
  };
  const taken: Bbox[] = [art, ...handles, ...opts.others.map(rect)];
  const out: DimensionMarks = { measures: [], extensions: [], edges: [], labels: [], plate: { box: art, text: '' } };
  const measure = (points: Segment, tone: DimTone) => {
    const [x1, y1, x2, y2] = points;
    out.measures.push({ points, tone });
    // Подпись и плашка не ложатся и на саму линию
    taken.push({ x: Math.min(x1, x2) - LINE_HALF, y: Math.min(y1, y2) - LINE_HALF, w: Math.abs(x2 - x1) + 2 * LINE_HALF, h: Math.abs(y2 - y1) + 2 * LINE_HALF });
  };
  const label = (key: string, text: string, tone: DimTone, box: Bbox, dirs: PushDir[]) => {
    const placed = placeLabel(box, dirs, { obstacles: taken, gap: LABEL_GAP, bounds });
    taken.push(placed);
    out.labels.push({ key, box: placed, text, tone });
  };

  // Вертикальный отступ — сбоку от макета
  const [refY, edgeY] = [y(vertical.from), y(vertical.to)];
  const fromBelow = vertical.to > aabb.y;
  const vw = labelWidth(vertical.text);
  const fitsRight = right + gap.right + LABEL_GAP + vw <= bounds.x + bounds.w;
  const fitsLeft = art.x - gap.left - LABEL_GAP - vw >= bounds.x;
  const wantRight = aabb.x + aabb.w / 2 - axisX < -SHIFTED_MM;
  const onRight = opts.outer ? opts.outer === 'right' : wantRight ? fitsRight || !fitsLeft : fitsRight && !fitsLeft;
  const lineX = onRight ? right + gap.right : art.x - gap.left;
  const tipX = lineX + (onRight ? OVERSHOOT : -OVERSHOOT);
  const nearX = onRight ? right : art.x;
  // Опора внутри макета (он выше горловины или ниже низа) — выносная от его края, а не поперек рисунка
  const refInside = refY > art.y && refY < bottom;
  out.extensions.push([refInside ? nearX : x(axisX), refY, tipX, refY], [nearX, edgeY, tipX, edgeY]);
  measure([lineX, refY, lineX, edgeY], vertical.tone);
  const vMid = visibleMid(refY, edgeY, bounds.y, bounds.y + bounds.h);
  label('vertical', vertical.text, vertical.tone, {
    x: onRight ? lineX + LABEL_GAP : lineX - LABEL_GAP - vw, y: vMid - LABEL_H / 2, w: vw, h: LABEL_H,
  }, [onRight ? 'right' : 'left', fromBelow ? 'down' : 'up']);

  // Отступ вбок — под макетом или над ним, за кнопками
  const dir = fromBelow ? -1 : 1;
  const lineY = fromBelow ? art.y - gap.top : bottom + gap.bottom;
  const nearY = fromBelow ? art.y : bottom;
  const labelY = lineY + dir * (LABEL_GAP + LABEL_H / 2) - LABEL_H / 2;
  const sideLabel = (text: string, tone: DimTone, cx: number, top: number) => {
    const w = labelWidth(text);
    label('side', text, tone, { x: clamp(cx - w / 2, bounds.x, bounds.x + bounds.w - w), y: top, w, h: LABEL_H }, [fromBelow ? 'up' : 'down']);
  };
  if (side === 'centered') {
    // Над макетом на оси стоит кнопка поворота: выносная начинается за ней
    const from = fromBelow && handles.length ? lineY + HANDLE_GAP : nearY;
    out.extensions.push([x(axisX), from, x(axisX), lineY]);
    sideLabel('по центру', 'dim', x(axisX), fromBelow ? lineY - LABEL_H : lineY);
  } else if (side) {
    const [refX, edgeX] = [x(side.from), x(side.to)];
    const inside = refX > art.x && refX < right;
    out.extensions.push(
      [refX, inside ? nearY : art.y + art.h / 2, refX, lineY + dir * OVERSHOOT],
      [edgeX, nearY, edgeX, lineY + dir * OVERSHOOT],
    );
    measure([refX, lineY, edgeX, lineY], side.tone);
    sideLabel(side.text, side.tone, visibleMid(refX, edgeX, bounds.x, bounds.x + bounds.w), labelY);
  }

  const size = `${Math.round(aabb.w)}×${Math.round(aabb.h)} мм`;
  const plate = placeBeside({ w: size.length * 7 + 12, h: PLATE_H }, art, { obstacles: taken, gap: 14, bounds });
  taken.push(plate);
  out.plate = { box: plate, text: size };

  // Край зоны: вышли — сама сторона, близко — граница безопасного отступа у этой стороны
  for (const p of problems) {
    const inset = p.out ? 0 : safeInsetMm;
    const z = rect({ x: zone.zx + inset, y: zone.zy + inset, w: Math.max(0, zone.zw - 2 * inset), h: Math.max(0, zone.zh - 2 * inset) });
    const [zr, zb] = [z.x + z.w, z.y + z.h];
    const tone: DimTone = p.out ? 'danger' : 'warn';
    const w = labelWidth(p.text ?? '');
    const midX = art.x + art.w / 2 - w / 2;
    const midY = art.y + art.h / 2 - LABEL_H / 2;
    const at: Record<ZoneSide, { points: Segment; box: Bbox; dirs: PushDir[] }> = {
      left: { points: [z.x, z.y, z.x, zb], box: { x: art.x - 14 - w, y: midY, w, h: LABEL_H }, dirs: ['down', 'up', 'left'] },
      right: { points: [zr, z.y, zr, zb], box: { x: right + 14, y: midY, w, h: LABEL_H }, dirs: ['down', 'up', 'right'] },
      top: { points: [z.x, z.y, zr, z.y], box: { x: midX, y: art.y - 14 - LABEL_H, w, h: LABEL_H }, dirs: ['up', 'right', 'left'] },
      bottom: { points: [z.x, zb, zr, zb], box: { x: midX, y: bottom + 14, w, h: LABEL_H }, dirs: ['down', 'right', 'left'] },
    };
    const { points, box, dirs } = at[p.side];
    out.edges.push({ points, tone });
    if (p.text) label(`zone-${p.side}`, p.text, tone, box, dirs);
  }
  return out;
}
