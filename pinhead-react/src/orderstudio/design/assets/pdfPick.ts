/**
 * Мост между конвейером логотипа и окном «Выберите макет»: конвейер спрашивает
 * страницу, окно (его рисует `DesignTab`) отвечает. Без React и pdfjs.
 */

export interface PdfPages {
  total: number;
  /** Миниатюра страницы (data URL); не нарисовалась — `null` */
  thumb: (page: number) => Promise<string | null>;
}

/** Выбор страницы; `null` — отмена */
export type ChoosePage = (pages: PdfPages) => Promise<number | null>;

export interface PdfPick {
  id: number;
  pages: PdfPages;
  answer: (page: number | null) => void;
}

let current: PdfPick | null = null;
let hosts = 0;
let lastId = 0;
const listeners = new Set<() => void>();

function set(next: PdfPick | null): void {
  current = next;
  listeners.forEach((notify) => notify());
}

export const getPdfPick = (): PdfPick | null => current;

export function subscribePdfPick(notify: () => void): () => void {
  listeners.add(notify);
  return () => { listeners.delete(notify); };
}

export function cancelPdfPick(): void {
  current?.answer(null);
}

/** Тот, кто показывает окно; уходит с экрана — открытый выбор отменяется */
export function mountPdfPickHost(): () => void {
  hosts += 1;
  return () => {
    hosts -= 1;
    if (!hosts) cancelPdfPick();
  };
}

/** Показывать некому — `'no-host'` сразу: иначе очередь PDF ждала бы ответа вечно */
export function askPdfPage(pages: PdfPages): Promise<number | null | 'no-host'> {
  if (!hosts) return Promise.resolve('no-host');
  return new Promise((resolve) => {
    lastId += 1;
    set({ id: lastId, pages, answer: (page) => { set(null); resolve(page); } });
  });
}
