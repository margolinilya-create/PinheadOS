import { Group, Line, Rect, Text } from '../konva';
import { rotatedAabb } from '../../geometry/coords';
import { findPrintArea } from '../../geometry/view';
import { placementDims } from '../../model/placementDims';
import { arrowHead } from './canvasMath';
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

/** Как в прототипе: у рукава на переде одно число, без «от низа рукава» — стрелка сама упирается в низ, а за краем холста текст обрезался бы */
const alongSleeve = (dims) => ({ ...dims, side: null, vertical: { ...dims.vertical, text: dims.vertical.text.replace(/ (от|за) низ.*/, '') } });
const ANYWHERE = { x: -1e6, y: -1e6, w: 2e6, h: 2e6 };
const boxOf = (p) => ({ x: p.x_mm, y: p.y_mm, w: p.width_mm, h: p.height_mm });

/**
 * Размеры выбранного нанесения: отступ по вертикали и отступ вбок — с опорой в подписи, как в панели и ТЗ, —
 * и плашка Ш×В сбоку. Край зоны виден, только когда макет за него вышел или стоит ближе безопасного отступа.
 * `tilted` — рукав на переде: виден только отступ вдоль рукава, снаружи от него, а подписи стоят ровно.
 * `others` — остальные нанесения вида, `handles` — кнопки у макета: подписи не закрывают и их
 */
export function DimensionOverlay({ view, garment, placement: p, others, t, zoom, bounds, handles, colors, darkFabric, tilted = null }) {
  const area = findPrintArea(view, p.area_id);
  const x = (mm) => t.px(mm) * zoom;
  const y = (mm) => t.py(mm) * zoom;
  const dims = placementDims(view, area, p, garment);
  const marks = layoutDimensions(tilted ? alongSleeve(dims) : dims, {
    x, y, handles,
    // Края экрана в наклонных координатах не прямые: прижимать к ним подписи нечем
    bounds: tilted ? ANYWHERE : bounds,
    outer: tilted?.outer,
    others: others.map((o) => rotatedAabb(boxOf(o), o.rotation_deg)),
  });
  const ink = inkOnFabric(darkFabric, colors.accent);
  const colorOf = { dim: ink.line, danger: colors.danger, warn: colors.guide };
  const { plate } = marks;
  const upright = (b) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2, offsetX: b.w / 2, offsetY: b.h / 2, rotation: tilted ? -tilted.deg : 0 });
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
        <Group key={key} {...upright(b)}>
          <Rect width={b.w} height={b.h} cornerRadius={4} fill={colors.halo} opacity={0.92} />
          <Text y={3} width={b.w} align="center" wrap="none" text={text} fontSize={12} fill={tone === 'dim' ? colors.text : colorOf[tone]} />
        </Group>
      ))}
      <Group {...upright(plate.box)}>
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
