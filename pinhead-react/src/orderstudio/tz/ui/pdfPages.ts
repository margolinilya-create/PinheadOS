/**
 * Страницы готового PDF (КП, ТЗ) картинками на экране: встроенного просмотрщика
 * на телефоне нет, а посмотреть документ до скачивания нужно и там.
 *
 * Модуль грузится только `import()` из `PdfPages.jsx`: pdfjs — ленивый чанк
 * `vendor-pdfjs` (сторож `assetGuards.test.ts`). Воркер у каждого документа свой:
 * общий порт занят логотипами (`design/assets/loadPdf`), где файл открывают по одному.
 * Настройки безопасности те же: без eval и XFA, предел картинки, аннотации не рисуются.
 */
import * as pdfjs from 'pdfjs-dist/build/pdf.mjs';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

export const PDF_OPEN_TIMEOUT_MS = 30_000;
const MAX_IMAGE_PX = 16_000_000;

export interface PdfPagesDoc {
  /** Высота к ширине по страницам: место под лист стоит до того, как он нарисован */
  ratios: number[];
  /** Лист шириной `width` пикселей */
  render: (n: number, width: number) => Promise<HTMLCanvasElement>;
  /** Текст листа — для читалки */
  text: (n: number) => Promise<string>;
  close: () => void;
}

export async function openPdf(blob: Blob): Promise<PdfPagesDoc> {
  const port = new Worker(workerUrl, { type: 'module' });
  const worker = pdfjs.PDFWorker.fromPort({ port }) as pdfjs.PDFWorker;
  const task = pdfjs.getDocument({
    data: new Uint8Array(await blob.arrayBuffer()), worker, isEvalSupported: false, enableXfa: false, maxImageSize: MAX_IMAGE_PX,
  });
  const close = () => {
    void task.destroy().catch(() => undefined).finally(() => { worker.destroy(); port.terminate(); });
  };
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    // Воркер не загрузился — pdfjs молчал бы вечно
    const stuck = new Promise<never>((_, reject) => {
      port.addEventListener('error', () => reject(new Error('воркер PDF не запустился')));
      timer = setTimeout(() => reject(new Error('PDF открывается слишком долго')), PDF_OPEN_TIMEOUT_MS);
    });
    const doc = await Promise.race([task.promise, stuck]);
    const pages = await Promise.all(Array.from({ length: doc.numPages }, (_, i) => doc.getPage(i + 1)));
    return {
      ratios: pages.map((p) => { const v = p.getViewport({ scale: 1 }); return v.height / v.width; }),
      render: async (n, width) => {
        const page = pages[n - 1];
        const viewport = page.getViewport({ scale: width / page.getViewport({ scale: 1 }).width });
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(viewport.width);
        canvas.height = Math.round(viewport.height);
        const canvasContext = canvas.getContext('2d');
        if (!canvasContext) throw new Error('браузер не дал холст');
        await page.render({ canvasContext, viewport, annotationMode: pdfjs.AnnotationMode.DISABLE }).promise;
        return canvas;
      },
      text: async (n) => (await pages[n - 1].getTextContent()).items.map((i) => ('str' in i ? i.str : '')).join(' ').replace(/\s+/g, ' ').trim(),
      close,
    };
  } catch (e) {
    close();
    throw e;
  } finally {
    clearTimeout(timer);
  }
}
