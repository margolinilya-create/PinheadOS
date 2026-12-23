/**
 * Логотип PDF/AI → PNG-превью для холста (веха 5а, задача 5; проверка
 * безопасности M2, L5, L7). Перенос DM `lib/catalog/loadPdf.ts`.
 *
 * **Модуль грузится только динамически** (`import('./loadPdf')` из
 * `useAddArtwork`): pdfjs — свой ленивый чанк `vendor-pdfjs`, не в холсте
 * и не в оболочках (страж `bundle-budget`: «pdfjs» = граф этого модуля).
 *
 * - pdfjs — не legacy-сборка (`build/pdf.mjs`); воркер — ассет `?url`,
 *   запускается явно `new Worker(url, { type: 'module' })` (L5); запасного
 *   режима «воркер в главном потоке» нет — не запустился, значит ошибка;
 * - `isEvalSupported: false`, `enableXfa: false`, `maxImageSize` 16 Мп,
 *   аннотации не рисуются, внешних `cMapUrl`/`standardFontDataUrl` нет (L7);
 * - таймаут 30 с → воркер гасится и заменяется (бомба не вешает вкладку
 *   и следующий файл);
 * - **один PDF за раз** (очередь) и `destroy()` задачи ДОЖИДАЕТСЯ: в pdfjs
 *   4.10 `getDocument` на общем `workerPort`, пока прежний `destroy` не
 *   завершён, бросает «the worker is being destroyed» (несколько файлов
 *   перетаскиванием). Воркер не ответил на `destroy` за 5 с — он гасится;
 * - AI — только PDF-совместимый (начинается с `%PDF-`), иначе подсказка
 *   «Создать PDF-совместимый файл»;
 * - страниц больше одной и передан `choose` — страницу выбирает человек; миниатюры
 *   рисуются по запросу и по одной, на ожидание ответа таймаут не идёт;
 * - размер — точный, из MediaBox выбранной страницы (1 pt = 25,4/72 мм);
 *   превью — 300 dpi от размера, но не больше 2048 px по стороне (проверка
 *   скиллами), на белой подложке.
 *
 * DPI у PDF не записывается (`px_w` нет): превью — уменьшенный показ, а
 * исходник может быть вектором; иначе крупный векторный логотип получал бы
 * ложное «разрешение низкое».
 */
import * as pdfjs from 'pdfjs-dist/build/pdf.mjs';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { AssetMeta } from '../types';
import { MAX_COORD_MM, MAX_SOURCE_FILE_LEN } from '../limits';
import type { ChoosePage } from './pdfPick';
import type { PdfPageRef } from './pdfPage';
import { MSG_AI } from './sniff';

export const PDF_TIMEOUT_MS = 30_000;
/** Сколько ждать ответа воркера на `destroy`; не ответил (занят) — воркер гасится */
export const PDF_DESTROY_WAIT_MS = 5_000;
/** Предел картинки внутри PDF, пикселей (M2) */
export const PDF_MAX_IMAGE_PX = 16_000_000;
/** Превью: плотность от размера и предел стороны */
export const PREVIEW_DPI = 300;
export const PREVIEW_MAX_PX = 2048;
export const THUMB_PX = 240;
const PT_TO_MM = 25.4 / 72;

export const MSG_PDF_BROKEN = 'PDF не открылся — сохраните логотип заново в PDF, PNG или SVG';
export const MSG_PDF_TIMEOUT = 'PDF обрабатывается слишком долго — сохраните логотип в PNG или SVG';
export const MSG_PDF_WORKER = 'Браузер не запустил обработку PDF — обновите страницу или загрузите PNG либо SVG';
export const MSG_PDF_PAGE = 'Страница PDF больше 5 м — сохраните логотип в настоящем размере';

export interface PdfAsset {
  meta: AssetMeta;
  /** PNG-превью страницы — его кладёт `uploadArtworkPreview` */
  png: Blob;
  /** Страницу выбрал человек (в файле их несколько) */
  picked?: PdfPageRef;
}

