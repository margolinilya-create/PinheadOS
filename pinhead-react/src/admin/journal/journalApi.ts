import { supabase } from '../../lib/supabase';
import { STATUS_LABELS } from '../../store/useOrdersStore';
import { toast } from '../../store/useToastStore';
import type { OrderStatus } from '../../types/order';
import { networkFailureMessage } from '../../utils/i18n';

/** Сколько последних записей об ошибках разбирать: это сигнал, а не архив */
export const ERRORS_LIMIT = 100;
const ORDERS_PAGE = 1000;

export interface ClientError {
  id: string;
  created_at: string;
  source: string;
  message: string;
  stack: string | null;
  url: string | null;
  release: string | null;
  user_agent: string | null;
  profile: { name: string | null } | null;
}

export interface OldOrder {
  id: string;
  order_number: string | null;
  name: string | null;
  status: OrderStatus;
  item_type: string | null;
  total_qty: number;
  total_sum: number;
  created_at: string;
}

interface Answer { data: unknown; error: { message: string } | null }

/** Строки или `null`: сбой назван тостом, экрану остаётся «Повторить» */
async function read<T>(what: string, run: () => PromiseLike<Answer>): Promise<T[] | null> {
  try {
    const { data, error } = await run();
    if (!error) return (data ?? []) as T[];
    console.error(what, error);
    toast.error(what);
  } catch (e) {
    console.error(what, e);
    toast.error(`${what}: ${networkFailureMessage(e)}`);
  }
  return null;
}

/** Отчёты интерфейса (`lib/errorReport`), новые сверху */
export const fetchErrors = () => read<ClientError>('Не удалось загрузить ошибки', () => supabase
  .from('erp_client_errors')
  .select('id, created_at, source, message, stack, url, release, user_agent, profile:profiles(name)')
  .order('created_at', { ascending: false })
  .limit(ERRORS_LIMIT));

/** Все заказы прежней версии, страница за страницей: количество и сумма считаются по полному списку */
export async function fetchOldOrders(): Promise<OldOrder[] | null> {
  const all: OldOrder[] = [];
  for (;;) {
    const page = await read<OldOrder>('Не удалось загрузить старые заказы', () => supabase
      .from('orders')
      .select('id, order_number, status, item_type, total_qty, total_sum, created_at, name:data->>name')
      .eq('schema_version', 3)
      .order('created_at', { ascending: false })
      .order('id')
      .range(all.length, all.length + ORDERS_PAGE - 1));
    if (!page) return null;
    all.push(...page.map((o) => ({
      ...o,
      status: o.status in STATUS_LABELS ? o.status : 'draft' as const,
      total_qty: Number(o.total_qty) || 0,
      total_sum: Number(o.total_sum) || 0,
    })));
    if (page.length < ORDERS_PAGE) return all;
  }
}
