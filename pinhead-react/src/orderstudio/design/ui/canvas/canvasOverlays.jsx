import { Group, Line, Rect, Text } from '../konva';
import { buildDimensionLines } from '../../geometry/dimensionLines';
import { polygonToZone, rotatedAabb } from '../../geometry/coords';
import { placeBeside, placeLabel } from '../../geometry/labelPlace';
import { seamOffsets } from '../../model/offset';
import { arrowHead } from './canvasMath';

/**
 * Служебные слои холста (веха 5а, задача 6а; перенос DM `canvasOverlays.tsx`):
 * сетка 50 мм в зоне, зоны и safe-зоны, именованные оси изделия, обвязка
 * выбранного нанесения и гайды привязки. Все слои — `listening={false}`
 * у родителя: по ним не кликают.
 *
 * Отличия от DM: стрелки — `Line` + наконечник `arrowHead` (фигура `Arrow`
 * запрещена бюджетом), числа обвязки — из `buildDimensionLines` (их же берёт
 * PDF макета), цвета — из токенов (`useCanvasTheme`), обводка зон — по яркости
 * ткани (на тёмной — светлая).
 *
 * Масштаб холста — масштаб стейджа, поэтому толщина линий задаётся с
 * `strokeScaleEnabled={false}`, а подписи стоят в группе `1 / zoom`: на экране
 * они одного размера при любом приближении. Подписи обвязки не ложатся
 * на макет (`geometry/labelPlace`): плашка Ш×В — сбоку.
 */

const GRID_MM = 50;
/** Обводка зоны на тёмной ткани — контраст с тканью, а не с темой интерфейса */
const ZONE_ON_DARK = '#ffffff';
const GRID_ON_DARK = 'rgba(255,255,255,0.22)';
const GRID_ON_LIGHT = 'rgba(15,23,42,0.12)';

/** Сетка 50 мм в пределах зоны — масштаб «на глаз» */
export function GridLines({ area, t, darkFabric }) {
  const z = polygonToZone(area.polygon_mm);
  const stroke = darkFabric ? GRID_ON_DARK : GRID_ON_LIGHT;
  const lines = [];
  for (let x = Math.ceil(z.zx / GRID_MM) * GRID_MM; x <= z.zx + z.zw; x += GRID_MM) {
    lines.push(<Line key={`v${x}`} points={[t.px(x), t.py(z.zy), t.px(x), t.py(z.zy + z.zh)]} stroke={stroke} strokeWidth={1} strokeScaleEnabled={false} />);
  }
  for (let y = Math.ceil(z.zy / GRID_MM) * GRID_MM; y <= z.zy + z.zh; y += GRID_MM) {
    lines.push(<Line key={`h${y}`} points={[t.px(z.zx), t.py(y), t.px(z.zx + z.zw), t.py(y)]} stroke={stroke} strokeWidth={1} strokeScaleEnabled={false} />);
  }
  return <>{lines}</>;
}