export type LoadPdfResult = { ok: true; asset: PdfAsset } | { ok: false; error: string; cancelled?: true };

const TIMEOUT = Symbol('timeout');

let worker: Worker | null = null;

/** Воркер pdfjs — один на вкладку, явным портом (L5) */
function ensureWorker(): boolean {
  if (worker) return true;
  try {
    worker = new Worker(workerUrl, { type: 'module' });
    pdfjs.GlobalWorkerOptions.workerPort = worker;
    return true;
  } catch (e) {
    console.error('loadPdf: worker', e);
    return false;
  }
}

/** Погасить воркер (бомба после таймаута, не ответил на `destroy`): следующий файл получит новый */
function dropWorker(): void {
  try {
    worker?.terminate();
  } catch (e) {
    console.error('loadPdf: terminate', e);
  }
  worker = null;
  pdfjs.GlobalWorkerOptions.workerPort = null;
}

/**
 * Уничтожить задачу и дождаться конца: пока `destroy` идёт, новый
 * `getDocument` на том же порту бросает. `stuck` (таймаут — воркер, скорее
 * всего, занят бомбой и `Terminate` не обработает) — воркер гасится сразу.
 */
async function finish(task: pdfjs.PDFDocumentLoadingTask | null, stuck: boolean): Promise<void> {
  if (!task) return;
  const destroyed = task.destroy().then(() => true, () => true);
  if (stuck) {
    dropWorker();
    return;
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<false>((resolve) => { timer = setTimeout(() => resolve(false), PDF_DESTROY_WAIT_MS); });
  const done = await Promise.race([destroyed, late]);
  clearTimeout(timer);
  if (!done) dropWorker();
}

function startsWithPdf(bytes: Uint8Array): boolean {
  return String.fromCharCode(...bytes.subarray(0, 5)) === '%PDF-';
}

function toPng(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}

/** Прозрачный холст со страницей; `null` — браузер не дал контекст */
async function drawPage(page: pdfjs.PDFPageProxy, scale: number): Promise<HTMLCanvasElement | null> {
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(viewport.width));
  canvas.height = Math.max(1, Math.round(viewport.height));
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  // Прозрачный фон (веха 5в): pdf.js без `background` заливает холст белым, и логотип
  // из PDF/AI на тёмной ткани стоял белым прямоугольником — на холсте, в макете и в ТЗ.
  // Белый фон, нарисованный в самом файле, останется: его рисует содержимое страницы
  await page.render({ canvasContext: ctx, viewport, annotationMode: pdfjs.AnnotationMode.DISABLE, background: 'rgba(0,0,0,0)' }).promise;
  return canvas;
}

async function renderThumb(doc: pdfjs.PDFDocumentProxy, n: number): Promise<string | null> {
  const page = await doc.getPage(n);
  const base = page.getViewport({ scale: 1 });
  const canvas = await drawPage(page, THUMB_PX / Math.max(base.width, base.height));
  return canvas?.toDataURL('image/png') ?? null;
}

