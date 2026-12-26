import { describe, it, expect, afterEach } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { DEFAULT_COLORS, inkOnFabric, readCanvasColors, useCanvasTheme } from './useCanvasTheme';

afterEach(() => {
  document.documentElement.removeAttribute('data-theme');
});

describe('inkOnFabric — разметка видна на любой ткани и в обеих темах', () => {
  const BLUE = '#2B2BF0';
  const LIME = '#B4FF4D';

  it('акцент темы, если он контрастен ткани; иначе белый или синий', () => {
    expect(inkOnFabric(false, BLUE).line).toBe(BLUE);
    expect(inkOnFabric(true, BLUE).line).toBe('#ffffff');
    expect(inkOnFabric(true, LIME).line).toBe(LIME);
    expect(inkOnFabric(false, LIME).line).toBe(DEFAULT_COLORS.accent);
  });
});

describe('цвета холста из токенов', () => {
  it('токен на контейнере читается; пустой — светлая палитра по умолчанию', () => {
    const el = document.createElement('div');
    el.style.setProperty('--accent', '#123456');
    document.body.appendChild(el);
    const c = readCanvasColors(el);
    expect(c.accent).toBe('#123456');
    el.remove();
  });

  it('без контейнера — палитра по умолчанию', () => {
    expect(readCanvasColors(null)).toEqual(DEFAULT_COLORS);
  });

  it('смена темы (html[data-theme]) перечитывает токены', async () => {
    const el = document.createElement('div');
    document.body.appendChild(el);
    const ref = { current: el };
    const { result } = renderHook(() => useCanvasTheme(ref));
    expect(result.current.colors.accent).toBe(DEFAULT_COLORS.accent);
    expect(result.current.coarse).toBe(false);
    el.style.setProperty('--accent', '#5B5BFF');
    act(() => document.documentElement.setAttribute('data-theme', 'dark'));
    await waitFor(() => expect(result.current.colors.accent).toBe('#5B5BFF'));
    el.remove();
  });
});
