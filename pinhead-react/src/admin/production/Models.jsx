import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useShallow } from 'zustand/react/shallow';
import { useErpAccess } from '../../erp/store/useErpAccess';
import { useErpStore } from '../../erp/store/useErpStore';
import { SKU_CARD_STATUS_LABELS } from '../../erp/utils/skuCardLabels';
import { typograph } from '../../utils/typograph';
import { Icon } from '../../ui/Icon';
import { Drawer } from '../../ui/Drawer';
import { Empty, PageSkeleton } from '../../ui/kit';
import kit from '../../ui/kit.module.css';
import ui from '../../ui/theme.module.css';
import admin from '../Admin.module.css';
import { findCards } from './modelCard';
import { ModelPanel } from './ModelPanel';
import { NewModelPanel } from './NewModelPanel';
import { LoadError } from './shared';
import styles from './Models.module.css';

/** Модели цехов: карточка с лекалами и файлами. Цены живут отдельно, в «Каталоге моделей и цен» */
export function Models({ adding, onAddClose }) {
  const { cards, loaded, error, priceCodes, load } = useErpStore(useShallow((s) => ({
    cards: s.skuCards, loaded: s.skuCardsLoaded, error: s.skuCardsError, priceCodes: s.skuPriceCodes, load: s.loadSkuCards,
  })));
  const access = useErpAccess();
  const [params, setParams] = useSearchParams();

  useEffect(() => { if (!useErpStore.getState().skuCardsLoaded) void load(); }, [load]);

  const setParam = (key, value) => setParams((prev) => {
    const next = new URLSearchParams(prev);
    if (value) next.set(key, value); else next.delete(key);
    return next;
  }, { replace: true });

  if (error) return <LoadError title="Не удалось загрузить модели" onRetry={load} />;
  if (!loaded) return <PageSkeleton />;

  const query = params.get('q') ?? '';
  const status = params.get('status') ?? '';
  const count = (key) => cards.filter((c) => c.status === key).length;
  const filters = [['', 'Все', cards.length], ...Object.entries(SKU_CARD_STATUS_LABELS).map(([key, label]) => [key, label, count(key)])]
    .filter(([key, , n]) => !key || n > 0 || key === status);
  // Коды прайса не пришли — молчим: «нет цены» у всех сразу было бы неправдой
  const noPrice = (card) => priceCodes.length > 0 && !priceCodes.includes(card.code);
  const shown = findCards(cards, query, status);
  const cardId = params.get('card');
  const opened = cards.find((c) => c.id === cardId);
  const showAll = () => setParams({ tab: 'sku' }, { replace: true });

  return (
    <>
      {cards.length > 0 && (
        <div className={admin.bar}>
          <div className={admin.search}>
            <Icon name="search" />
            <input className={kit.input} type="search" placeholder="Название, артикул или лекала" aria-label="Найти модель" value={query} onChange={(e) => setParam('q', e.target.value)} />
          </div>
          <div className={`${kit.groups} ${admin.filters}`} role="group" aria-label="Какие модели показать">
            {filters.map(([key, label, n]) => (
              <button key={key} type="button" className={kit.group} aria-pressed={key === status} onClick={() => setParam('status', key)}>{label} <small>{n}</small></button>
            ))}
          </div>
        </div>
      )}
      <div className={`${kit.card} ${shown.length ? admin.list : ''}`}>
        {shown.length > 0 && (
          <ul>
            {shown.map((card) => (
              <li key={card.id}>
                <button type="button" className={`${styles.row} ${card.status === 'archived' ? admin.off : ''}`} onClick={() => setParam('card', card.id)}>
                  <span className={admin.who}><b>{typograph(card.name)}</b><small>{card.code}</small></span>
                  <span className={styles.pattern}>{card.pattern_tech_name && `Лекала: ${card.pattern_tech_name}`}</span>
                  <span className={styles.state}>
                    {noPrice(card) && <span className={`${ui.badge} ${ui.warn}`}>Нет цены</span>}
                    {card.status === 'active'
                      ? <span className={kit.muted}>{SKU_CARD_STATUS_LABELS.active}</span>
                      : <span className={`${ui.badge} ${card.status === 'draft' ? ui.warn : ''}`}>{SKU_CARD_STATUS_LABELS[card.status]}</span>}
                  </span>
                  <Icon name="chevronRight" />
                </button>
              </li>
            ))}
          </ul>
        )}
        {!shown.length && (cards.length
          ? <Empty title="Ничего не нашли" text="Измените поиск или статус."><button type="button" className={ui.btn} onClick={showAll}>Показать все</button></Empty>
          : <Empty title="Моделей пока нет" text="Они появляются после разработки образца, или добавьте вручную." />)}
      </div>
      {opened && <ModelPanel key={opened.id} card={opened} noPrice={noPrice(opened)} can={access.can} onClose={() => setParam('card', '')} />}
      {cardId && !opened && (
        <Drawer narrow title="Модель не нашлась" onClose={() => setParam('card', '')} foot={(close) => <button type="button" className={ui.btn} onClick={close}>Закрыть</button>}>
          <p className={kit.muted}>Возможно, её удалили или ссылка устарела.</p>
        </Drawer>
      )}
      {adding && <NewModelPanel cards={cards} onClose={onAddClose} onAdded={(id) => setParam('card', id)} />}
    </>
  );
}