/** `TIMEOUT` — не уложились в `PDF_TIMEOUT_MS` */
async function limited<T>(work: Promise<T>): Promise<T | typeof TIMEOUT> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<typeof TIMEOUT>((resolve) => { timer = setTimeout(() => resolve(TIMEOUT), PDF_TIMEOUT_MS); });
  try {
    return await Promise.race([work, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

/** Выбор страницы с миниатюрами: по одной за раз, после ответа очередь не рисуется */
async function pickPage(doc: pdfjs.PDFDocumentProxy, choose: ChoosePage): Promise<number | null> {
  const cache = new Map<number, Promise<string | null>>();
  let tail: Promise<unknown> = Promise.resolve();
  let closed = false;
  const thumb = (n: number) => {
    const known = cache.get(n);
    if (known) return known;
    const next = tail.then(async () => {
      if (closed) return null;
      try {
        const url = await limited(renderThumb(doc, n));
        return url === TIMEOUT ? null : url;
      } catch (e) {
        console.error('loadPdf: миниатюра', e);
        return null;
      }
    });
    tail = next;
    cache.set(n, next);
    return next;
  };
  try {
    return await choose({ total: doc.numPages, thumb });
  } finally {
    closed = true;
  }
}

async function renderPage(doc: pdfjs.PDFDocumentProxy, n: number, fileName: string): Promise<LoadPdfResult> {
  const page = await doc.getPage(n);
  const base = page.getViewport({ scale: 1 });
  const wMm = base.width * PT_TO_MM;
  const hMm = base.height * PT_TO_MM;
  if (!(wMm > 0 && hMm > 0)) return { ok: false, error: MSG_PDF_BROKEN };
  if (wMm > MAX_COORD_MM || hMm > MAX_COORD_MM) return { ok: false, error: MSG_PDF_PAGE };
  const targetPx = (Math.max(wMm, hMm) / 25.4) * PREVIEW_DPI;
  const canvas = await drawPage(page, Math.min(targetPx, PREVIEW_MAX_PX) / Math.max(base.width, base.height));
  const png = canvas ? await toPng(canvas) : null;
  if (!png) return { ok: false, error: MSG_PDF_BROKEN };
  const meta: AssetMeta = {
    type: 'png',
    source_file: fileName.slice(0, MAX_SOURCE_FILE_LEN),
    intrinsic_w_mm: wMm,
    intrinsic_h_mm: hMm,
    size_estimated: false,
    has_preview: true,
  };
  return { ok: true, asset: { meta, png } };
}

async function loadPdfNow(bytes: Uint8Array, fileName: string, choose?: ChoosePage): Promise<LoadPdfResult> {
  if (!startsWithPdf(bytes)) return { ok: false, error: MSG_AI };
  if (!ensureWorker()) return { ok: false, error: MSG_PDF_WORKER };
  let task: pdfjs.PDFDocumentLoadingTask | null = null;
  let timedOut = false;
  const slow = (): LoadPdfResult => {
    timedOut = true;
    return { ok: false, error: MSG_PDF_TIMEOUT };
  };
  try {
    // Копия: pdfjs передаёт буфер воркеру и отсоединяет его.
    // Внутри try: `getDocument` бросает синхронно (порт в `destroy`) — это отказ, а не исключение наружу
    task = pdfjs.getDocument({
      data: bytes.slice(),
      isEvalSupported: false,
      enableXfa: false,
      maxImageSize: PDF_MAX_IMAGE_PX,
    });
    const doc = await limited(task.promise);
    if (doc === TIMEOUT) return slow();
    const several = choose && doc.numPages > 1;
    const n = several ? await pickPage(doc, choose) : 1;
    if (n === null) return { ok: false, cancelled: true, error: '' };
    const res = await limited(renderPage(doc, n, fileName));
    if (res === TIMEOUT) return slow();
    return several && res.ok ? { ok: true, asset: { ...res.asset, picked: { page: n, total: doc.numPages } } } : res;
  } catch (e) {
    console.error('loadPdf', e);
    return { ok: false, error: MSG_PDF_BROKEN };
  } finally {
    await finish(task, timedOut);
  }
}

/** Очередь: следующий PDF открывается после того, как прежний уничтожен */
let queue: Promise<unknown> = Promise.resolve();

/** PDF/AI (байты уже прошли `sniffArtwork`) → превью и метаданные. Ошибка — текстом для показа, без исключения */
export function loadPdf(bytes: Uint8Array, fileName: string, choose?: ChoosePage): Promise<LoadPdfResult> {
  const run = queue.then(() => loadPdfNow(bytes, fileName, choose));
  queue = run.catch(() => undefined);
  return run;
}

/** Только для тестов: забыть воркер */
export function __resetPdfWorkerForTests(): void {
  worker = null;
  queue = Promise.resolve();
}
