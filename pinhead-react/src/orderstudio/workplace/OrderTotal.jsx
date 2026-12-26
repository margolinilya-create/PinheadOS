import { lazy, Suspense } from 'react';
import { Link } from 'react-router-dom';
import ErrorBoundary from '../../components/shared/ErrorBoundary';
import { Icon } from '../../ui/Icon';
import { HeadIcon } from '../../ui/kit';
import kit from '../../ui/kit.module.css';
import { typograph } from '../../utils/typograph';
import { useStore } from '../../store/useStore';
import { packPrice } from '../../utils/pricingCore';
import { getPrices } from '../../utils/pricing';
import { isManualLabel, isUnpricedLabel, labelTitle } from '../catalog/labels';
import { PACK_PRINT_NAME, customName } from '../model/itemSpec';
import { itemHref } from '../model/itemHref';
import { itemTitle } from '../model/itemOps';
import { itemPackaging } from '../pricing/priceOrder';
import BufferedInput from '../screens/BufferedInput';
import { formatMoney, parseMoney } from '../screens/fieldParse';
import { ISSUE_LABELS, packagingLabel, pct, rub, usePackagingOptions } from '../screens/labels';
import { itemsText } from '../screens/orders/orderFacts';
import DiscountField from './DiscountField';
import { itemQty, readySteps } from './itemSummary';
import styles from './Order.module.css';

/** Готовность, оплата и отправка — ленивый чанк (бюджет рабочего места) */
const TzSummary = lazy(() => import('../tz/ui/TzSummary'));

/** Что в изделии выбрано, а в цену не входит: цены в прайсе нет */
function useUnpriced(item, orderPack) {
  const labelLibrary = useStore((s) => s.labelLibrary);
  const prices = useStore((s) => s.prices) ?? getPrices();
  const labels = item.labels
    .filter((l) => isUnpricedLabel(labelLibrary, l) || (isManualLabel(labelLibrary, l) && !item.spec.brand_price))
    .map((l) => labelTitle(labelLibrary, l));
  const customPack = itemPackaging(item, orderPack) === 'other' && !packPrice(prices, 'other');
  return [...(item.spec.customs ?? []).map(customName), ...labels, ...(customPack ? ['Кастомная упаковка'] : [])];
}

/** Цена выбранного изделия: продажная. Маржу и себестоимость изделия здесь не показываем */
function ItemPrice({ item, price, orderPack, readOnly, onChange }) {
  const unpriced = useUnpriced(item, orderPack);
  const qty = itemQty(item);
  return (
    <div className={styles.itemPrice}>
      <span className={kit.label}>Цена изделия</span>
      {qty > 0 && price?.unit > 0
        ? <><span className={styles.unit}><b>{rub(price.unit)}</b> за&nbsp;шт</span><small>{item.product_type.trim() || 'Изделие'}, {qty.toLocaleString('ru-RU')}&nbsp;шт&nbsp;на&nbsp;{rub(price.total)}</small></>
        : <small>Появится, когда будут модель, ткань, цвет и&nbsp;тираж</small>}
      {/* Пока модель не выбрана, замечания цены — шум: готовность и так ведёт к модели */}
      {readySteps(item)[0].done && (price?.issues ?? []).map((i) => <small key={i} className={styles.miss}>{ISSUE_LABELS[i]}</small>)}
      {unpriced.length > 0 && item.manual_unit_price == null && (
        <small className={styles.miss}>Без цены: {typograph(unpriced.map((t, i) => (i ? t.toLowerCase() : t)).join(', '))}</small>
      )}
      {(!readOnly || item.manual_unit_price != null) && <details className={styles.more}>
        <summary>{item.manual_unit_price == null ? 'Поставить свою цену' : 'Цена поставлена вручную'}<Icon name="chevronDown" className={kit.chevron} /></summary>
        <fieldset className={kit.fieldset} disabled={readOnly}>
          <label className={kit.field}>Ручная цена за штуку
            <BufferedInput
              className={kit.input}
              inputMode="decimal"
              value={item.manual_unit_price}
              format={formatMoney}
              parse={parseMoney}
              onCommit={(v) => onChange({ manual_unit_price: v })}
              placeholder="пусто: расчётная"
            />
          </label>
        </fieldset>
        <p className={kit.hint}>Расчётная: <span data-testid="calc-unit">{rub(price?.calc_unit)}</span></p>
      </details>}
    </div>
  );
}

/** Раздел, где исправляют замечание цены; остальные замечания — о нанесениях */
const ISSUE_SECTION = { no_qty: 'sizes', sku_not_found: 'model', kind_unpriced: 'model', fabric_not_found: 'fabric' };

