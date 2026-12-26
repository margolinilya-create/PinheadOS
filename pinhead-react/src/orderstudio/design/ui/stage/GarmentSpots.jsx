import { useMemo } from 'react';
import { placementOf } from '../../model/layout';
import { addPlace, placesOf } from './places';
import { boundsOf, defaultSpot, overlaps, sleeveToFront } from './spots';
import styles from './stage.module.css';

/** Место под кнопки выбранного макета, экранные px: рядом с ним «+» и подпись прячутся, рамка остается */
const HANDLES_PX = 44;
const spotOf = (pl) => ({ cx: pl.x_mm + pl.width_mm / 2, cy: pl.y_mm + pl.height_mm / 2, w: pl.width_mm, h: pl.height_mm, deg: pl.rotation_deg });

/**
 * Изделие поверх холста, как в прототипе: «+» с именем на каждом свободном месте вида, на переде — и на рукавах.
 * Макеты, в том числе на рукавах переда, рисует и правит сам холст.
 * `at` — развертка холста `{ t, zoom, pan }`.
 */
export function GarmentSpots({ d, item, readOnly, at }) {
  const { flat, view, display } = d;
  const placed = useMemo(() => item.prints.map((p) => placementOf(p, flat)).filter(Boolean), [item.prints, flat]);
  if (!d.ctx) return null;

  const { t, zoom, pan } = at;
  const styleOf = (s) => ({
    left: t.px(s.cx) * zoom + pan.x, top: t.py(s.cy) * zoom + pan.y, width: t.s(s.w) * zoom, height: t.s(s.h) * zoom,
    transform: `translate(-50%, -50%) rotate(${s.deg}deg)`,
  });
  // Макеты вида и рукава на переде — там, где их видно
  const here = placed.flatMap((pl) => {
    const spot = spotOf(pl);
    const shown = pl.view === view ? spot : view === 'front' && sleeveToFront(flat, pl.view)?.(spot);
    return shown ? [{ key: pl.print_key, spot: shown }] : [];
  });
  const taken = here.map((x) => boundsOf(x.spot));
  const picked = here.find((x) => x.key === d.selectedKey);
  const pad = HANDLES_PX / (t.pxPerMM * zoom);
  const box = picked && boundsOf(picked.spot);
  const near = box && { x: box.x - pad, y: box.y - pad, w: box.w + 2 * pad, h: box.h + 2 * pad };

  const places = placesOf(d, item, readOnly);
  const free = readOnly || display !== 'markup' ? [] : places.filter((p) => p.keys.length === 0).flatMap((place) => {
    const own = place.view === view;
    const onFront = !own && view === 'front' ? sleeveToFront(flat, place.view) : null;
    if (!own && !onFront) return [];
    const spot = defaultSpot(flat.views.find((v) => v.kind === place.view), place);
    const shown = onFront ? onFront(spot) : spot;
    const bounds = boundsOf(shown);
    return taken.some((b) => overlaps(b, bounds)) ? [] : [{ place, spot: shown, crowded: !!near && overlaps(near, bounds) }];
  });

  return (
    <div className={styles.spots} role="group" aria-label="Места на изделии">
      {free.map(({ place, spot, crowded }) => (
        <button
          key={place.id}
          type="button"
          className={`${styles.spot} ${styles.spotFree}`}
          style={styleOf(spot)}
          aria-label={`${place.name}: добавить на изделии`}
          title={place.name}
          onClick={() => addPlace(d, place)}
        >
          {!crowded && (
            <span className={styles.spotText} style={{ transform: `translate(-50%, -50%) rotate(${-spot.deg}deg)` }} aria-hidden="true"><b>+</b><small>{place.name}</small></span>
          )}
        </button>
      ))}
    </div>
  );
}
