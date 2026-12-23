import type { ErpOrderFull } from '../store/types';
import type { ErpBypass, ErpDepartment } from '../types';
import { isProductionDept } from '../data/departments';
import { isBypassed, materialsAfterBypass } from './bypass';
import { monthCapacityReport, type CapacitySettings } from './capacity';
import { overdueBucket, type OverdueBucket } from './format';
import { orderNotices, type Notice } from './notifications';
import { isStageAwaitingProcurement, isStageReady, materialsForItem } from './routes';
import { orderQty } from './shipment';
import { isOrderOverdue, isOrderReadyToShip, orderOverdueDays } from './stageUi';
import { daysLeft, isUrgent } from './time';
import { stageMissingTz } from './tz';

export interface OverviewInput {
  orders: ErpOrderFull[];
  departments: ErpDepartment[];
  bypasses: ErpBypass[];
  capacity: CapacitySettings;
  /** Сегодня по часам фабрики — `factoryToday()`, не UTC: иначе ночью первого числа месяц был бы прошлым */
  today: string;
}

/** Название участка, где сейчас стоит заказ */
function currentStageName(order: ErpOrderFull, deptById: Map<string, ErpDepartment>): string {
  for (const it of order.items) {
    const st = it.stages.find((s) => s.status === 'in_progress')
      || it.stages.find((s) => s.status === 'ready' || s.status === 'waiting')
      || it.stages.find((s) => s.status !== 'done' && s.status !== 'skipped');
    if (st) return deptById.get(st.department_id)?.name || '—';
  }
  return 'Готово';
}

/** Готовность — первой: готовый заказ ждёт логистики, «Просрочено» на нём вводит в заблуждение */
function orderStatus(order: ErpOrderFull) {
  if (isOrderReadyToShip(order)) return { variant: 'ready', label: 'Готово' };
  if (isOrderOverdue(order, daysLeft(order.due_date))) return { variant: 'blocked', label: 'Просрочено' };
  if (isUrgent(order.due_date)) return { variant: 'waiting', label: 'Срочно' };
  return { variant: 'progress', label: 'В работе' };
}

/**
 * Сводка производства для «Обзора». Готовность этапа считается так же, как в очереди цеха
 * и на доске: с дозакупкой, снятыми блокировками и ТЗ.
 */
export function buildOverview({ orders, departments, bypasses, capacity, today }: OverviewInput) {
  const deptById = new Map(departments.map((d) => [d.id, d]));
  const active = orders.filter((o) => o.status === 'active');
  const load = new Map(departments.map((d) => [d.id, 0]));
  const overdueByBucket: Record<OverdueBucket, number> = { none: 0, week: 0, month: 0, stale: 0 };
  const notices: Notice[] = [];
  const due: { order: ErpOrderFull; days: number }[] = [];
  let itemsInWork = 0;
  let overdue = 0;
  let dueSoon = 0;

  for (const order of active) {
    const days = daysLeft(order.due_date);
    const lateDays = orderOverdueDays(order, days);
    if (lateDays > 0) {
      overdue += 1;
      overdueByBucket[overdueBucket(lateDays)] += 1;
    } else if (isUrgent(order.due_date)) dueSoon += 1;
    if (days !== null) due.push({ order, days });
    notices.push(...orderNotices(order, lateDays));

    for (const item of order.items) {
      itemsInWork += 1;
      for (const stage of item.stages) {
        const dept = deptById.get(stage.department_id);
        if (!dept) continue;
        const counts = stage.status === 'in_progress' || stage.status === 'blocked'
          || (stage.status === 'waiting' && isStageReady(
            stage, item.stages,
            materialsAfterBypass(materialsForItem(order.materials, item.id), order.id, bypasses),
            dept,
            isStageAwaitingProcurement(order.procurement_tasks, stage.id),
            stageMissingTz(order, item.id, dept) && !isBypassed('tz_gate', order.id, bypasses),
          ));
        if (counts) load.set(dept.id, (load.get(dept.id) ?? 0) + 1);
      }
    }
  }
  due.sort((a, b) => a.days - b.days);

  const loadRows = departments
    .map((dept) => ({ dept, load: load.get(dept.id) ?? 0 }))
    .filter((r) => isProductionDept(r.dept) && r.load > 0)
    .sort((a, b) => b.load - a.load);

  return {
    activeOrders: active.length,
    itemsInWork,
    readyToShip: active.filter((o) => isOrderReadyToShip(o)).length,
    overdue,
    dueSoon,
    overdueByBucket,
    notices,
    loadRows,
    maxLoad: Math.max(1, ...loadRows.map((r) => r.load)),
    /** Срок через 3 дня и ближе, вместе с просроченными */
    burning: due.filter((d) => d.days <= 3),
    /** Срок сегодня и позже: просроченные стоят в уведомлениях */
    upcoming: due.filter((d) => d.days >= 0),
    inWork: [...active]
      .sort((a, b) => (a.due_date || '9999').localeCompare(b.due_date || '9999'))
      .map((order) => ({
        order,
        product: order.items[0]?.product_type || '—',
        stage: currentStageName(order, deptById),
        qty: orderQty(order),
        status: orderStatus(order),
      })),
    capacity: monthCapacityReport(orders, today, capacity),
  };
}