/** Из чего сложился итог: изделия, подготовка, скидка, маржа */
function Breakdown({ order, price, readOnly, onDiscount }) {
  const packs = usePackagingOptions();
  return (
    <details className={styles.more}>
      <summary>Из&nbsp;чего сложилась цена<Icon name="chevronDown" className={kit.chevron} /></summary>
      <dl className={kit.price}>
        {price.items.map((p) => {
          const item = order.items.find((it) => it.key === p.key);
          if (!item) return null;
          const pack = itemPackaging(item, order.packaging);
          const parts = p.manual ? [] : [p.hardware_unit > 0 && `фурнитура ${rub(p.hardware_unit)}`, p.labels_unit > 0 && `бирки ${rub(p.labels_unit)}`, p.pack_unit > 0 && `упаковка ${rub(p.pack_unit)}`].filter(Boolean);
          return (
            <div key={p.key} className={styles.line}>
              <dt>
                <Link to={itemHref(p.key)}>{itemTitle(item)}</Link>
                <small>{p.qty.toLocaleString('ru-RU')}&nbsp;шт&nbsp;по&nbsp;{rub(p.unit)}{p.manual ? ', цена ручная' : ''}</small>
                {parts.length > 0 && <small>в&nbsp;том числе за&nbsp;штуку: {parts.join(', ')}</small>}
                {pack !== 'none' && <small>Упаковка: {pack === 'zip' && item.spec.pack_print ? PACK_PRINT_NAME : packagingLabel(packs, pack)}</small>}
                {p.issues.map((i) => <Link key={i} className={styles.issue} to={itemHref(p.key, ISSUE_SECTION[i] ?? 'prints')}>{ISSUE_LABELS[i]}</Link>)}
              </dt>
              <dd>{rub(p.total)}</dd>
            </div>
          );
        })}
        {price.prep_total > 0 && <><dt>Подготовка (формы, программа)</dt><dd>{rub(price.prep_total)}</dd></>}
        {price.discount_amount > 0 && <><dt>Скидка</dt><dd>−{rub(price.discount_amount)}</dd></>}
        <dt>Маржа, {pct(price.margin_pct)}</dt><dd>{rub(price.margin)}</dd>
      </dl>
      {order.urgent && <p className={kit.hint}>Срочный пошив включён в&nbsp;цену изделия, на&nbsp;нанесения надбавки нет</p>}
      <fieldset className={kit.fieldset} disabled={readOnly}>
        <DiscountField discount={order.discount} onChange={onDiscount} />
      </fieldset>
    </details>
  );
}

/**
 * Правая колонка заказа: готовность, оплата, цена изделия, итог и отправка.
 * Сумма видна сразу; остальное — ленивым чанком вокруг неё.
 */
export default function OrderTotal({ order, item, price, readOnly, onDiscount, onItemChange, ...send }) {
  const itemPrice = item && (
    <ItemPrice key={item.key} item={item} price={price?.items.find((p) => p.key === item.key)} orderPack={order.packaging} readOnly={readOnly} onChange={(patch) => onItemChange(item.key, patch)} />
  );
  const qty = order.items.reduce((n, it) => n + itemQty(it), 0);
  const sum = (
    <>
      <div className={styles.sumHead}><HeadIcon name="receipt" /><span className={kit.label}>Итого</span></div>
      <div className={styles.sum}>
        <b data-testid="order-total">{price?.total ? rub(price.total) : '—'}</b>
        <small>{itemsText(order.items.length)}<br />{qty.toLocaleString('ru-RU')}&nbsp;шт</small>
      </div>
      {price?.below_threshold && <p className={`${kit.note} ${kit.noteWarn}`} role="status">Маржа ниже порога. Проверьте скидку и&nbsp;ручные цены</p>}
      {/* Ничего ещё не посчитано — что заполнить, уже сказано в готовности выше */}
      {price?.incomplete && price.total > 0 && <p className={`${kit.note} ${kit.noteWarn}`} role="status">Не&nbsp;все изделия посчитаны. Заполните их&nbsp;или&nbsp;задайте ручную цену</p>}
      {price && order.items.length > 0 && <Breakdown order={order} price={price} readOnly={readOnly} onDiscount={onDiscount} />}
    </>
  );
  // Пока чанк грузится, цены только видно: раскрытое закрылось бы, а набор оборвался бы при подмене
  const plain = (message, loading = false) => (
    <section className={`${kit.card} ${kit.block}`}>
      {message}
      <div className={kit.fieldset} inert={loading}>{itemPrice}{sum}</div>
    </section>
  );
  return (
    <aside className={styles.aside} aria-label="Итог заказа">
      <ErrorBoundary wrap={(notice) => plain(notice)} fallback={plain(<p className={`${kit.note} ${kit.noteErr}`} role="alert">Оплата и&nbsp;отправка не&nbsp;загрузились. Обновите страницу</p>)}>
        <Suspense fallback={plain(<p className={kit.muted} role="status">Загружаем оплату и&nbsp;отправку…</p>, true)}>
          <TzSummary order={order} itemPrice={itemPrice} sum={sum} {...send} />
        </Suspense>
      </ErrorBoundary>
    </aside>
  );
}
