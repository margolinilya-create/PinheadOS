import { useEffect, useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useErpStore, openWarehouseTaskCount } from '../erp/store/useErpStore';
import { monthLabel } from '../erp/utils/capacity';
import { dueLabel, OVERDUE_BUCKET_SHORT, percentLabel } from '../erp/utils/format';
import { groupNotices, urgentCount } from '../erp/utils/notifications';
import { buildOverview } from '../erp/utils/overview';
import { formatDateShort } from '../erp/utils/time';
import { factoryToday } from '../utils/date';
import { typograph } from '../utils/typograph';
import { Icon } from '../ui/Icon';
import { ScrollBox } from '../ui/ScrollBox';
import { Empty, HeadIcon, PageHead, PageSkeleton } from '../ui/kit';
import kit from '../ui/kit.module.css';
import ui from '../ui/theme.module.css';
import styles from './Overview.module.css';

/** Сколько строк списка видно сразу: остальное раскрывает кнопка под ним */
const NOTICES_SHOWN = 5;
const ORDERS_SHOWN = 8;
const UPCOMING_SHOWN = 5;

const TONES = { danger: 'err', warn: 'warn', neutral: undefined };
const STATUS_TONES = { ready: 'ok', blocked: 'err', waiting: 'warn', progress: undefined };

const num = (n) => n.toLocaleString('ru-RU');

