import { Group, Line, Rect, Text } from '../konva';
import { rotatedAabb } from '../../geometry/coords';
import { findPrintArea } from '../../geometry/view';
import { placementDims } from '../../model/placementDims';
import { ROTATE_OFFSET, arrowHead } from './canvasMath';
import { layoutDimensions } from './dimensionLayout';
import { inkOnFabric } from './useCanvasTheme';

/**
 * Служебные слои холста (веха 5а, задача 6а; перенос DM `canvasOverlays.tsx`):
 * зоны, именованные оси изделия, размеры выбранного нанесения и гайды привязки.
 * Все слои — `listening={false}` у родителя: по ним не кликают.
 *
 * Отличия от DM: сетки нет; стрелки — `Line` + наконечник `arrowHead` (фигура `Arrow`
 * запрещена бюджетом), цвета — из токенов (`useCanvasTheme`), обводка зон — по яркости
 * ткани (на тёмной — светлая).
 *
 * Масштаб холста — масштаб стейджа, поэтому толщина линий задаётся с
 * `strokeScaleEnabled={false}`, а размеры стоят в группе `1 / zoom` и считаются
 * в экранных px (`dimensionLayout`): они одного вида при любом приближении.
 */

/** Зоны вида: спокойный контур пунктиром. Безопасный отступ не рисуется, пока макет к краю не подошел (`DimensionOverlay`) */
export function ZoneShapes({ view, t, colors, darkFabric }) {
  const stroke = inkOnFabric(darkFabric, colors.accent).line;
  return (
    <>
      {view.print_areas.map((area) => (
        <Line key={area.id} points={area.polygon_mm.flatMap(([x, y]) => [t.px(x), t.py(y)])} closed stroke={stroke} strokeWidth={1} strokeScaleEnabled={false} dash={[5, 6]} opacity={0.6} />
      ))}
    </>
  );
}

/** Именованные вертикальные оси (выточки, рельефы): пунктир и подпись */
export function NamedAxes({ view, t, zoom, flatH, colors }) {
  return (
    <>
      {(view.anchors.axes ?? []).map((a) => (
        <Group key={a.id}>
          <Line points={[t.px(a.x), t.py(0), t.px(a.x), t.py(flatH)]} stroke={colors.axis} strokeWidth={0.8} strokeScaleEnabled={false} dash={[6, 6]} opacity={0.7} />
          <Text x={t.px(a.x) + 3 / zoom} y={t.py(0) + 4 / zoom} scaleX={1 / zoom} scaleY={1 / zoom} text={a.name} fontSize={11} fill={colors.axis} />
        </Group>
      ))}
    </>
  );
}

/** Короче — без наконечников: они слились бы в пятно у мелкого макета, экранные px */
const MIN_ARROWS_PX = 14;
const TIP = 5;
/** Полосы кнопок поверх холста сверху и снизу: подпись под ними не видно */
const BARS_PX = 56;

/** Подложка в тон ткани: линия видна и там, где выходит за край изделия */
const Halo = ({ points, color }) => <Line points={points} stroke={color} strokeWidth={3} opacity={0.7} />;

/** Размерная линия с наконечниками на обоих концах (вместо фигуры `Arrow`) */
function Measure({ points, color, halo }) {
  const [x1, y1, x2, y2] = points;
  const long = Math.hypot(x2 - x1, y2 - y1) >= MIN_ARROWS_PX;
  const heads = long ? [arrowHead(x1, y1, x2, y2, TIP, TIP), arrowHead(x2, y2, x1, y1, TIP, TIP)] : [];
  return (
    <>
      <Halo points={points} color={halo} />
      <Line points={points} stroke={color} strokeWidth={1} />
      {heads.map((head, i) => <Line key={i} points={head} closed fill={color} stroke={color} strokeWidth={1} />)}
    </>
  );
}

const boxOf = (p) => ({ x: p.x_mm, y: p.y_mm, w: p.width_mm, h: p.height_mm });

