import { useState } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import LabelCards from './LabelCards';
import { useStore } from '../../store/useStore';
import { useSalesStore } from '../store/useSalesStore';
import { LABEL_LIBRARY_SEED } from '../catalog/seeds';
import { newSalesItem, newSalesLabel, newSalesOrder } from '../model/factory';

const { storeFile, toast } = vi.hoisted(() => ({ storeFile: vi.fn(), toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock('../design/assets/useAddArtwork', () => ({ storeFile }));
vi.mock('../../store/useToastStore', () => ({ toast }));
vi.mock('../api/artworks', async (original) => ({ ...(await original()), artworkSignedUrl: vi.fn(async () => 'blob:макет') }));

const ORDER = '11111111-1111-4111-8111-111111111111';
const ART = `orders/${ORDER}/label/22222222-2222-4222-8222-222222222222-birka.png`;

/** Карточки поверх настоящего заказа: правка бирок идёт в стор, как на экране */
function show(labels, props = {}) {
  const item = newSalesItem({ labels: labels.map((l) => newSalesLabel(l)) });
  useSalesStore.setState({ current: { ...newSalesOrder(), id: ORDER, status: 'draft', items: [item] } });
  const Screen = () => {
    const live = useSalesStore((s) => s.current.items[0].labels);
    const [writes, setWrites] = useState(0);
    return (
      <>
        <output>{writes}</output>
        <LabelCards
          labels={live}
          onChange={(next) => {
            setWrites((n) => n + 1);
            useSalesStore.setState((s) => ({ current: { ...s.current, items: [{ ...s.current.items[0], labels: next }] } }));
          }}
          {...props}
        />
      </>
    );
  };
  render(<Screen />);
}
const labels = () => useSalesStore.getState().current.items[0].labels;
const kind = (name) => within(screen.getByRole('group', { name }));
const file = (name) => new File(['x'], name);

beforeEach(() => {
  vi.clearAllMocks();
  useSalesStore.setState({ sending: false, saveState: 'clean' });
  useStore.setState({ labelLibrary: LABEL_LIBRARY_SEED });
});

describe('LabelCards', () => {
  it('нажатие добавляет бирку, повторное убирает, следующее возвращает её с полями', () => {
    show([]);
    const card = () => screen.getByRole('button', { name: /^Размерник/ });
    fireEvent.click(card());
    expect(card()).toHaveAttribute('aria-pressed', 'true');
    fireEvent.change(screen.getByRole('textbox', { name: 'Где' }), { target: { value: 'Горловина' } });
    fireEvent.click(card());
    expect(labels()).toEqual([]);
    fireEvent.click(card());
    expect(labels()).toMatchObject([{ label_type: 'size', place: 'Горловина' }]);
  });

  it('другой вариант того же вида меняет бирку, а не добавляет вторую; поля и материал остаются', () => {
    show([{ label_type: 'hangtag', variant_id: 'standard', place: 'Шов' }]);
    fireEvent.click(kind('Хэнгтег').getByRole('button', { name: /^Свой/ }));
    expect(labels()).toMatchObject([{ label_type: 'hangtag', variant_id: 'custom', place: 'Шов' }]);
    expect(labels()).toHaveLength(1);
  });

  it('брендовых бирок несколько сразу: у каждой свои поля; сняли одну — другая на месте, вернули — с полями', () => {
    show([{ label_type: 'brand', variant_id: 'standard:canvas', place: 'Шов' }]);
    const own = () => kind('Брендовая бирка').getByRole('button', { name: /^Своя/ });
    fireEvent.click(own());
    expect(labels()).toMatchObject([{ variant_id: 'standard:canvas', place: 'Шов' }, { variant_id: 'custom', place: '' }]);
    expect(own()).toHaveAttribute('aria-pressed', 'true');
    const second = () => within(screen.getByRole('group', { name: 'Бирка 2, своя (дизайн клиента)' }));
    fireEvent.change(second().getByRole('textbox', { name: 'Где' }), { target: { value: 'Рукав' } });
    fireEvent.change(second().getByRole('combobox', { name: 'Материал' }), { target: { value: 'polyester' } });
    fireEvent.click(own());
    expect(labels()).toMatchObject([{ variant_id: 'standard:canvas', place: 'Шов' }]);
    fireEvent.click(own());
    expect(labels()).toMatchObject([{ place: 'Шов' }, { variant_id: 'custom:polyester', place: 'Рукав' }]);
  });

  it('старый заказ: брендовая без варианта — карточка «Стандартная»; вторая того же варианта — строкой', () => {
    show([{ label_type: 'brand' }, { label_type: 'brand', variant_id: 'standard:canvas' }]);
    expect(kind('Брендовая бирка').getAllByRole('button', { pressed: true })).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Удалить' })).toBeInTheDocument();
    expect(screen.getByText('0', { selector: 'output' })).toBeInTheDocument();
  });

  it('схема: выбрали плиткой, сменили, убрали; фокус не теряется', () => {
    show([{ label_type: 'size' }]);
    const scheme = within(screen.getByRole('group', { name: 'Схема притачивания' }));
    fireEvent.click(scheme.getByRole('button', { name: 'Левый рукав' }));
    expect(labels()[0].attach_scheme).toBe('left-sleeve');
    expect(scheme.queryByRole('button', { name: 'Правый рукав' })).toBeNull();
    expect(scheme.getByRole('button', { name: 'Сменить схему' })).toHaveFocus();
    fireEvent.click(scheme.getByRole('button', { name: 'Сменить схему' }));
    fireEvent.click(scheme.getByRole('button', { name: 'Правый рукав' }));
    expect(labels()[0].attach_scheme).toBe('right-sleeve');
    fireEvent.click(scheme.getByRole('button', { name: 'Убрать схему' }));
    expect(labels()[0].attach_scheme).toBe('');
  });

  it('своя схема файлом: путь — в бирку, выбранная схема снимается; убрали — снова плитки', async () => {
    storeFile.mockResolvedValue({ path: ART });
    show([{ label_type: 'size', attach_scheme: 'waist' }]);
    fireEvent.click(screen.getByRole('button', { name: 'Сменить схему' }));
    fireEvent.change(screen.getByLabelText('Файл своей схемы'), { target: { files: [file('birka.png')] } });
    await waitFor(() => expect(labels()[0]).toMatchObject({ attach_image_path: ART, attach_scheme: '', preview_paths: [] }));
    fireEvent.click(screen.getByRole('button', { name: 'Убрать файл своей схемы' }));
    expect(labels()[0].attach_image_path).toBe('');
    expect(screen.getByRole('button', { name: 'Левый рукав' })).toBeInTheDocument();
  });

  it('показ ничего не пишет; снятый вид не предлагается, но в заказе остаётся', () => {
    useStore.setState({ labelLibrary: { ...LABEL_LIBRARY_SEED, kinds: LABEL_LIBRARY_SEED.kinds.map((k) => (['patch', 'sticker'].includes(k.type) ? { ...k, active: false } : k)) } });
    show([{ label_type: 'patch' }, { label_type: 'composition' }]);
    expect(screen.getByRole('button', { name: /^Флажок \/ патч \(снят с\sпродажи\)/ })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByRole('button', { name: /^Стикер на упаковку/ })).toBeNull();
    expect(screen.getByText('0', { selector: 'output' })).toBeInTheDocument();
  });

  it('вторая бирка того же вида и вид не из библиотеки — строками, со своим номером', () => {
    show([{ label_type: 'size' }, { label_type: 'size', place: 'Рукав' }, { label_type: 'old_kind' }]);
    expect(screen.getByText(/^Бирка 2/)).toBeInTheDocument();
    expect(screen.getByText(/^Бирка 3/)).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: 'Удалить' })[0]);
    expect(labels().map((l) => l.label_type)).toEqual(['size', 'old_kind']);
  });

  it('макет: файл уходит в заказ как бирка, путь пишется в неё; «Убрать» стирает', async () => {
    storeFile.mockResolvedValue({ path: ART });
    show([{ label_type: 'size' }]);
    fireEvent.change(screen.getByLabelText('Макет бирки'), { target: { files: [file('birka.png')] } });
    expect(await screen.findByText('birka.png')).toBeInTheDocument();
    expect(storeFile).toHaveBeenCalledWith(expect.any(File), ORDER, 'label');
    expect(labels()[0].preview_paths).toEqual([ART]);
    fireEvent.click(screen.getByRole('button', { name: 'Убрать макет бирки' }));
    expect(labels()[0].preview_paths).toEqual([]);
  });

  it('макет: WEBP не берём — производство его не примет', async () => {
    show([{ label_type: 'size' }]);
    fireEvent.change(screen.getByLabelText('Макет бирки'), { target: { files: [file('birka.webp')] } });
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Макет бирки — только PNG, JPG, SVG или PDF'));
    expect(storeFile).not.toHaveBeenCalled();
  });

  it('макет: бирку убрали, пока файл грузился, — чужую не трогаем, говорим об этом', async () => {
    let finish;
    storeFile.mockReturnValue(new Promise((resolve) => { finish = resolve; }));
    show([{ label_type: 'size' }, { label_type: 'care' }]);
    fireEvent.change(screen.getAllByLabelText('Макет бирки')[0], { target: { files: [file('birka.png')] } });
    fireEvent.click(screen.getByRole('button', { name: /^Размерник/ }));
    finish({ path: ART });
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Бирку убрали, пока файл загружался, — макет не добавлен'));
    expect(labels()).toMatchObject([{ label_type: 'care', preview_paths: [] }]);
  });

  it('макет: заказ отправляется — новый файл не принят, и об этом сказано', async () => {
    storeFile.mockResolvedValue({ path: ART });
    show([{ label_type: 'size' }]);
    useSalesStore.setState({ sending: true });
    fireEvent.change(screen.getByLabelText('Макет бирки'), { target: { files: [file('birka.png')] } });
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Макет бирки не сохранён: заказ отправляется или закрыт для правок'));
    expect(labels()[0].preview_paths).toEqual([]);
  });

  it('«Бланк» — макет не нужен; заказ в работе — только то, что выбрано, без кнопок', () => {
    show([{ label_type: 'size', blank: true }, { label_type: 'hangtag', variant_id: 'custom', preview_paths: [ART] }], { readOnly: true });
    expect(screen.queryByLabelText('Макет бирки')).toBeNull();
    expect(screen.getByText('birka.png')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Убрать макет бирки' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Составник/ })).toBeNull();
    expect(screen.getByRole('button', { name: /^Размерник/ })).toBeDisabled();
  });
});
