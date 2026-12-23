import { describe, it, expect, vi } from 'vitest';
import { askPdfPage, getPdfPick, mountPdfPickHost, subscribePdfPick } from './pdfPick';

const pages = { total: 3, thumb: async () => null };

describe('запрос «Выберите макет»', () => {
  it('без окна на экране — сразу отказ, очередь PDF не виснет', async () => {
    await expect(askPdfPage(pages)).resolves.toBe('no-host');
  });

  it('ответ окна закрывает запрос и будит подписчиков', async () => {
    const unmount = mountPdfPickHost();
    const spy = vi.fn();
    const off = subscribePdfPick(spy);
    const answer = askPdfPage(pages);
    getPdfPick()!.answer(2);
    await expect(answer).resolves.toBe(2);
    expect(getPdfPick()).toBeNull();
    expect(spy).toHaveBeenCalledTimes(2);
    off();
    unmount();
  });

  it('окно ушло с экрана — отмена', async () => {
    const unmount = mountPdfPickHost();
    const answer = askPdfPage(pages);
    unmount();
    await expect(answer).resolves.toBeNull();
  });
});
