/**
 * Иконки редактора флэта (веха 5б, задача 7) — свой набор `admin/flats`, а не
 * `design/ui/designIcons`.
 *
 * Зачем отдельно: модуль, который статически импортируют и холст «Дизайн»,
 * и ленивый редактор флэта, Rollup выносит в общий чанк, а граф холста
 * считает его целиком и сжатым отдельно (бюджет холста ≤ 100 000 Б gzip,
 * план 5б, «Риски и откат»: `admin/flats` берёт у дизайна только `konva.ts`,
 * `flatVersion`, `resolveFlat`, прочее — свои модули). Общая `DesignIcon`
 * с иконками редактора стоила холсту ≈ 0,5 кБ.
 *
 * Формат и стиль — как у `design/ui/designIcons.ts`: один стиль с ERP `icons.js`
 * (12.12). `plus`, `trash`, `arrowUp`, `arrowDown`, `close` (= ERP `x`), `warning`
 * (= ERP `alert`) — копии рисунка ERP (сторож `src/styles/iconSets.test.ts`);
 * общие с холстом имена сверяет `FlatIcon.test.jsx`.
 */
import type { IconShape } from '../../design/ui/designIcons';

const p = (d: string): IconShape => ({ t: 'path', d });
const c = (cx: number, cy: number, r: number): IconShape => ({ t: 'circle', cx, cy, r });
const r = (x: number, y: number, width: number, height: number, rx: number): IconShape => ({ t: 'rect', x, y, width, height, rx });

export const FLAT_ICONS = {
  plus: [p('M12 5v14'), p('M5 12h14')],
  trash: [
    p('M4 7h16'),
    p('M9 7V4.5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1V7'),
    p('M6.5 7l1 13a1 1 0 0 0 1 1h7a1 1 0 0 0 1-1l1-13'),
  ],
  arrowUp: [p('M12 20V5'), p('M6 11l6-6 6 6')],
  arrowDown: [p('M12 4v15'), p('M6 13l6 6 6-6')],
  /** Якорь вида: кольцо, стержень, перекладина и дуга */
  anchor: [c(12, 5.5, 2.5), p('M12 8v12.5'), p('M8.5 11h7'), p('M4 12.5a8 8 0 0 0 16 0')],
  /** Масштаб вида: линейка с делениями через одно длинное */
  ruler: [r(2.5, 8, 19, 8, 1.5), p('M6.5 8v2.5'), p('M10.5 8v4'), p('M14.5 8v2.5'), p('M18.5 8v4')],
  close: [p('M6 6l12 12'), p('M18 6 6 18')],
  warning: [
    p('M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z'),
    p('M12 9.5V14'),
    p('M12 17.4h.01'),
  ],
} satisfies Record<string, IconShape[]>;

export type FlatIconName = keyof typeof FLAT_ICONS;

export const FLAT_ICON_NAMES = Object.keys(FLAT_ICONS) as FlatIconName[];
