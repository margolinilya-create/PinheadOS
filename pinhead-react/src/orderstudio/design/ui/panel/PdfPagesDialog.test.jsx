import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import PdfPagesDialog from './PdfPagesDialog';

const pick = (over = {}) => ({
  id: 1,
  pages: { total: 12, thumb: vi.fn(async (n) => (n === 2 ? null : `data:image/png;base64,${n}`)) },
  answer: vi.fn(),
  ...over,
});
afterEach(() => vi.unstubAllGlobals());

describe('окно «Выберите макет»', () => {
  it('кнопка на каждую страницу; выбор отвечает номером', async () => {
    const p = pick();
    render(<PdfPagesDialog pick={p} />);
    expect(screen.getByRole('dialog', { name: 'Выберите макет' })).toBeTruthy();
    expect(screen.getAllByRole('button', { name: /^Страница \d+ из 12$/ })).toHaveLength(12);
    await waitFor(() => expect(screen.getByText('Не открылась')).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: 'Страница 3 из 12' }));
    await waitFor(() => expect(p.answer).toHaveBeenCalledWith(3));
  });

  it('Escape — отмена и не доходит до панели под окном', async () => {
    const p = pick();
    const outer = vi.fn();
    const { container } = render(<div><PdfPagesDialog pick={p} /></div>);
    container.firstChild.addEventListener('keydown', outer);
    fireEvent.keyDown(screen.getByRole('button', { name: 'Страница 1 из 12' }), { key: 'Escape' });
    await waitFor(() => expect(p.answer).toHaveBeenCalledWith(null));
    expect(outer).not.toHaveBeenCalled();
  });

  it('миниатюры рисуются только по мере появления', () => {
    const seen = [];
    vi.stubGlobal('IntersectionObserver', class {
      constructor(cb) { this.cb = cb; }
      observe(el) { seen.push(() => this.cb([{ isIntersecting: true, target: el }])); }
      disconnect() {}
    });
    const p = pick();
    render(<PdfPagesDialog pick={p} />);
    expect(p.pages.thumb).not.toHaveBeenCalled();
    seen[4]();
    expect(p.pages.thumb.mock.calls).toEqual([[5]]);
  });
});