/** Зоны вида: контур пунктиром и safe-зона (прямоугольный отступ по рамке зоны) */
export function ZoneShapes({ view, t, colors, darkFabric }) {
  const stroke = darkFabric ? ZONE_ON_DARK : colors.accent;
  return (
    <>
      {view.print_areas.map((area) => {
        const z = polygonToZone(area.polygon_mm);
        const inset = area.safe_inset_mm;
        return (
          <Group key={area.id}>
            <Line points={area.polygon_mm.flatMap(([x, y]) => [t.px(x), t.py(y)])} closed stroke={stroke} strokeWidth={1.5} strokeScaleEnabled={false} dash={[8, 6]} />
            <Rect
              x={t.px(z.zx + inset)}
              y={t.py(z.zy + inset)}
              width={Math.max(0, t.s(z.zw - 2 * inset))}
              height={Math.max(0, t.s(z.zh - 2 * inset))}
              stroke={colors.safe}
              strokeWidth={1}
              strokeScaleEnabled={false}
              dash={[4, 4]}
            />
          </Group>
        );
      })}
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

/** Короче — без наконечников: они слились бы в пятно поверх мелкого макета, экранные px */
const MIN_ARROWS_PX = 14;

/** Линия с наконечниками на обоих концах (вместо фигуры `Arrow`) */
function Measure({ from, to, t, zoom, color }) {
  const [x1, y1, x2, y2] = [t.px(from.x), t.py(from.y), t.px(to.x), t.py(to.y)];
  const tip = 5 / zoom;
  const long = Math.hypot(x2 - x1, y2 - y1) * zoom >= MIN_ARROWS_PX;
  const a = long ? arrowHead(x1, y1, x2, y2, tip, tip) : [];
  const b = long ? arrowHead(x2, y2, x1, y1, tip, tip) : [];
  return (
    <>
      <Line points={[x1, y1, x2, y2]} stroke={color} strokeWidth={1} strokeScaleEnabled={false} />
      {a.length > 0 && <Line points={a} closed fill={color} stroke={color} strokeWidth={1} strokeScaleEnabled={false} />}
      {b.length > 0 && <Line points={b} closed fill={color} stroke={color} strokeWidth={1} strokeScaleEnabled={false} />}
    </>
  );
}

const boxOf = (p) => ({ x: p.x_mm, y: p.y_mm, w: p.width_mm, h: p.height_mm });

const LABEL_H = 16;
const PLATE_H = 18;
/** Зазор плашки: ручки трансформера выступают за рамку макета на 5 px, на пальце — на 12 */
const PLATE_GAP = 14;
const LABEL_GAP = 7;

/** Куда уходит число, если его место занято макетом: в сторону своей линии */
function labelDirs(line, aabb) {
  if (line.kind === 'left') return ['left'];
  if (line.kind === 'right') return ['right'];
  if (line.kind === 'top') return ['up'];
  if (line.kind === 'bottom') return ['down'];
  if (line.kind === 'horizontal-anchor') return ['down', 'up'];
  return [line.from.y > aabb.y + aabb.h / 2 ? 'down' : 'up'];
}

/**
 * Рамки подписей обвязки в экранных px (точка стейджа × масштаб): сначала
 * плашка Ш×В сбоку от макета, затем числа — мимо макета и друг друга.
 * «0» от оси не подписывается: макет стоит по центру, это видно по линии
 */
function overlayLabels(scene, { t, zoom, pan, size, others }) {
  const rect = (b) => ({ x: t.px(b.x) * zoom, y: t.py(b.y) * zoom, w: t.s(b.w) * zoom, h: t.s(b.h) * zoom });
  const { aabb } = scene;
  const art = rect(aabb);
  const text = `${Math.round(aabb.w)}×${Math.round(aabb.h)} мм`;
  const plate = placeBeside({ w: text.length * 7 + 12, h: PLATE_H }, art, {
    obstacles: [art, ...others.map(rect)], gap: PLATE_GAP, bounds: { x: -pan.x, y: -pan.y, w: size.width, h: size.height },
  });
  const taken = [art, plate];
  const numbers = scene.lines
    .filter((l) => l.kind !== 'horizontal-anchor' || Math.round(l.value) !== 0)
    .map((l) => {
      const value = `${Math.round(l.value)}`;
      const w = Math.max(24, value.length * 7 + 8);
      const cx = t.px((l.from.x + l.to.x) / 2) * zoom;
      const cy = t.py((l.from.y + l.to.y) / 2) * zoom;
      const box = placeLabel({ x: cx - w / 2, y: cy - LABEL_H / 2, w, h: LABEL_H }, labelDirs(l, aabb), { obstacles: taken, gap: LABEL_GAP });
      taken.push(box);
      return { kind: l.kind, box, text: value };
    });
  return { plate: { box: plate, text }, numbers };
}

/**
 * Обвязка выбранного нанесения: отступы до краёв зоны, отступ от опоры
 * (горловина, пояс, верх зоны) по оси изделия и от оси до центра, размер Ш×В.
 * У верхней одежды с измеренными швами — от низа, бокового шва или молнии до края макета.
 * `others` — остальные нанесения вида: плашка размера не закрывает и их
 */
export function DimensionOverlay({ view, garment, placement: p, others, t, zoom, pan, size, colors }) {
  const box = boxOf(p);
  const area = view.print_areas.find((a) => a.id === p.area_id);
  const offsets = area && seamOffsets(view, area, rotatedAabb(box, p.rotation_deg), garment);
  const scene = buildDimensionLines(view, box, p.rotation_deg, undefined, p.area_id, offsets);
  const { zone } = scene;
  const colorOf = (l) => (l.danger ? colors.danger : l.kind.endsWith('anchor') ? colors.accent : colors.dim);
  const { plate, numbers } = overlayLabels(scene, { t, zoom, pan, size, others: others.map((o) => rotatedAabb(boxOf(o), o.rotation_deg)) });
  return (
    <>
      {scene.lines.map((l) => (l.kind === 'vertical-anchor'
        ? <Line key={l.kind} points={[t.px(l.from.x), t.py(l.from.y), t.px(l.to.x), t.py(l.to.y)]} stroke={colorOf(l)} strokeWidth={1} strokeScaleEnabled={false} dash={[5, 4]} />
        : <Measure key={l.kind} from={l.from} to={l.to} t={t} zoom={zoom} color={colorOf(l)} />))}
      <Line
        points={[t.px(scene.centerX), t.py(zone.zy), t.px(scene.centerX), t.py(zone.zy + zone.zh)]}
        stroke={colors.accent}
        strokeWidth={1}
        strokeScaleEnabled={false}
        dash={[3, 5]}
        opacity={0.7}
      />
      <Group scaleX={1 / zoom} scaleY={1 / zoom}>
        {numbers.map(({ kind, box: b, text }) => (
          <Group key={kind} x={b.x} y={b.y}>
            <Rect width={b.w} height={b.h} cornerRadius={3} fill={colors.halo} opacity={0.88} />
            <Text y={2} width={b.w} align="center" text={text} fontSize={11} fill={colorOf(scene.lines.find((l) => l.kind === kind))} />
          </Group>
        ))}
        <Group x={plate.box.x} y={plate.box.y}>
          <Rect width={plate.box.w} height={plate.box.h} cornerRadius={4} fill={colors.accent} />
          <Text y={3} width={plate.box.w} align="center" text={plate.text} fontSize={12} fontStyle="bold" fill={colors.onAccent} />
        </Group>
      </Group>
    </>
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
