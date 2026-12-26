/**
 * Цвета холста из токенов (веха 5а, задача 6а; проверка скиллами: «цвета Konva —
 * из токенов через `getComputedStyle`, две темы»). Konva рисует в `<canvas>` и
 * CSS-переменных не понимает, поэтому значения читаются с контейнера холста
 * (токены темы живут на корне оболочки — читать с `:root` нельзя)
 * и перечитываются при смене темы (`html[data-theme]`).
 *
 * Значения по умолчанию — только для среды без CSS (jsdom, снимок до стилей):
 * пустой токен заменяется светлой палитрой, чтобы холст не рисовал
 * прозрачным.
 *
 * `coarse` — палец (`pointer: coarse`): кнопки у макета с областью нажатия 44 px и толще
 * зона попадания (проверка скиллами, тач).
 */
import { useEffect, useState, type RefObject } from 'react';
import { isDarkHex } from './canvasMath';

export interface CanvasColors {
  /** Выбор, обводка зоны на светлой ткани, плашка размера */
  accent: string;
  /** Выход за зону, отрицательный отступ */
  danger: string;
  /** Гайды привязки */
  guide: string;
  /** Размерные линии */
  dim: string;
  /** Именованные оси изделия */
  axis: string;
  /** Подложка подписи */
  halo: string;
  /** Текст подписи */
  text: string;
  /** Текст на плашке акцента */
  onAccent: string;
}

const TOKENS: Record<keyof CanvasColors, string> = {
  accent: '--accent',
  danger: '--err',
  guide: '--warn',
  dim: '--mid',
  axis: '--violet',
  halo: '--card',
  text: '--ink',
  onAccent: '--on-accent',
};

export const DEFAULT_COLORS: CanvasColors = {
  accent: '#2B2BF0',
  danger: '#e63946',
  guide: '#c87137',
  dim: '#555555',
  axis: '#8B5CF6',
  halo: '#ffffff',
  text: '#0A0A0A',
  onAccent: '#ffffff',
};

/** Разметка лежит на ткани, а не на фоне экрана: линия контрастна ткани, подложка — в тон ткани. Акцент темы, если он на ней виден */
export function inkOnFabric(darkFabric: boolean, accent: string): { line: string; halo: string } {
  const accentDark = isDarkHex(accent);
  if (darkFabric) return { line: accentDark ? '#ffffff' : accent, halo: '#000000' };
  return { line: accentDark ? accent : DEFAULT_COLORS.accent, halo: '#ffffff' };
}

export function readCanvasColors(el: Element | null): CanvasColors {
  if (!el || typeof getComputedStyle !== 'function') return DEFAULT_COLORS;
  const style = getComputedStyle(el);
  const out = { ...DEFAULT_COLORS };
  for (const key of Object.keys(TOKENS) as (keyof CanvasColors)[]) {
    const v = style.getPropertyValue(TOKENS[key]).trim();
    if (v) out[key] = v;
  }
  return out;
}

const COARSE = '(pointer: coarse)';

function isCoarse(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia(COARSE).matches;
}

export function useCanvasTheme(ref: RefObject<Element | null>): { colors: CanvasColors; coarse: boolean } {
  const [colors, setColors] = useState<CanvasColors>(DEFAULT_COLORS);
  const [coarse, setCoarse] = useState(isCoarse);

  useEffect(() => {
    const read = () => setColors(readCanvasColors(ref.current));
    read();
    const mo = new MutationObserver(read);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => mo.disconnect();
  }, [ref]);

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return undefined;
    const mql = window.matchMedia(COARSE);
    const onChange = () => setCoarse(mql.matches);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);

  return { colors, coarse };
}
