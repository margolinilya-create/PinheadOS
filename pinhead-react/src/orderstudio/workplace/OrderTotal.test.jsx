import { describe, it, expect, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import OrderTotal from './OrderTotal';
import { newSalesItem, newSalesOrder } from '../model/factory';
import { useStore } from '../../store/useStore';
import { PRICES } from '../../data/prices';
import { priceOrder } from '../pricing/priceOrder';
import { rulesFromPrices } from '../screens/useOrderPrice';
import { SKU_CATALOG_DEFAULT } from '../../data/skuCatalog';
import { FABRICS_CATALOG_DEFAULT, TRIM_CATALOG_DEFAULT } from '../../data/fabricsCatalog';
import { EXTRAS_CATALOG_DEFAULT } from '../../data/extras';

const item = (patch) => newSalesItem({
  kind: 'blank',
  product_type: 'Футболка',
  size_grid: { sizes: ['M'], rows: [{ color: 'Чёрный', sizes: { M: 10 } }] },
  ...patch,
});

/** Расчёт-заглушка: разбивка «Из чего сложилась цена» рисуется только с ценой */
const priceOf = (order) => ({
  items: order.items.map((it) => ({ key: it.key, qty: 10, unit: 500, total: 5000, issues: [], labels_unit: 0, pack_unit: 0, manual: false })),
  total: 5000, prep_total: 0, discount_amount: 0, margin: 1000, margin_pct: 0.2,
});

const renderSummary = (order, price = priceOf(order), extra = {}) => render(
  <MemoryRouter>
    <OrderTotal order={order} price={price} readOnly={false} itemHref={(k) => `/sales/1?item=${k}`} onDiscount={() => {}} onItemChange={() => {}} {...extra} />
  </MemoryRouter>,
);

afterEach(() => useStore.setState({ prices: PRICES }));

describe('OrderTotal — подпись упаковки из «Справочников заказа» (веха 4)', () => {
  it('переименованный в админке вид упаковки виден в сводке', () => {
    useStore.setState({
      prices: { ...PRICES, packOptions: [{ key: 'zip', name: 'ЗИП-лок с бегунком', price: 45 }] },
    });
    renderSummary(newSalesOrder({ packaging: 'zip', items: [item({ packaging: 'inherit' })] }));
    expect(screen.getByText('Упаковка: ЗИП-лок с бегунком')).toBeInTheDocument();
  });

  it('у позиции своя упаковка — её подпись, а не заказа', () => {
    useStore.setState({
      prices: { ...PRICES, packOptions: [{ key: 'bopp', name: 'Пакет БОПП 30 мкм', price: 20 }] },
    });
    renderSummary(newSalesOrder({ packaging: 'zip', items: [item({ packaging: 'bopp' })] }));
    expect(screen.getByText('Упаковка: Пакет БОПП 30 мкм')).toBeInTheDocument();
  });

  it('без упаковки — строки нет', () => {
    renderSummary(newSalesOrder({ packaging: 'none', items: [item({ packaging: 'inherit' })] }));
    expect(screen.queryByText(/^Упаковка:/)).not.toBeInTheDocument();
  });
});

describe('OrderTotal — предупреждение о марже (порог из «Правил цены»)', () => {
  const CAT = {
    skuCatalog: SKU_CATALOG_DEFAULT,
    fabricsCatalog: FABRICS_CATALOG_DEFAULT,
    trimCatalog: TRIM_CATALOG_DEFAULT,
    extrasCatalog: EXTRAS_CATALOG_DEFAULT,
    usdRate: 92,
  };
  const order = newSalesOrder({
    items: [newSalesItem({
      kind: 'sku',
      sku_code: SKU_CATALOG_DEFAULT[2].code,
      fabric_code: 'medas-kulirnaya-100-160',
      size_grid: { sizes: ['S', 'M'], rows: [{ color: 'Чёрный', sizes: { S: 20, M: 20 } }] },
    })],
  });
  /** Цена так же, как в рабочем месте: правила — из прайса (`rulesFromPrices`) */
  const priced = (extra) => {
    const P = { ...PRICES, ...extra };
    return priceOrder(order, P, CAT, rulesFromPrices(P));
  };
  const WARNING = /Маржа ниже порога/;

  it('порог в процентах выше маржи — предупреждение', () => {
    const price = priced({ minMarginPct: 99 });
    expect(price.total).toBeGreaterThan(0);
    expect(price.margin_pct).toBeLessThan(0.99);
    renderSummary(order, price);
    expect(screen.getByText(WARNING)).toBeInTheDocument();
  });

  it('маржа выше порога — предупреждения нет (процент не принят за долю)', () => {
    const price = priced({ minMarginPct: 1 });
    expect(price.margin_pct).toBeGreaterThan(0.01);
    renderSummary(order, price);
    expect(screen.queryByText(WARNING)).not.toBeInTheDocument();
  });

  it('порог пуст — «не предупреждать»', () => {
    renderSummary(order, priced({ minMarginPct: null }));
    expect(screen.queryByText(WARNING)).not.toBeInTheDocument();
  });
});

describe('OrderTotal — своя цена изделия в закрытом заказе', () => {
  const show = (patch, readOnly) => {
    const it_ = item(patch);
    renderSummary(newSalesOrder({ items: [it_] }), null, { item: it_, readOnly });
  };

  it('ручной цены нет — раскрытия нет', () => {
    show({}, true);
    expect(screen.queryByText('Поставить свою цену')).toBeNull();
    expect(screen.queryByLabelText('Ручная цена за штуку')).toBeNull();
  });

  it('ручная цена задана — видна, поле закрыто', () => {
    show({ manual_unit_price: 900 }, true);
    expect(screen.getByText('Цена поставлена вручную')).toBeInTheDocument();
    expect(screen.getByLabelText('Ручная цена за штуку')).toBeDisabled();
  });

  it('в черновике без ручной цены — «Поставить свою цену»', () => {
    show({}, false);
    expect(screen.getByText('Поставить свою цену')).toBeInTheDocument();
    expect(screen.getByLabelText('Ручная цена за штуку')).toBeEnabled();
  });
});
