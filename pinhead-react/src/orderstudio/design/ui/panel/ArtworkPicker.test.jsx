import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import ArtworkPicker from './ArtworkPicker';

describe('«Загрузить логотип»', () => {
  it('ничего не поставлено (отмена выбора страницы) — фокус вернулся на кнопку', async () => {
    const art = { addFile: vi.fn(async () => null), busy: false, blockedReason: '' };
    const { container } = render(<ArtworkPicker order={{ items: [] }} art={art} onAdded={vi.fn()} />);
    fireEvent.change(container.querySelector('input[type="file"]'), { target: { files: [new File(['x'], 'm.pdf')] } });
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Загрузить логотип' })));
  });
});
