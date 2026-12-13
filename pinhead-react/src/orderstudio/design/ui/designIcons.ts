/**
 * Иконки вкладки «Дизайн» — свой набор Order (веха 5а, план, решение 9).
 *
 * Из ERP в `design/**` — ни одного импорта, даже разрешённых Order примитивов
 * `Icon`/`icons` (ERP заморожен, а их импорт сдвинул бы разрезку чанков
 * оболочки ERP — бюджет). Формат форм тот же, что у ERP `icons.js`:
 * `{ t, ...attrs }`, сетка 24×24, обводка `currentColor`, без заливки; рисует
 * `DesignIcon.jsx`. Здесь только данные — файл не попадает под правило
 * react-refresh «из файла компонента — только компоненты».
 *
 * ОДИН СТИЛЬ С ERP (12.12). Эталон — `erp/components/icons.js`: поле 3,5…20,5,
 * скругления 1,5–2, простые формы без лишних штрихов. Иконка с тем же смыслом,
 * что в ERP, — копия её рисунка (`undo`, `download`, шевроны; `close` = ERP `x`,
 * `warning` = ERP `alert`); копию сверяет сторож `src/styles/iconSets.test.ts`.
 * Своих форм ERP нет — они нарисованы по тем же правилам и читаются на 16 px:
 * у отражений три штриха оси вместо четырёх, у слоёв два слоя вместо трёх.
 */

export interface IconShape {
  t: 'path' | 'circle' | 'rect';
  [attr: string]: string | number;
}

const p = (d: string): IconShape => ({ t: 'path', d });
const c = (cx: number, cy: number, r: number): IconShape => ({ t: 'circle', cx, cy, r });
const r = (x: number, y: number, width: number, height: number, rx: number): IconShape => ({ t: 'rect', x, y, width, height, rx });

export const DESIGN_ICONS = {
  /* ── Файл и вывод ── */
  upload: [p('M12 15V4'), p('M7.5 8.5 12 4l4.5 4.5'), p('M4 20h16')],
  download: [p('M12 3v11'), p('M7.5 10l4.5 4.5L16.5 10'), p('M4 20h16')],

  /* ── История ── */
  undo: [p('M3 10h11.5a4.5 4.5 0 1 1 0 9H9'), p('M7 6l-4 4 4 4')],
  redo: [p('M21 10H9.5a4.5 4.5 0 1 0 0 9H15'), p('M17 6l4 4-4 4')],

  /* ── Геометрия нанесения ── */
  flipH: [p('M3.5 7l5 5-5 5z'), p('M20.5 7l-5 5 5 5z'), p('M12 3v4'), p('M12 10v4'), p('M12 17v4')],
  flipV: [p('M7 3.5l5 5 5-5z'), p('M7 20.5l5-5 5 5z'), p('M3 12h4'), p('M10 12h4'), p('M17 12h4')],
  rotateCw: [p('M20.5 12A8.5 8.5 0 1 1 18 6l2.5 2.5'), p('M20.5 4v4.5H16')],
  rotateCcw: [p('M3.5 12A8.5 8.5 0 1 0 6 6L3.5 8.5'), p('M3.5 4v4.5H8')],
  lock: [r(4.5, 10.5, 15, 10.5, 2), p('M8 10.5v-3a4 4 0 0 1 8 0v3')],
  unlock: [r(4.5, 10.5, 15, 10.5, 2), p('M8 10.5v-3a4 4 0 0 1 7.8-1.2')],

  /* ── Слои ── */
  layers: [p('M12 3.5 20.5 8 12 12.5 3.5 8z'), p('M3.5 12.5 12 17l8.5-4.5')],
  copy: [
    r(8.5, 8.5, 12, 12, 2),
    p('M15.5 5.5V5A1.5 1.5 0 0 0 14 3.5H5A1.5 1.5 0 0 0 3.5 5v9A1.5 1.5 0 0 0 5 15.5h.5'),
  ],
  chevronUp: [p('M5 15l7-7 7 7')],
  chevronDown: [p('M5 9l7 7 7-7')],
  /** «Снять с изделия» — нанесение уходит с холста, строка остаётся */
  eyeOff: [
    p('M9.9 5.8a8.9 8.9 0 0 1 2.1-.3c6 0 9.5 6.5 9.5 6.5a16 16 0 0 1-2.2 3'),
    p('M6.6 6.6C3.9 8.4 2.5 12 2.5 12s3.5 6.5 9.5 6.5a9 9 0 0 0 5.4-1.8'),
    p('M9.9 9.9a3 3 0 0 0 4.2 4.2'),
    p('M3.5 3.5l17 17'),
  ],
  close: [p('M6 6l12 12'), p('M18 6 6 18')],

  /* ── Масштаб ── */
  zoomIn: [c(11, 11, 6.5), p('M16 16l4.5 4.5'), p('M11 8.5v5'), p('M8.5 11h5')],
  zoomOut: [c(11, 11, 6.5), p('M16 16l4.5 4.5'), p('M8.5 11h5')],
  fit: [
    p('M8.5 3.5H5A1.5 1.5 0 0 0 3.5 5v3.5'),
    p('M20.5 8.5V5A1.5 1.5 0 0 0 19 3.5h-3.5'),
    p('M3.5 15.5V19A1.5 1.5 0 0 0 5 20.5h3.5'),
    p('M15.5 20.5H19a1.5 1.5 0 0 0 1.5-1.5v-3.5'),
  ],

  /* ── Состояния ── */
  warning: [
    p('M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z'),
    p('M12 9.5V14'),
    p('M12 17.4h.01'),
  ],
} satisfies Record<string, IconShape[]>;

export type DesignIconName = keyof typeof DESIGN_ICONS;

export const DESIGN_ICON_NAMES = Object.keys(DESIGN_ICONS) as DesignIconName[];
