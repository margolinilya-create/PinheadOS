/**
 * Места изделия, как в прототипе: грудь, левая грудь, правый и левый рукав, спина, затем служебные.
 *
 * Место — зона вида. «Левая грудь» — место внутри зоны груди: в справочнике зон, в цене и в ТЗ это по-прежнему
 * «Грудь (перед)», поэтому, чье нанесение, решает само положение макета. Рукав есть только там, где у силуэта
 * есть его чертеж.
 */
import type { SalesItem, SalesPrint } from '../../../model/types';
import type { Textile } from '../../../model/garmentTextile';
import type { getEffectiveRules } from '../../../../utils/skuRules';
import type { DesignView, FlatView, GarmentFlat, Placement, PrintArea } from '../../types';
import { VIEW_LABELS } from '../../catalog/flatLabels';
import { rotatedAabb } from '../../geometry/coords';
import { viewFor } from '../../geometry/sleeveOnFront';
import { placementOf, zoneNameOf, type PlaceCtx } from '../../model/layout';
import { defaultMethod } from '../../../model/printMethods';
import { useDesignStore } from '../../store/useDesignStore';
import { placeStub } from '../panel/placeStub';

/** То, что места читают из `useDesignTab` */
export interface PlacesTab {
  flat: GarmentFlat;
  ctx: PlaceCtx & { areaAllowed?: ((area: PrintArea) => boolean) | null };
  views: DesignView[];
  view: DesignView;
  selectedKey: string | null;
  addBlocked: boolean;
  category: string;
  rules: ReturnType<typeof getEffectiveRules> | null;
  textile: Textile;
}

export interface Place {
  id: string;
  view: DesignView;
  area: PrintArea;
  name: string;
  /** Место внутри зоны; нет — вся зона */
  preset?: 'left-chest';
  /** Нанесения места, верхнее — последнее */
  keys: string[];
}

export const LEFT_CHEST = 'Левая грудь';
/** Ниже от горловины — это уже живот, а не левая грудь */
const LEFT_CHEST_MAX_DOWN_MM = 200;

/** Порядок мест: правый рукав на рисунке слева, поэтому он раньше левого */
const ORDER: readonly DesignView[] = ['front', 'sleeve_right', 'sleeve_left', 'back', 'hood', 'pocket'];

const hasLeftChest = (view: FlatView, area: PrintArea) => view.kind === 'front' && area.zone_id === 'front' && !!view.anchors.neckline_point;

/** Макет целиком на левой половине груди. Она у владельца изделия слева, на рисунке — справа от оси */
export function onLeftChest(view: FlatView, area: PrintArea, pl: Placement): boolean {
  const neck = view.anchors.neckline_point;
  if (!hasLeftChest(view, area) || !neck) return false;
  const box = rotatedAabb({ x: pl.x_mm, y: pl.y_mm, w: pl.width_mm, h: pl.height_mm }, pl.rotation_deg);
  return box.x >= (view.anchors.center_axis_x ?? neck.x) && box.y - neck.y <= LEFT_CHEST_MAX_DOWN_MM;
}

/** Места всех видов силуэта; свободное недопустимое для модели и свободное в только чтении не показываются */
export function placesOf(d: Pick<PlacesTab, 'flat' | 'ctx' | 'views'>, item: { prints: SalesPrint[] }, readOnly: boolean): Place[] {
  const placed = item.prints.map((p) => placementOf(p, d.flat)).filter((p): p is Placement => p !== null);
  const list = ORDER.filter((kind) => d.views.includes(kind)).flatMap((kind) => {
    const view = d.flat.views.find((v) => v.kind === kind);
    return (view?.print_areas ?? []).flatMap((area): Place[] => {
      const own = placed.filter((pl) => pl.view === kind && pl.area_id === area.id);
      const place = { id: `${kind}:${area.id}`, view: kind, area, name: zoneNameOf(area, d.ctx.zonesCatalog) };
      if (!view || !hasLeftChest(view, area)) return [{ ...place, keys: own.map((pl) => pl.print_key) }];
      const left = own.filter((pl) => onLeftChest(view, area, pl));
      return [
        { ...place, keys: own.filter((pl) => !left.includes(pl)).map((pl) => pl.print_key) },
        { ...place, id: `${place.id}:left`, name: LEFT_CHEST, preset: 'left-chest', keys: left.map((pl) => pl.print_key) },
      ];
    });
  }).filter((x) => x.keys.length > 0 || (!readOnly && d.ctx.areaAllowed?.(x.area) !== false));
  // Одно имя на двух видах (служебные зоны) — с видом, иначе две одинаковые кнопки
  return list.map((x) => (list.some((y) => y !== x && y.name === x.name) ? { ...x, name: `${x.name}, ${VIEW_LABELS[x.view]}` } : x));
}

/**
 * Свободное место сразу получает заглушку «нет макета» с техникой и ценой. Поставить ее нельзя
 * (силуэт другой модели, в зоне ждет строка с файлом) — место только запоминается для следующего макета
 */
export function addPlace(d: PlacesTab, place: Place): void {
  const s = useDesignStore.getState();
  // `setView` снимает выбор и место — сначала вид
  s.setView(viewFor(d.flat, place.view, d.view));
  let key: string | null = null;
  if (!d.addBlocked) {
    s.commit('Место нанесения', (it: SalesItem) => {
      const res = placeStub(it.prints, place.area.id, {
        flat: d.flat, zonesCatalog: d.ctx.zonesCatalog, category: d.category, view: place.view,
        itemKind: it.kind, method: defaultMethod(place.area, d.rules), textile: d.textile,
      }, place.preset);
      key = res?.key ?? null;
      return res && { prints: res.prints, flat_id: d.flat.id };
    });
  }
  if (key) {
    s.select(key);
    return;
  }
  // Заглушки нет — файл ждет зона, а она на своем виде
  s.setView(place.view);
  s.setTargetArea(place.area.id);
}

/** Занятое место: его вид и верхнее нанесение; уже выбранное остается выбранным */
export function openPlace(d: PlacesTab, place: Place): void {
  const s = useDesignStore.getState();
  const view = viewFor(d.flat, place.view, d.view);
  if (view !== d.view) s.setView(view);
  s.select(d.selectedKey && place.keys.includes(d.selectedKey) ? d.selectedKey : place.keys.at(-1) ?? null);
}
