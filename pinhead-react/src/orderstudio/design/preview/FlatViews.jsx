import { useEffect, useMemo, useState } from 'react';
import { loadArtworkImage } from '../assets/artworkImages';
import { loadFlatMarkup } from '../assets/flatImages';
import { garmentHexOf } from '../assets/garmentHex';
import { flatAtVersion, itemFlatVersion } from '../catalog/flatVersion';
import { pickFlat } from '../catalog/pickFlat';
import { buildPreviewSvg } from '../export/buildPreviewSvg';
import { svgToDataUrl } from '../export/flatMarkup';
import { placementOf } from '../model/layout';
import { toPngDataUrl } from '../ui/previewImages';

const VIEWS = [['front', 'Перед'], ['back', 'Спина'], ['sleeve_left', 'Левый рукав'], ['sleeve_right', 'Правый рукав'], ['hood', 'Капюшон'], ['pocket', 'Карман']];

async function viewSrc(orderId, view, placements, garmentColor) {
  const flat = await loadFlatMarkup(view);
  if (!flat) return '';
  const images = Object.fromEntries(await Promise.all(placements.map(async (p) => [
    p.print_key, toPngDataUrl(await loadArtworkImage(orderId, p.artwork_path, p.asset.has_preview)) ?? '',
  ])));
  return svgToDataUrl(buildPreviewSvg({ view, flatMarkup: flat.markup, flatMm: flat.flatMm, garmentColor, placements, images }));
}

/**
 * Перед и спина изделия с макетами — картинками, без холста. Рукава, капюшон
 * и карман показываются, только когда на них есть нанесение.
 */
export default function FlatViews({ orderId, item, catalogs, skuCatalog, className, fallback, renderView }) {
  const flat = useMemo(() => {
    const sku = skuCatalog.find((s) => s.code === item.sku_code) ?? null;
    const current = catalogs.garmentFlats ? pickFlat(item, sku, catalogs.garmentFlats).flat : null;
    return current && (flatAtVersion(current, itemFlatVersion(item.prints, current).version) ?? current);
  }, [item, catalogs.garmentFlats, skuCatalog]);
  const views = useMemo(() => {
    if (!flat) return [];
    const placed = item.prints.map((p) => placementOf(p, flat)).filter(Boolean);
    return VIEWS.flatMap(([kind, label]) => {
      const view = flat.views.find((v) => v.kind === kind);
      const placements = placed.filter((p) => p.view === kind);
      return view && (kind === 'front' || kind === 'back' || placements.length > 0) ? [{ kind, label, view, placements }] : [];
    });
  }, [flat, item.prints]);
  const hex = garmentHexOf(item, catalogs.suppliers ?? []);
  const [srcs, setSrcs] = useState({});

  useEffect(() => {
    let alive = true;
    views.forEach(({ kind, view, placements }) => {
      viewSrc(orderId, view, placements, hex).then(
        (src) => { if (alive) setSrcs((s) => ({ ...s, [kind]: src })); },
        (e) => console.error('Превью изделия', e),
      );
    });
    return () => { alive = false; };
  }, [orderId, views, hex]);

  if (views.length === 0) return fallback;
  return <div className={className}>{views.map((v) => renderView(v.kind, v.label, srcs[v.kind], v.placements.length))}</div>;
}
