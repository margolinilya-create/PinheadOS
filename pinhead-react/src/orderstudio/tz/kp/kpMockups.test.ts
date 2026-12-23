import { beforeEach, describe, expect, it, vi } from 'vitest';
import { kpMockupLoader } from './kpMockups';
import { loadArtworkImage } from '../../design/assets/artworkImages';
import { loadFixture } from '../../fixtures/loadFixture.testutil';

vi.mock('../../design/assets/artworkImages', () => ({ loadArtworkImage: vi.fn() }));
vi.mock('../../design/ui/previewImages', () => ({ toPngDataUrl: (img: unknown) => (img ? 'data:image/png;base64,AAAA' : undefined) }));

const load = vi.mocked(loadArtworkImage);
beforeEach(() => { load.mockReset(); });

const custom = (path: string) => {
  const { order } = loadFixture('63886');
  const item = { ...order.items[0], spec: { mode: 'custom' as const, custom_pic: path } };
  return { order: { ...order, items: [item] }, key: item.key };
};

describe('kpMockupLoader — кастомное изделие', () => {
  it('в КП идёт превью, которое загрузил менеджер, в своих пропорциях', async () => {
    load.mockResolvedValue({ naturalWidth: 800, naturalHeight: 1000 } as HTMLImageElement);
    const { order, key } = custom('orders/o-1/look.pdf');
    const mock = await kpMockupLoader(order, null)(key);
    expect(load).toHaveBeenCalledWith(order.id, 'orders/o-1/look.pdf', true);
    expect(mock?.aspect).toBe(1.25);
    expect(mock?.svg).toContain('data:image/png;base64,AAAA');
  });

  it('картинка не скачалась — КП без картинки, а не отказ', async () => {
    load.mockResolvedValue(null);
    const { order, key } = custom('orders/o-1/look.png');
    expect(await kpMockupLoader(order, null)(key)).toBeNull();
  });
});
