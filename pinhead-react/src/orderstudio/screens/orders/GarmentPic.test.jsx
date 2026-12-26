import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import GarmentPic from './GarmentPic';

const flat = vi.hoisted(() => ({ flatPicture: vi.fn() }));
vi.mock('./flatPicture', () => flat);

const catalogs = { skuCatalog: [{ code: 'T-004', name: 'Футболка', category: 'tshirts' }], suppliers: [], fabricsCatalog: [] };
const item = { sku_code: 'T-004', fabric_code: '', size_grid: { sizes: ['M'], rows: [{ color: 'Белый', sizes: { M: 1 } }] } };
const src = (c) => c.querySelector('img')?.getAttribute('src');

describe('GarmentPic — картинка изделия на ленте и доске', () => {
  beforeEach(() => { flat.flatPicture.mockReset(); });

  it('пока чертёж грузится — пусто, затем чертёж модели', async () => {
    flat.flatPicture.mockResolvedValue('blob:tee');
    const { container } = render(<GarmentPic item={item} catalogs={catalogs} />);
    expect(src(container)).toBeUndefined();
    await waitFor(() => expect(src(container)).toBe('blob:tee'));
  });

  it.each([['чертежа нет', () => Promise.resolve(null)], ['чертёж не открылся', () => Promise.reject(new Error('сеть'))]])('%s — общий рисунок вида изделия', async (_n, answer) => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    flat.flatPicture.mockImplementation(answer);
    const { container } = render(<GarmentPic item={item} catalogs={catalogs} />);
    await waitFor(() => expect(src(container)).toBeTruthy());
    expect(src(container)).not.toContain('blob:');
  });

  it('own: чертежа нет — запасная подпись, а не общий рисунок', async () => {
    flat.flatPicture.mockResolvedValue(null);
    const { container } = render(<GarmentPic item={item} catalogs={catalogs} own fallback={<i />} />);
    await waitFor(() => expect(container.querySelector('i')).not.toBeNull());
    expect(src(container)).toBeUndefined();
  });

  it('модели нет — запасной значок, чертёж не ищем', () => {
    const { container } = render(<GarmentPic item={{ ...item, sku_code: '' }} catalogs={catalogs} fallback={<i data-testid="none" />} />);
    expect(container.querySelector('i')).not.toBeNull();
    expect(flat.flatPicture).not.toHaveBeenCalled();
  });
});
