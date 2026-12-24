import { describe, it, expect } from 'vitest';
import { appOriginOf } from './appOrigin';

describe('APP_ORIGIN — адрес в подвале ТЗ (К9)', () => {
  it('задан — без хвостового «/»', () => {
    expect(appOriginOf('https://stage.example.com/')).toBe('https://stage.example.com');
    expect(appOriginOf(' https://x.example ')).toBe('https://x.example');
  });
  it('пусто, путь или чужая схема — боевой адрес', () => {
    expect(appOriginOf(undefined)).toBe('https://os.pnhd.ru');
    expect(appOriginOf('')).toBe('https://os.pnhd.ru');
    expect(appOriginOf('javascript:alert(1)')).toBe('https://os.pnhd.ru');
    expect(appOriginOf('https://x.example/path')).toBe('https://os.pnhd.ru');
  });
});
