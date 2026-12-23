import { lazy, Suspense } from 'react';
import { Link } from 'react-router-dom';
import ErrorBoundary from '../../components/shared/ErrorBoundary';
import { Icon } from '../../ui/Icon';
import { HeadIcon } from '../../ui/kit';
import kit from '../../ui/kit.module.css';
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

/** Цена выбранного изделия: продажная. Маржу и себестоимость изделия здесь не показываем */
function ItemPrice({ item, price, readOnly, onChange }) {
  const qty = itemQty(item);
  return (
    <div className={styles.itemPrice}>
      <span className={kit.label}>Цена изделия</span>
      {qty > 0 && price?.unit > 0
        ? <><span className={styles.unit}><b>{rub(price.unit)}</b> за&nbsp;шт</span><small>{item.product_type.trim() || 'Изделие'}, {qty.toLocaleString('ru-RU')}&nbsp;шт&nbsp;на&nbsp;{rub(price.total)}</small></>
        : <small>Появится, когда будут модель, ткань, цвет и&nbsp;тираж</small>}
      {/* Пока модель не выбрана, замечания цены — шум: готовность и так ведёт к модели */}
      {readySteps(item)[0].done && (price?.issues ?? []).map((i) => <small key={i} className={styles.miss}>{ISSUE_LABELS[i]}</small>)}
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
          const parts = p.manual ? [] : [p.labels_unit > 0 && `бирки ${rub(p.labels_unit)}`, p.pack_unit > 0 && `упаковка ${rub(p.pack_unit)}`].filter(Boolean);
          return (
            <div key={p.key} className={styles.line}>
              <dt>
                <Link to={itemHref(p.key)}>{itemTitle(item)}</Link>
                <small>{p.qty.toLocaleString('ru-RU')}&nbsp;шт&nbsp;по&nbsp;{rub(p.unit)}{p.manual ? ', цена ручная' : ''}</small>
                {parts.length > 0 && <small>в&nbsp;том числе за&nbsp;штуку: {parts.join(', ')}</small>}
                {pack !== 'none' && <small>Упаковка: {packagingLabel(packs, pack)}</small>}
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
    <ItemPrice key={item.key} item={item} price={price?.items.find((p) => p.key === item.key)} readOnly={readOnly} onChange={(patch) => onItemChange(item.key, patch)} />
  );
  const qty = order.items.reduce((n, it) => n + itemQty(it), 0);
  const sum = (
    <>
      <div className={styles.sumHead}><HeadIcon name="receipt" /><span className={kit.label}>Итого</span></div>
      <div className={styles.sum}>
        <b data-testid="order-total">{rub(price?.total)}</b>
        <small>{itemsText(order.items.length)}<br />{qty.toLocaleString('ru-RU')}&nbsp;шт</small>
      </div>
      {price?.below_threshold && <p className={`${kit.note} ${kit.noteWarn}`} role="status">Маржа ниже порога. Проверьте скидку и&nbsp;ручные цены</p>}
      {price?.incomplete && order.items.length > 0 && <p className={`${kit.note} ${kit.noteWarn}`} role="status">Не&nbsp;все изделия посчитаны. Заполните их&nbsp;или&nbsp;задайте ручную цену</p>}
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
      <ErrorBoundary fallback={plain(<p className={`${kit.note} ${kit.noteErr}`} role="alert">Оплата и&nbsp;отправка не&nbsp;загрузились. Обновите страницу</p>)}>
        <Suspense fallback={plain(<p className={kit.muted} role="status">Загружаем оплату и&nbsp;отправку…</p>, true)}>
          <TzSummary order={order} itemPrice={itemPrice} sum={sum} {...send} />
        </Suspense>
      </ErrorBoundary>
    </aside>
  );
}
