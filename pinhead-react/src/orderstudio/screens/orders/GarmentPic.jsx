import { useEffect, useState } from 'react';
import { itemColor } from '../../workplace/itemSummary';
import { itemPicture } from './orderFacts';

/**
 * Изделие по чертежу своей модели в цвете ткани. Пока чертеж грузится — пусто, чтобы
 * силуэт не подменялся на глазах; чертежа нет или он не открылся — общий рисунок вида изделия.
 * `own` — только свой чертёж: в каталоге общий рисунок выдавал бы разные модели за одну.
 */
export default function GarmentPic({ item, catalogs, own = false, fallback = null }) {
  const { skuCatalog, suppliers } = catalogs;
  // Перерисовка — только когда меняется сама картинка, а не любое поле изделия
  const key = JSON.stringify([item.sku_code, item.flat_id, item.fit, itemColor(item), item.prints?.length ?? 0]);
  const [drawn, setDrawn] = useState({ key: '', src: null });
  const sku = skuCatalog.find((s) => s.code === item.sku_code) ?? null;
  const has = !!(sku || item.flat_id);

  useEffect(() => {
    if (!has) return undefined;
    let alive = true;
    import('./flatPicture')
      .then((m) => m.flatPicture(item, sku, suppliers))
      .catch((e) => { console.error('Картинка изделия', e); return null; })
      .then((src) => { if (alive) setDrawn({ key, src }); });
    return () => { alive = false; };
    // `item` новый на каждую правку заказа — следим за тем, что видно на картинке
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, has, sku, suppliers]);

  if (has && drawn.key !== key) return drawn.src ? <img src={drawn.src} alt="" /> : null;
  const src = (has && drawn.src) || (own ? '' : itemPicture(item, catalogs));
  return src ? <img src={src} alt="" /> : fallback;
}