/** Ручка поворота: над верхней стороной макета, вместе с ним повернута */
function rotateHandleOf(p, { x, y, coarse }) {
  const a = (p.rotation_deg * Math.PI) / 180;
  const up = (y(p.height_mm) - y(0)) / 2 + (coarse ? ROTATE_OFFSET.coarse : ROTATE_OFFSET.fine);
  return { x: x(p.x_mm + p.width_mm / 2) + Math.sin(a) * up, y: y(p.y_mm + p.height_mm / 2) - Math.cos(a) * up };
}

/**
 * Размеры выбранного нанесения: отступ по вертикали и отступ вбок — с опорой в подписи, как в панели и ТЗ, —
 * и плашка Ш×В сбоку. Край зоны виден, только когда макет за него вышел или стоит ближе безопасного отступа.
 * `others` — остальные нанесения вида: подписи не закрывают и их
 */
export function DimensionOverlay({ view, garment, placement: p, others, t, zoom, pan, size, colors, darkFabric, coarse, readOnly }) {
  const area = findPrintArea(view, p.area_id);
  const x = (mm) => t.px(mm) * zoom;
  const y = (mm) => t.py(mm) * zoom;
  const marks = layoutDimensions(placementDims(view, area, p, garment), {
    x, y, coarse,
    others: others.map((o) => rotatedAabb(boxOf(o), o.rotation_deg)),
    bounds: { x: -pan.x, y: -pan.y + BARS_PX, w: size.width, h: Math.max(0, size.height - 2 * BARS_PX) },
    rotateHandle: readOnly ? null : rotateHandleOf(p, { x, y, coarse }),
  });
  const ink = inkOnFabric(darkFabric, colors.accent);
  const colorOf = { dim: ink.line, danger: colors.danger, warn: colors.guide };
  const { plate } = marks;
  return (
    <Group scaleX={1 / zoom} scaleY={1 / zoom}>
      {marks.edges.map(({ points, tone }) => (
        <Line key={points.join()} points={points} stroke={colorOf[tone]} strokeWidth={2} dash={[6, 4]} />
      ))}
      {marks.extensions.map((points, i) => (
        <Group key={i}>
          <Halo points={points} color={ink.halo} />
          <Line points={points} stroke={ink.line} strokeWidth={1} dash={[3, 3]} />
        </Group>
      ))}
      {marks.measures.map(({ points, tone }, i) => <Measure key={i} points={points} color={colorOf[tone]} halo={ink.halo} />)}
      {marks.labels.map(({ key, box: b, text, tone }) => (
        <Group key={key} x={b.x} y={b.y}>
          <Rect width={b.w} height={b.h} cornerRadius={4} fill={colors.halo} opacity={0.92} />
          <Text y={3} width={b.w} align="center" wrap="none" text={text} fontSize={12} fill={tone === 'dim' ? colors.text : colorOf[tone]} />
        </Group>
      ))}
      <Group x={plate.box.x} y={plate.box.y}>
        <Rect width={plate.box.w} height={plate.box.h} cornerRadius={4} fill={colors.accent} />
        <Text y={3} width={plate.box.w} align="center" wrap="none" text={plate.text} fontSize={12} fontStyle="bold" fill={colors.onAccent} />
      </Group>
    </Group>
  );
}

/** Гайды выравнивания при перетаскивании (мм-координаты линий) */
export function SnapGuides({ guides, t, flatMm, colors }) {
  if (!guides) return null;
  return (
    <>
      {guides.x !== undefined && (
        <Line points={[t.px(guides.x), t.py(0), t.px(guides.x), t.py(flatMm.h)]} stroke={colors.guide} strokeWidth={1} strokeScaleEnabled={false} dash={[4, 4]} />
      )}
      {guides.y !== undefined && (
        <Line points={[t.px(0), t.py(guides.y), t.px(flatMm.w), t.py(guides.y)]} stroke={colors.guide} strokeWidth={1} strokeScaleEnabled={false} dash={[4, 4]} />
      )}
    </>
  );
}
