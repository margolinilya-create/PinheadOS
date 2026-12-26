import { useCallback, useMemo } from 'react';
import { Group, Image as KImage, Rect, Text } from '../konva';
import { placementInfo } from '../../geometry/view';
import { toNode } from './canvasMath';

/**
 * Нанесение на холсте (веха 5а, задача 6а; перенос DM `PlacementNode.tsx`).
 *
 * - Центр-ориджин (`toNode`): поворот и отражение — вокруг центра нанесения.
 * - Картинка обрезана по рамке зоны (что вне зоны — не печатается); вышло за
 *   зону — зона подсвечивается пунктиром цвета ошибки. У выбранного в разметке
 *   (`sidesMarked`) вместо всей зоны отмечена только проблемная сторона (`DimensionOverlay`).
 * - Картинка ещё не пришла (или не вышла — тост уже показан) — пунктирная
 *   рамка того же размера: нанесение видно и выбирается.
 * - Файла еще нет (`artwork_path` пуст) — рамка цвета предупреждения и подпись «нет макета».
 * - Рамка и кнопки выбранного — не здесь, а поверх всех макетов (`EditorCanvas`).
 * - Выбор — по нажатию и касанию, и в режиме «только чтение» (обвязка
 *   смотрится, правки нет); перетаскивание — только при `draggable`.
 * - На пальце (`coarse`) зона попадания толще на `hitStrokeWidth`.
 *
 * Узел konva регистрируется в `registerRef(ключ, узел)`: после
 * правки его состояние сверяется с пропсами (`EditorCanvas`).
 */
const STUB_LABEL = { text: 'нет макета', w: 76, h: 20 };

export function PlacementNode({
  placement: p, view, t, zoom = 1, image, draggable, coarse, colors,
  onSelect, registerRef, onDragMove, onDragEnd, sidesMarked,
}) {
  const info = useMemo(
    () => placementInfo(view, { x: p.x_mm, y: p.y_mm, w: p.width_mm, h: p.height_mm }, p.rotation_deg, undefined, p.area_id),
    [view, p.x_mm, p.y_mm, p.width_mm, p.height_mm, p.rotation_deg, p.area_id],
  );
  const { zone } = info;
  const node = toNode(p, t);
  const key = p.print_key;
  const stub = !p.artwork_path;
  // Подпись одного размера при любом масштабе; в мелкую рамку не влезает — ее не видно
  const labelled = stub && node.width * zoom > STUB_LABEL.w && node.height * zoom > STUB_LABEL.h;
  const select = () => onSelect(key);
  // Ref-колбэк стабилен на ключ: новый на каждом рендере дёргал бы ref null → узел
  const ref = useCallback((n) => registerRef(key, n), [registerRef, key]);

  return (
    <>
      <Group clipX={t.px(zone.zx)} clipY={t.py(zone.zy)} clipWidth={t.s(zone.zw)} clipHeight={t.s(zone.zh)}>
        <KImage
          ref={ref}
          name={p.print_key}
          image={image ?? undefined}
          {...node}
          draggable={draggable}
          stroke={image ? undefined : stub ? colors.guide : colors.dim}
          strokeWidth={image ? 0 : 1.5}
          strokeScaleEnabled={false}
          dash={[4, 4]}
          hitStrokeWidth={coarse ? 24 : 'auto'}
          onMouseDown={select}
          onTap={select}
          onDragMove={(e) => onDragMove(p, e.target)}
          onDragEnd={(e) => onDragEnd(p, e.target)}
        />
        {labelled && (
          <Group x={node.x} y={node.y} rotation={node.rotation} scaleX={1 / zoom} scaleY={1 / zoom} listening={false}>
            <Rect x={-STUB_LABEL.w / 2} y={-STUB_LABEL.h / 2} width={STUB_LABEL.w} height={STUB_LABEL.h} cornerRadius={4} fill={colors.halo} opacity={0.92} />
            <Text x={-STUB_LABEL.w / 2} y={-6} width={STUB_LABEL.w} align="center" wrap="none" text={STUB_LABEL.text} fontSize={12} fill={colors.text} />
          </Group>
        )}
      </Group>
      {info.check.out_of_zone && !sidesMarked && (
        <Rect
          x={t.px(zone.zx)}
          y={t.py(zone.zy)}
          width={t.s(zone.zw)}
          height={t.s(zone.zh)}
          stroke={colors.danger}
          strokeWidth={2}
          strokeScaleEnabled={false}
          dash={[6, 4]}
          listening={false}
        />
      )}
    </>
  );
}
