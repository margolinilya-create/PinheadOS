import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import SkuList from './SkuList';
import FabricGrid from './FabricGrid';
import { useStore } from '../../../store/useStore';
import { extrasForSku } from '../../../utils/skuRules';
import { getSkuFromPrice } from '../../../utils/pricing';
import { SKU_CATALOG_DEFAULT } from '../../../data/skuCatalog';
import { FABRICS_CATALOG_DEFAULT } from '../../../data/fabricsCatalog';

// Сама картинка проверена в GarmentPic.test.jsx; здесь — какую модель и как её просят нарисовать
vi.mock('../../../orderstudio/screens/orders/GarmentPic', () => ({
  default: ({ item, own, fallback }) => (own && item.sku_code.startsWith('SH-') ? fallback : <img src={`flat:${item.sku_code}`} alt="" />),
}));

beforeEach(() => {
  useStore.getState().resetItemFields();
  useStore.setState({ skuCatalog: SKU_CATALOG_DEFAULT, fabricsCatalog: FABRICS_CATALOG_DEFAULT });
});

describe('просмотр фото модели', () => {
  const openPhoto = () => {
    const [first, ...rest] = SKU_CATALOG_DEFAULT;
    const withPhotos = { ...first, photos: ['a.jpg', 'b.jpg'] };
    useStore.setState({ skuCatalog: [withPhotos, ...rest] });
    useStore.getState().selectSku(withPhotos);
    render(<SkuList />);
    fireEvent.click(screen.getByRole('button', { name: /^Табель мер/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Открыть фото 1' }));
  };

  it('Escape закрывает только фото, панель с подробностями остаётся', () => {
    openPhoto();
    fireEvent.keyDown(document.activeElement, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Фото изделия' })).toBeNull();
    expect(screen.getByRole('dialog', { name: /^Подробности:/ }).inert).toBeFalsy();
  });

  it('стрелки листают фото, Tab не выходит из просмотра', () => {
    openPhoto();
    const box = screen.getByRole('dialog', { name: 'Фото изделия' });
    fireEvent.keyDown(document.activeElement, { key: 'ArrowRight' });
    expect(box).toHaveTextContent('2 / 2');
    within(box).getByRole('button', { name: 'Закрыть фото' }).focus();
    fireEvent.keyDown(document.activeElement, { key: 'Tab' });
    expect(box).toContainElement(document.activeElement);
  });
});

describe('плитка модели', () => {
  const tile = (code) => [...document.querySelectorAll('button')].find((b) => b.querySelector('small')?.textContent.startsWith(`${code},`));
  const pic = (code) => tile(code).querySelector('img')?.getAttribute('src');

  it('чертёж своей модели, у шорт — «Нет силуэта», и выбрать их можно', () => {
    render(<SkuList />);
    for (const code of ['P-001', 'P-005', 'BM-001']) expect(pic(code)).toBe(`flat:${code}`);
    expect(tile('SH-001')).toHaveTextContent('Нет силуэта');
    fireEvent.click(tile('SH-001'));
    expect(useStore.getState().sku.code).toBe('SH-001');
  });

  it('фото из каталога важнее чертежа', () => {
    useStore.setState({ skuCatalog: SKU_CATALOG_DEFAULT.map((s) => (s.code === 'P-001' ? { ...s, photos: ['p.jpg'] } : s)) });
    render(<SkuList />);
    expect(pic('P-001')).toBe('p.jpg');
  });

  it('цена «от» — из рабочего расчёта; кнопок-глаз нет', () => {
    render(<SkuList />);
    const s = SKU_CATALOG_DEFAULT.find((x) => x.code === 'P-001');
    const { trimCatalog, usdRate } = useStore.getState();
    const price = getSkuFromPrice(s, null, FABRICS_CATALOG_DEFAULT, trimCatalog, usdRate);
    expect(price).toBeGreaterThan(0);
    expect(tile('P-001').textContent).toContain(price.toLocaleString('ru-RU'));
    expect(screen.queryByRole('button', { name: /Подробнее/ })).toBeNull();
  });

  it('модель выбрана — открыта её группа, выбранная отмечена', () => {
    useStore.getState().selectSku(SKU_CATALOG_DEFAULT.find((s) => s.code === 'P-001'));
    render(<SkuList />);
    expect(tile('P-001')).toHaveAttribute('aria-pressed', 'true');
    expect(tile('BM-001')).toBeUndefined();
  });

  it('замена на модель той же группы оставляет ткань, цвет и подходящие обработки', () => {
    const [a, b] = SKU_CATALOG_DEFAULT.filter((s) => s.category === 'hoodies');
    useStore.getState().selectSku(a);
    const fabric = FABRICS_CATALOG_DEFAULT.find((f) => f.forCategories.includes('hoodies')).code;
    const { extrasCatalog } = useStore.getState();
    const extra = extrasForSku(b, extrasForSku(a, extrasCatalog))[0].code;
    useStore.setState({ fabric, color: '40-01', extras: [extra, 'нет-такой'] });
    render(<SkuList />);
    fireEvent.click(tile(b.code));
    expect(useStore.getState()).toMatchObject({ sku: { code: b.code }, fabric, color: '40-01', extras: [extra] });
  });

  it('заказ отправлен — модель строкой, каталога нет', () => {
    useStore.getState().selectSku(SKU_CATALOG_DEFAULT.find((s) => s.code === 'P-001'));
    render(<SkuList readOnly />);
    expect(screen.getByTestId('sku-chosen')).toHaveTextContent('P-001');
    expect(screen.queryByRole('group', { name: 'Группы изделий' })).toBeNull();
  });
});

describe('плитки в браузере с IntersectionObserver', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('модель с фото не роняет раздел, следят только за чертежами', () => {
    const watched = [];
    // Как в браузере: не элемент — TypeError
    vi.stubGlobal('IntersectionObserver', class {
      observe(el) {
        if (!(el instanceof Element)) throw new TypeError("parameter 1 is not of type 'Element'");
        watched.push(el);
      }
      disconnect() {}
    });
    const [withPhoto, drawn] = SKU_CATALOG_DEFAULT;
    useStore.setState({ skuCatalog: [{ ...withPhoto, photos: ['p.jpg'] }, drawn] });
    const { container } = render(<SkuList />);
    expect(container.querySelector('img[src="p.jpg"]')).not.toBeNull();
    expect(watched).toHaveLength(1);
  });
});

describe('каталог моделей по слоям', () => {
  it('сначала первый слой, потом второй, затем верхняя одежда, низ и аксессуары', () => {
    render(<SkuList />);
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      'Первый слой', 'Второй слой', 'Верхняя одежда, низ и\u00a0аксессуары',
    ]);
    const groups = within(screen.getByRole('group', { name: 'Группы изделий' })).getAllByRole('button').map((b) => b.firstChild.textContent);
    expect(groups).toEqual(['Все', 'Футболки', 'Лонгсливы', 'Поло и\u00a0регбийки', 'Свитшоты', 'Халф-зипы', 'Худи', 'Зип-худи и\u00a0олимпийки', 'Бомберы', 'Штаны', 'Шорты', 'Аксессуары']);
  });

  it('олимпийка — рядом с зип-худи, а не с поло', () => {
    render(<SkuList />);
    fireEvent.click(screen.getByRole('button', { name: /^Поло и\s+регбийки/ }));
    expect(screen.queryByText('Олимпийка Free Fit')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /^Зип-худи и\s+олимпийки/ }));
    expect(screen.getByText('Олимпийка Free Fit')).toBeInTheDocument();
  });

  it('ткани олимпийки — как у зип-худи; категория модели остаётся прежней', () => {
    const sku = SKU_CATALOG_DEFAULT.find((s) => s.code === 'OL-001');
    useStore.getState().selectSku(sku);
    render(<FabricGrid />);
    fireEvent.click(screen.getByRole('button', { name: /^Стандарт/ }));
    const own = FABRICS_CATALOG_DEFAULT.filter((f) => f.forCategories.includes('ziphoodies') && f.density >= 320 && f.density <= 360);
    expect(own.length).toBeGreaterThan(0);
    for (const f of own) expect(screen.getAllByText(f.name).length).toBeGreaterThan(0);
    expect(useStore.getState().sku.category).toBe('polo');
  });
});
