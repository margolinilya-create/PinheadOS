import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { newSalesItem, newSalesOrder } from '../../model/factory';
import KpButton, { MSG_KP_CATALOGS, MSG_KP_EMPTY } from './KpButton';

const h = vi.hoisted(() => ({ build: vi.fn(), save: vi.fn(), error: vi.fn(), warning: vi.fn() }));
vi.mock('../../../store/useToastStore', () => ({ toast: { error: h.error, warning: h.warning, success: vi.fn() } }));
vi.mock('../pdf/kpPdf', () => ({ buildKpPdf: h.build }));
vi.mock('../kp/kpMockups', () => ({ kpMockupLoader: () => async () => null }));
/** jsdom без matchMedia и blob-ссылок */
beforeEach(() => {
  vi.stubGlobal('matchMedia', (q) => ({ matches: q.includes('reduced-motion'), media: q, addEventListener() {}, removeEventListener() {} }));
  URL.createObjectURL = vi.fn(() => 'blob:pdf');
  URL.revokeObjectURL = vi.fn();
});
vi.mock('./PdfPages', () => ({ default: () => <div data-testid="pages" /> }));
vi.mock('../../../utils/saveBlob', () => ({ saveBlob: h.save }));

const PRICE = { items: [], subtotal: 0, prep_total: 0, discount_amount: 0, total: 0, cost_total: 0, margin: 0, margin_pct: 0, below_threshold: false, incomplete: false };

beforeEach(() => { h.build.mockReset(); h.save.mockReset(); h.error.mockReset(); h.warning.mockReset(); });

describe('КП для клиента (веха 5в, Э6)', () => {
  it('без изделий — кнопка недоступна с причиной', () => {
    render(<KpButton order={newSalesOrder({ number: 'PH-1' })} price={PRICE} catalogs={null} today="2026-10-26" />);
    const btn = screen.getByRole('button', { name: 'Скачать КП' });
    expect(btn).toHaveAttribute('aria-disabled', 'true');
    expect(btn).toHaveAccessibleDescription(MSG_KP_EMPTY);
    fireEvent.click(btn);
    expect(h.warning).toHaveBeenCalledWith(MSG_KP_EMPTY);
    expect(h.build).not.toHaveBeenCalled();
  });
  it('справочники не загрузились — предупреждение, КП с кодами обработок не собирается', () => {
    render(<KpButton order={newSalesOrder({ number: 'PH-1', items: [newSalesItem()] })} price={PRICE} catalogs={null} today="2026-10-26" />);
    fireEvent.click(screen.getByRole('button', { name: 'Скачать КП' }));
    expect(h.warning).toHaveBeenCalledWith(MSG_KP_CATALOGS);
    expect(h.build).not.toHaveBeenCalled();
  });
  it('сначала просмотр, скачивается по кнопке в окне — тот же файл', async () => {
    const blob = new Blob(['%PDF']);
    h.build.mockResolvedValueOnce(blob);
    render(<KpButton order={newSalesOrder({ number: 'PH-1234', items: [newSalesItem()] })} price={PRICE} catalogs={{ extrasCatalog: [] }} today="2026-10-26" />);
    fireEvent.click(screen.getByRole('button', { name: 'Скачать КП' }));
    expect(await screen.findByRole('dialog', { name: 'Коммерческое предложение' })).toBeInTheDocument();
    await screen.findByTestId('pages');
    expect(h.save).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Скачать PDF' }));
    expect(h.save).toHaveBeenCalledWith(blob, 'PH-1234-KP.pdf');
    fireEvent.click(screen.getByRole('button', { name: 'Закрыть' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });
  it('отказ с причиной — ее текстом в окне; «Повторить» собирает заново', async () => {
    h.build.mockRejectedValueOnce(Object.assign(new Error('в тексте есть знаки, которых нет в шрифте PDF: ☕'), { kp: true }));
    h.build.mockResolvedValueOnce(new Blob(['%PDF']));
    render(<KpButton order={newSalesOrder({ number: 'PH-1', items: [newSalesItem()] })} price={PRICE} catalogs={{ extrasCatalog: [] }} today="2026-10-26" />);
    fireEvent.click(screen.getByRole('button', { name: 'Скачать КП' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('КП не собрано: в тексте есть знаки, которых нет в шрифте PDF: ☕');
    expect(screen.getByRole('button', { name: 'Скачать PDF' })).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Повторить' }));
    expect(await screen.findByTestId('pages')).toBeInTheDocument();
  });
});
