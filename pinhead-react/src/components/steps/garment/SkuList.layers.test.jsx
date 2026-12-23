import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import SkuList from './SkuList';
import FabricGrid from './FabricGrid';
import { useStore } from '../../../store/useStore';
import { SKU_CATALOG_DEFAULT } from '../../../data/skuCatalog';
import { FABRICS_CATALOG_DEFAULT } from '../../../data/fabricsCatalog';

beforeEach(() => {
  useStore.getState().resetItemFields();
  useStore.setState({ skuCatalog: SKU_CATALOG_DEFAULT, fabricsCatalog: FABRICS_CATALOG_DEFAULT });
});

describe('просмотр фото модели', () => {
  const openPhoto = () => {
    const [first, ...rest] = SKU_CATALOG_DEFAULT;
    useStore.setState({ skuCatalog: [{ ...first, photos: ['a.jpg', 'b.jpg'] }, ...rest] });
    render(<SkuList />);
    fireEvent.click(screen.getByRole('button', { name: `Подробнее: ${first.name}` }));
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