/** Главный экран: где стоят заказы производства, что горит и хватает ли мощности. Ссылок нет: разделы производства скрыты */
export default function Overview() {
  const { orders, departments, bypasses, bypassesLoaded, loadBypasses, loaded, loadError, loadAll, capacity, capacityLoaded, loadSettings } = useErpStore(
    useShallow((s) => ({
      orders: s.orders,
      departments: s.departments,
      bypasses: s.bypasses,
      bypassesLoaded: s.bypassesLoaded,
      loadBypasses: s.loadBypasses,
      loaded: s.loaded,
      loadError: s.loadError,
      loadAll: s.loadAll,
      capacity: s.capacity,
      capacityLoaded: s.capacityLoaded,
      loadSettings: s.loadSettings,
    })),
  );
  const today = factoryToday();

  // Живого канала здесь нет, поэтому заказы перечитываются при каждом открытии
  useEffect(() => { void loadAll(); }, [loadAll]);
  useEffect(() => { if (!bypassesLoaded) void loadBypasses(); }, [bypassesLoaded, loadBypasses]);
  useEffect(() => { if (!capacityLoaded) void loadSettings(); }, [capacityLoaded, loadSettings]);

  const data = useMemo(
    () => buildOverview({ orders, departments, bypasses, capacity, today }),
    [orders, departments, bypasses, capacity, today],
  );

  if (!loaded) {
    if (!loadError) return <><PageHead title="Обзор" text="Загружаем показатели" /><PageSkeleton /></>;
    return (
      <>
        <PageHead title="Обзор" />
        <section className={kit.card}>
          <Empty title="Не удалось загрузить обзор" text="Проверьте интернет и&nbsp;попробуйте ещё раз.">
            <button type="button" className={ui.btn} onClick={() => loadAll()}>Повторить</button>
          </Empty>
        </section>
      </>
    );
  }

  const groups = groupNotices(data.notices);
  const urgent = urgentCount(groups);
  const late = ['week', 'month', 'stale'].filter((b) => data.overdueByBucket[b] > 0);

  return (
    <>
      <PageHead title="Обзор" text="Заказы в&nbsp;производстве, сроки и&nbsp;загрузка цехов" />

      <dl className={styles.kpis}>
        <Kpi icon="orders" label="Заказов в работе" value={data.activeOrders} />
        <Kpi icon="shirt" label="Позиций в работе" value={data.itemsInWork} />
        <Kpi icon="checkCircle" label="Готовы к отгрузке" value={data.readyToShip} tone="ok" />
        <Kpi icon="clock" label="Срок до 3 дней" value={data.dueSoon} tone="warn" />
        <Kpi icon="alert" label="Просрочено" value={data.overdue} tone="err">
          {late.map((b) => <span key={b}>{OVERDUE_BUCKET_SHORT[b]}: {data.overdueByBucket[b]}</span>)}
        </Kpi>
        <Kpi icon="box" label="Задач на складе" value={openWarehouseTaskCount(orders)} />
      </dl>

      <div className={styles.columns}>
        <div className={styles.column}>
          <section className={`${kit.card} ${kit.block}`} aria-labelledby="overview-attention">
            <div className={styles.head}>
              <h2 id="overview-attention">Требует внимания</h2>
              {urgent > 0 && <span className={styles.badge} data-tone="err">Срочно: {num(urgent)}</span>}
            </div>
            {groups.length === 0
              ? <Empty title="Всё спокойно" text="Просрочек, остановок и&nbsp;дозакупок нет." />
              : groups.map((g) => <NoticeGroup key={g.key} group={g} />)}
          </section>
          <OrdersInWork rows={data.inWork} />
        </div>

        <div className={styles.column}>
          <Capacity report={data.capacity} period={monthLabel(today)} ready={capacityLoaded} />

          <section className={`${kit.card} ${kit.block}`} aria-labelledby="overview-depts">
            <h2 id="overview-depts">Задачи по&nbsp;цехам</h2>
            {data.loadRows.length === 0 ? <p className={kit.muted}>Цеха свободны</p> : (
              <ul className={styles.depts}>
                {data.loadRows.map(({ dept, load }) => (
                  <li key={dept.id}>
                    <span>{dept.name}</span>
                    <b>{num(load)}</b>
                    <span className={styles.bar} aria-hidden="true"><i style={{ width: `${(load / data.maxLoad) * 100}%` }} /></span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className={`${kit.card} ${kit.block}`} aria-labelledby="overview-due">
            <h2 id="overview-due">Ближайшие сроки</h2>
            {data.upcoming.length === 0 ? <p className={kit.muted}>Предстоящих сроков нет</p> : (
              <ul className={styles.rows}>
                {data.upcoming.slice(0, UPCOMING_SHOWN).map(({ order, days }) => (
                  <li key={order.id}>
                    <span className={styles.rowText}>
                      <b>{typograph(order.title || 'Без названия')}</b>
                      <small>№&nbsp;{order.bitrix_id || '—'}{order.manager && `, ${order.manager}`}</small>
                    </span>
                    <span className={styles.badge} data-tone={days <= 3 ? 'warn' : undefined} title={formatDateShort(order.due_date)}>{dueLabel(days)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </>
  );
}

/** Плитка показателя: цвет только у ненулевого значения — «Просрочено: 0» не тревога */
function Kpi({ icon, label, value, tone, children }) {
  return (
    <div className={`${kit.card} ${styles.kpi}`} data-tone={value > 0 ? tone : undefined}>
      <HeadIcon name={icon} />
      <dt>{typograph(label)}</dt>
      <dd>{num(value)}</dd>
      {children?.length > 0 && <dd className={styles.kpiMore}>{children}</dd>}
    </div>
  );
}

/** «Показать все» под коротким списком; раскрытое сворачивается той же кнопкой */
function MoreButton({ total, shown, all, onToggle }) {
  if (total <= shown) return null;
  return (
    <button type="button" className={`${ui.btn} ${ui.sm} ${styles.more}`} aria-expanded={all} onClick={onToggle}>
      {all ? 'Свернуть' : `Показать все: ${num(total)}`}
    </button>
  );
}

function NoticeGroup({ group }) {
  const [all, setAll] = useState(false);
  const items = all ? group.items : group.items.slice(0, NOTICES_SHOWN);
  return (
    <details className={styles.group} open={group.open}>
      <summary>
        <span className={styles.dot} data-tone={TONES[group.tone]} aria-hidden="true" />
        <span className={styles.rowText}>
          <b>{typograph(group.title)}</b>
          <small>{typograph(group.hint)}</small>
        </span>
        <span className={styles.badge} data-tone={TONES[group.tone]}>{num(group.items.length)}</span>
        <Icon name="chevronDown" className={kit.chevron} />
      </summary>
      <ul className={styles.rows}>
        {items.map((n) => (
          <li key={n.id}>
            <span className={styles.rowText}>
              <b>{typograph(n.text)}</b>
              {n.sub && <small>{typograph(n.sub)}</small>}
            </span>
            {n.overdueDays > 0 && <span className={styles.late}>{n.overdueDays}&nbsp;дн.</span>}
          </li>
        ))}
      </ul>
      <MoreButton total={group.items.length} shown={NOTICES_SHOWN} all={all} onToggle={() => setAll(!all)} />
    </details>
  );
}

function Capacity({ report, period, ready }) {
  const set = ready && report.capacity !== null;
  return (
    <section className={`${kit.card} ${kit.block}`} aria-labelledby="overview-capacity">
      <div className={styles.head}>
        <h2 id="overview-capacity">Загрузка за&nbsp;месяц</h2>
        <span className={kit.label}>{period}</span>
      </div>
      {!set ? <p className={kit.muted}>{ready ? 'Мощность производства не\u00a0задана' : 'Загружаем…'}</p> : (
        <>
          <p className={styles.capacity}><b>{percentLabel(report.percent)}</b> {num(report.used)} из&nbsp;{num(report.capacity)}&nbsp;шт</p>
          <span className={styles.bar} data-tone={report.over > 0 ? 'err' : undefined} aria-hidden="true">
            <i style={{ width: `${Math.min(100, report.percent ?? 0)}%` }} />
          </span>
          <p className={kit.muted}>
            {report.over > 0 ? `Сверх мощности: ${num(report.over)}\u00a0шт` : `Свободно: ${num(report.left)}\u00a0шт`}
          </p>
        </>
      )}
      <p className={kit.hint}>По&nbsp;изделиям активных заказов со&nbsp;сроком в&nbsp;этом месяце</p>
    </section>
  );
}

function OrdersInWork({ rows }) {
  const [all, setAll] = useState(false);
  return (
    <section className={`${kit.card} ${kit.block}`} aria-labelledby="overview-orders">
      <h2 id="overview-orders">Заказы в&nbsp;работе</h2>
      {rows.length === 0 ? <Empty title="Активных заказов нет" /> : (
        <>
          <ScrollBox label="Заказы в работе">
            <table className={`${kit.table} ${styles.orders}`}>
              <thead>
                <tr><th>№</th><th>Заказ</th><th>Цех</th><th className={kit.right}>Тираж</th><th>Срок</th><th>Статус</th></tr>
              </thead>
              <tbody>
                {(all ? rows : rows.slice(0, ORDERS_SHOWN)).map(({ order, product, stage, qty, status }) => (
                  <tr key={order.id}>
                    <td>{order.bitrix_id || '—'}</td>
                    <th scope="row">{typograph(order.title || product)}<small>{product}</small></th>
                    <td>{stage}</td>
                    <td className={kit.right}>{num(qty)}&nbsp;шт</td>
                    <td>{formatDateShort(order.due_date) || '—'}</td>
                    <td><span className={styles.badge} data-tone={STATUS_TONES[status.variant]}>{status.label}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ScrollBox>
          <MoreButton total={rows.length} shown={ORDERS_SHOWN} all={all} onToggle={() => setAll(!all)} />
        </>
      )}
    </section>
  );
}
