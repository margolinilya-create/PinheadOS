import { describe, it, expect } from 'vitest';
import { artworkPath, artworkPreviewPath } from '../../api/artworks';
import { MAX_SOURCE_FILE_LEN } from '../limits';
import { markPdfPage, pageSourceName, pdfPageOf } from './pdfPage';

const ORDER = '0b6c1f0e-1d2a-4c3b-8e4f-5a6b7c8d9e0f';

describe('номер страницы многостраничного PDF в пути файла', () => {
  it('переживает ключ бакета, превью и длинное русское имя', () => {
    const path = artworkPath(ORDER, 'logo', markPdfPage(`${'Макеты '.repeat(40)}.ai`, { page: 3, total: 12 }));
    expect(pdfPageOf(path)).toEqual({ page: 3, total: 12 });
    expect(pdfPageOf(artworkPreviewPath(path))).toEqual({ page: 3, total: 12 });
  });

  it('старый путь и похожее имя без метки — номера нет', () => {
    expect(pdfPageOf(artworkPath(ORDER, 'logo', 'logo.pdf'))).toBeNull();
    expect(pdfPageOf(artworkPath(ORDER, 'logo', 'page-3.pdf'))).toBeNull();
    expect(pdfPageOf('')).toBeNull();
  });

  it('имя для показа — с номером страницы и не длиннее предела раскладки', () => {
    expect(pageSourceName('макеты.pdf', 3)).toBe('макеты.pdf, стр.\u00a03');
    expect(pageSourceName('а'.repeat(400), 12).length).toBeLessThanOrEqual(MAX_SOURCE_FILE_LEN);
  });
});
