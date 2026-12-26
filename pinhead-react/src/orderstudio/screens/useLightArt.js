import { useEffect, useState } from 'react';

const SIDE = 24;
/** Средняя яркость непрозрачных точек, выше которой макет теряется на светлой подложке */
const LIGHT = 0.8;
/** Доля прозрачных точек, с которой видно подложку: у макета на своём фоне её не меняем */
const CLEAR_SHARE = 0.05;

/** Светлый макет на прозрачном фоне: белому логотипу нужна тёмная подложка */
export function isLightArt(data) {
  let clear = 0;
  let ink = 0;
  let sum = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) { clear++; continue; }
    ink++;
    sum += (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255;
  }
  return ink > 0 && clear / (clear + ink) >= CLEAR_SHARE && sum / ink > LIGHT;
}

/** Нужна ли миниатюре тёмная подложка. Картинку читаем отдельной копией: не вышло — подложка обычная */
export function useLightArt(url) {
  const [light, setLight] = useState({ url: null, on: false });
  useEffect(() => {
    if (!url) return undefined;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = SIDE;
        canvas.height = SIDE;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(img, 0, 0, SIDE, SIDE);
        setLight({ url, on: isLightArt(ctx.getImageData(0, 0, SIDE, SIDE).data) });
      } catch { /* точки не прочитать — подложка обычная */ }
    };
    img.src = url;
    return () => { img.onload = null; };
  }, [url]);
  return light.url === url && light.on;
}
