import { useEffect, useState } from 'react';
import { artworkPreviewPath, artworkSignedUrl } from '../api/artworks';

/** Картинка файла заказа: растр и SVG — сам файл, PDF и AI — готовое превью рядом; прочее и без файла — `null` */
export function useArtworkThumb(path) {
  const source = /\.(png|jpe?g|webp|svg)$/i.test(path) ? path : /\.(pdf|ai)$/i.test(path) ? artworkPreviewPath(path) : '';
  const [loaded, setLoaded] = useState(null);
  useEffect(() => {
    if (!source) return undefined;
    let alive = true;
    artworkSignedUrl(source).then((url) => { if (alive) setLoaded({ source, url }); });
    return () => { alive = false; };
  }, [source]);
  return loaded?.source === source ? loaded.url : null;
}
