/** Швы тестового флэта в кэш: корпус на 200 мм в обе стороны от оси вида, низ — 600 мм под горловиной */
import { rememberSeams, type ViewSeams } from './geometry/seams';
import type { GarmentFlat } from './types';

export function rememberTestSeams(flat: GarmentFlat, patch: Partial<ViewSeams> = {}): void {
  for (const v of flat.views) {
    const axis = v.anchors.center_axis_x;
    const neck = v.anchors.neckline_point?.y;
    if (axis === undefined || neck === undefined) continue;
    const ys = Array.from({ length: 351 }, (_, i) => i * 2);
    rememberSeams(v.svg_path, {
      hemY: neck + 600, zip: false, placket: null,
      sides: ys.flatMap((y): [number, number][] => [[axis - 200, y], [axis + 200, y]]),
      ...patch,
    });
  }
}
