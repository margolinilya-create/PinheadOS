import { describe, it, expect } from 'vitest';
import { isLightArt } from './useLightArt';

const px = (...colors) => new Uint8ClampedArray(colors.flat());
const CLEAR = [0, 0, 0, 0];
const WHITE = [255, 255, 255, 255];

describe('isLightArt — нужна ли миниатюре тёмная подложка', () => {
  it('белый логотип на прозрачном фоне — да', () => expect(isLightArt(px(CLEAR, WHITE, WHITE, CLEAR))).toBe(true));
  it('тёмный логотип — нет', () => expect(isLightArt(px(CLEAR, [20, 20, 20, 255]))).toBe(false));
  it('белый фон без прозрачности — нет: подложку не видно', () => expect(isLightArt(px(WHITE, WHITE))).toBe(false));
  it('пустая картинка — нет', () => expect(isLightArt(px(CLEAR, CLEAR))).toBe(false));
});
