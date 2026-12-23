/**
 * Номер выбранной страницы многостраничного PDF/AI. Живёт в имени файла бакета,
 * а не в раскладке: раскладку снимают («Освободить раскладку», смена силуэта),
 * а путь остаётся у нанесения и виден всем, кто отдаёт исходник в печать.
 * Превью `<путь>.preview.png` уже нарисовано с этой страницы.
 */
import { MAX_SOURCE_FILE_LEN } from '../limits';

export interface PdfPageRef {
  page: number;
  total: number;
}

/** Метка сразу после uuid ключа: хвост длинного имени бакет обрезает */
const MARK = /\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-pdfpage(\d+)of(\d+)-[^/]*$/;

export function markPdfPage(fileName: string, { page, total }: PdfPageRef): string {
  return `pdfpage${page}of${total}-${fileName}`;
}

/** Страница исходника по пути; у одностраничных и прежних файлов — `null` */
export function pdfPageOf(path: string): PdfPageRef | null {
  const m = MARK.exec(path);
  return m ? { page: Number(m[1]), total: Number(m[2]) } : null;
}

/** Имя файла для показа: два макета из одного PDF должны различаться */
export function pageSourceName(name: string, page: number): string {
  const tail = `, стр.\u00a0${page}`;
  return `${name.slice(0, MAX_SOURCE_FILE_LEN - tail.length)}${tail}`;
}
