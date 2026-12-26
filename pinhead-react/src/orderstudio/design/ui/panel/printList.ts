/**
 * Лёгкие операции со списком нанесений (веха 5в, Э2): их читает чанк холста
 * (`useDesignTab`, `ViewTabs`), поэтому они отдельно от `panelOps` — тот
 * со всей геометрией панели статически уходил в чанк холста ради двух функций
 * (потолок 100 кБ gzip). `panelOps` их реэкспортирует.
 */
import type { SalesPrint } from '../../../model/types';
import type { DesignView, Placement } from '../../types';
import { shownOn } from '../../geometry/sleeveOnFront';
import { placementOf, type PlaceCtx } from '../../model/layout';

/** Поля строки нанесения (техника, Pantone, цвета…) — без геометрии */
export function patchPrint(prints: SalesPrint[], key: string, patch: Partial<SalesPrint>): SalesPrint[] | null {
  const i = prints.findIndex((p) => p.key === key);
  if (i < 0) return null;
  const cur = prints[i];
  const changed = Object.entries(patch).some(([k, v]) => cur[k as keyof SalesPrint] !== v);
  return changed ? prints.map((p, j) => (j === i ? { ...p, ...patch } : p)) : null;
}

export interface PlacedEntry { print: SalesPrint; index: number; pl: Placement }

function placedWhere(prints: SalesPrint[], { flat }: Pick<PlaceCtx, 'flat'>, ok: (pl: Placement) => boolean): PlacedEntry[] {
  return prints.flatMap((print, index) => {
    const pl = placementOf(print, flat);
    return pl && ok(pl) ? [{ print, index, pl }] : [];
  });
}

/** Нанесения самого вида — в порядке позиции */
export const viewPlacements = (prints: SalesPrint[], ctx: Pick<PlaceCtx, 'flat'>, view: DesignView): PlacedEntry[] =>
  placedWhere(prints, ctx, (pl) => pl.view === view);

/** Все, что видно и правится на этом виде: на переде — и макеты рукавов */
export const shownPlacements = (prints: SalesPrint[], ctx: Pick<PlaceCtx, 'flat'>, view: DesignView): PlacedEntry[] =>
  placedWhere(prints, ctx, (pl) => shownOn(ctx.flat, pl.view, view));

