import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { newSalesItem, newSalesOrder } from '../../model/factory';
import { fixtureCatalogs } from '../../fixtures/loadFixture.testutil';
import TzDialog from './TzDialog';

/** Окно ТЗ: движок PDF и просмотр листов — заглушки (`tzPdf.test.ts`, сценарии браузера) */
const h = vi.hoisted(() => ({ save: vi.fn(), download: vi.fn(), error: vi.fn() }));
vi.mock('./PdfPages', () => ({ default: () => <div data-testid="pages" /> }));
vi.mock('../../../utils/saveBlob', () => ({ saveBlob: h.save }));
vi.mock('../../api/artworks', () => ({ downloadArtwork: h.download }));
vi.mock('../../../store/useToastStore', () => ({ toast: { error: h.error } }));

const engine = { buildTzPdf: vi.fn(), buildAllTzPdf: vi.fn() };
const catalogs = fixtureCatalogs();
const item = (patch) => newSalesItem({
  key: 'a', sku_code: 'TEE', product_type: 'Футболка', fabric_code: 'medas-kulirnaya-100-180',
  size_grid: { sizes: ['M'], rows: [{ color: 'Чёрный', sizes: { M: 10 } }] }, ...patch,
});
const TWO = [item(), item({ key: 'b', sku_code: 'HOOD', product_type: 'Худи' })];
const order = (patch) => newSalesOrder({ id: 'o-1', number: 'PH-0042', items: TWO, ...patch });
const SENT = { status: 'ready_to_launch', sent_at: '2026-10-18T09:00:00Z' };
const props = { itemKey: 'a', catalogs, today: '2026-10-18', appOrigin: 'https://os.example.test', loadEngine: async () => engine, onClose: () => {} };
const show = (o, over) => render(<TzDialog order={o} {...props} {...over} />);
const builtFor = (n) => engine.buildTzPdf.mock.calls[n][0].groups[0].items[0].key;

beforeEach(() => {
  [h.save, h.download, h.error, engine.buildTzPdf, engine.buildAllTzPdf].forEach((f) => f.mockReset());
  engine.buildTzPdf.mockImplementation(async () => ({ blob: new Blob(['%PDF']) }));
  vi.stubGlobal('matchMedia', (q) => ({ matches: q.includes('reduced-motion'), media: q, addEventListener() {}, removeEventListener() {} }));
  URL.createObjectURL = vi.fn(() => 'blob:tz');
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => { vi.unstubAllGlobals(); });

describe('TzDialog', () => {
  it('открывается ТЗ выбранного изделия; соседнее — одной кнопкой, повторно не собирается', async () => {
    show(order(), { itemKey: 'b' });
    expect(screen.getByRole('dialog', { name: 'ТЗ: Худи' })).toBeInTheDocument();
    await screen.findByTestId('pages');
    expect(builtFor(0)).toBe('b');
    fireEvent.click(screen.getByRole('button', { name: /^1\. Футболка/ }));
    expect(screen.getByRole('dialog', { name: 'ТЗ: Футболка' })).toBeInTheDocument();
    await screen.findByTestId('pages');
    expect(builtFor(1)).toBe('a');
    fireEvent.click(screen.getByRole('button', { name: /^2\. Худи/ }));
    await screen.findByTestId('pages');
    expect(engine.buildTzPdf).toHaveBeenCalledTimes(2);
    fireEvent.click(screen.getByRole('button', { name: 'Скачать PDF' }));
    expect(h.save).toHaveBeenCalledWith(expect.any(Blob), 'PH-0042-TZ-2-preview.pdf');
  });

  it('автосохранение под открытым окном файл не пересобирает', async () => {
    const { rerender } = show(order());
    await screen.findByTestId('pages');
    rerender(<TzDialog order={order({ updated_at: 'v2' })} {...props} />);
    await act(async () => {});
    expect(engine.buildTzPdf).toHaveBeenCalledTimes(1);
  });

  it('одно изделие — без списка и «Все ТЗ одним файлом»', async () => {
    show(order({ items: [item()] }));
    await screen.findByTestId('pages');
    expect(screen.queryByRole('group', { name: 'ТЗ изделий заказа' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Все ТЗ одним файлом' })).toBeNull();
  });

  it('черновик: «Все ТЗ одним файлом» собирает все группы', async () => {
    engine.buildAllTzPdf.mockResolvedValue(new Blob(['%PDF']));
    show(order());
    fireEvent.click(screen.getByRole('button', { name: 'Все ТЗ одним файлом' }));
    await waitFor(() => expect(h.save).toHaveBeenCalledWith(expect.any(Blob), 'PH-0042-TZ-all-draft.pdf'));
    expect(engine.buildAllTzPdf.mock.calls[0][0].groups).toHaveLength(2);
  });

  it('отказ сборки — его текст, «Повторить» собирает заново', async () => {
    engine.buildTzPdf.mockRejectedValueOnce(Object.assign(new Error('шрифт не загрузился'), { name: 'TzPdfError' }));
    show(order());
    expect(await screen.findByRole('alert')).toHaveTextContent('ТЗ не собрано: шрифт не загрузился');
    fireEvent.click(screen.getByRole('button', { name: 'Повторить' }));
    expect(await screen.findByTestId('pages')).toBeInTheDocument();
  });

  it('после отправки — записанный файл, новой сборки нет', async () => {
    h.download.mockResolvedValue(new Blob(['%PDF']));
    show(order({ ...SENT, items: [item({ tz_pdf_path: 'o-1/tz/a.pdf' }), TWO[1]] }), { catalogs: null });
    await screen.findByTestId('pages');
    expect(h.download).toHaveBeenCalledWith('o-1', 'o-1/tz/a.pdf');
    fireEvent.click(screen.getByRole('button', { name: /^2\. Худи/ }));
    expect(screen.getByText(/PDF этого ТЗ не\s?записан/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Скачать PDF' })).toHaveAttribute('aria-disabled', 'true');
    expect(engine.buildTzPdf).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Все ТЗ одним файлом' })).toBeNull();
  });
});
