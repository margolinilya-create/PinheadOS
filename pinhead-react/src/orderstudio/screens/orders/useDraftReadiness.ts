/**
 * Готовность черновиков на доске и в списке — та же, что в «Итоге» заказа: чек-лист отправки
 * и `readiness`. Чек-листу нужен заказ целиком (макеты, бирки), а строка списка их не несет,
 * поэтому черновики дочитываются отдельным запросом. Модель чек-листа — ленивым чанком.
 */
import { useEffect, useMemo, useState } from 'react';
import { handlePossibleUpdate } from '../../../lib/appUpdate';
import { fetchDraftOrders, type SalesOrderListRow } from '../../api/salesOrders';
import type { SalesOrder } from '../../model/types';
import type { TzCatalogs } from '../../tz/model/tzDocTypes';
import { useTzCatalogs } from '../../tz/tzCatalogs';

export interface Readiness { done: number; total: number; left: number }

type Count = (order: SalesOrder, catalogs: TzCatalogs) => Readiness;

async function loadCount(): Promise<Count> {
  const [{ sendChecklist }, { readiness }] = await Promise.all([
    import('../../tz/model/sendChecklist'), import('../../tz/model/readiness'),
  ]);
  // Маржа — подсказка, на готовность не влияет
  return (order, catalogs) => readiness(order, sendChecklist(order, catalogs, { marginPct: null, minMarginPct: null }));
}

export interface DraftReadiness {
  /** Еще считается: место под полоску занято, чисел нет */
  loading: boolean;
  byId: ReadonlyMap<string, Readiness>;
}

export function useDraftReadiness(rows: readonly SalesOrderListRow[]): DraftReadiness {
  const { catalogs, failed: catalogsFailed } = useTzCatalogs();
  const [loaded, setLoaded] = useState<{ orders: SalesOrder[]; count: Count } | null>(null);
  const [failed, setFailed] = useState(false);
  const hasDrafts = rows.some((r) => r.status === 'draft');

  useEffect(() => {
    if (!hasDrafts) return undefined;
    let alive = true;
    Promise.all([fetchDraftOrders(), loadCount()]).then(
      ([orders, count]) => {
        if (!alive) return;
        setFailed(!orders);
        if (orders) setLoaded({ orders, count });
      },
      (e) => {
        console.error('Готовность заказов', e);
        handlePossibleUpdate(e);
        if (alive) setFailed(true);
      },
    );
    return () => { alive = false; };
    // Список перечитали — черновики тоже
  }, [rows, hasDrafts]);

  const byId = useMemo(() => {
    const out = new Map<string, Readiness>();
    if (!loaded || !catalogs) return out;
    for (const order of loaded.orders) {
      try {
        out.set(order.id, loaded.count(order, catalogs));
      } catch (e) {
        // Один испорченный заказ не должен ронять всю доску
        console.error('Готовность заказа', order.id, e);
      }
    }
    return out;
  }, [loaded, catalogs]);

  return { loading: hasDrafts && !failed && !catalogsFailed && !(loaded && catalogs), byId };
}
