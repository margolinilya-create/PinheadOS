import { useEffect, useState } from 'react';
import { fetchSalesStaff, fetchStaffEvents, setSalesStaff } from '../api/salesStaff';
import SalesStaffJournal from './SalesStaffJournal';
import { ROLE_LABELS } from '../../data/roles';
import { PageHead } from '../../ui/kit';
import { ScrollBox } from '../../ui/ScrollBox';
import kit from '../../ui/kit.module.css';
import ui from '../../ui/theme.module.css';
import shared from './admin.module.css';
import styles from './SalesStaff.module.css';

/** Признак → поле строки и подписи колонки и переключателя */
const KINDS = [
  { kind: 'sales', field: 'is_sales', column: 'Ведёт заказы', aria: 'Ведёт заказы' },
  { kind: 'ms', field: 'is_ms', column: 'Запускает в производство (МС)', aria: 'МС' },
];

/** Ключ сохранения: строка и признак — два переключателя строки не мешают друг другу */
const savingKey = (id, kind) => `${id}:${kind}`;

/**
 * Сотрудники продаж (веха 3, задача 0; веха 4, задача 0): руководство продаж
 * (admin, director, rop) отмечает, кто ведёт заказы (`is_sales`) и кто МС
 * (`is_ms`). Права — на сервере (`sales_set_staff`), экран только передаёт
 * намерение. Переключатель — optimistic с откатом своего признака при отказе.
 * Под таблицей — журнал «Кто и когда менял» (веха 8, миграция L), он
 * перечитывается после каждой принятой отметки.
 */
export default function SalesStaff() {
  const [rows, setRows] = useState(null);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(() => new Set());
  // Повтор загрузки — сменой ключа: состояние ставится только в ответе запроса
  const [attempt, setAttempt] = useState(0);
  // Журнал: undefined — грузится, null — не загрузился; ключ — повтор и перечитывание
  const [events, setEvents] = useState(undefined);
  const [journalKey, setJournalKey] = useState(0);

  useEffect(() => {
    let alive = true;
    fetchSalesStaff().then((data) => {
      if (!alive) return;
      if (data) setRows(data);
      else setFailed(true);
    });
    return () => { alive = false; };
  }, [attempt]);

  useEffect(() => {
    let alive = true;
    fetchStaffEvents().then((data) => {
      if (alive) setEvents(data);
    });
    return () => { alive = false; };
  }, [journalKey]);

  const reloadJournal = () => {
    setEvents(undefined);
    setJournalKey((n) => n + 1);
  };

  const retry = () => {
    setFailed(false);
    setAttempt((n) => n + 1);
  };

  // Меняется ровно одно поле строки: откат одного признака не трогает второй
  const patch = (id, field, value) =>
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, [field]: value } : r)));

  const markSaving = (key, on) =>
    setSaving((prev) => {
      const next = new Set(prev);
      if (on) next.add(key);
      else next.delete(key);
      return next;
    });

  const onToggle = async (row, { kind, field }) => {
    const prevValue = row[field];
    const key = savingKey(row.id, kind);
    patch(row.id, field, !prevValue);
    markSaving(key, true);
    const ok = await setSalesStaff(row.id, kind, !prevValue);
    if (!ok) patch(row.id, field, prevValue);
    else setJournalKey((n) => n + 1);
    markSaving(key, false);
  };

  // Отключённый с признаком не работает — в счётчики не входит
  const countOf = (field) => (rows ? rows.filter((r) => r[field] && r.active).length : 0);

  return (
    <div className={shared.page}>
      <PageHead
        title="Сотрудники продаж"
        text={'Кто ведёт заказы и\u00a0кто их\u00a0запускает'}
      >
        {rows && <span className={ui.badge}>Продавцов: {countOf('is_sales')}, МС: {countOf('is_ms')}</span>}
      </PageHead>
      <p className={kit.note}>
        <span className={styles.sub}>«Ведёт заказы»&nbsp;— заводит и&nbsp;ведёт свои заказы.</span>
        <span className={styles.sub}>
          «МС»&nbsp;— видит заказы в&nbsp;работе и&nbsp;запускает их&nbsp;в&nbsp;производство. Должность в&nbsp;ERP и&nbsp;роль «Менеджер» доступа не&nbsp;дают.
        </span>
      </p>

      {failed ? (
        <div className={`${kit.card} ${kit.empty}`}>
          <b>Список не&nbsp;загрузился.</b>
          <button type="button" className={ui.btn} onClick={retry}>Загрузить снова</button>
        </div>
      ) : !rows ? (
        <div className={`${kit.card} ${kit.empty}`}>Загрузка…</div>
      ) : rows.length === 0 ? (
        <div className={`${kit.card} ${kit.empty}`}>Учётных записей нет.</div>
      ) : (
        <div className={`${kit.card} ${kit.block} ${styles.card}`}>
          <ScrollBox label="Кто ведёт заказы и кто МС">
            <table className={`${kit.table} ${styles.table}`}>
              <thead>
                <tr>
                  <th scope="col">Имя</th>
                  <th scope="col">Почта</th>
                  <th scope="col">Роль</th>
                  {KINDS.map((k) => <th scope="col" key={k.kind}>{k.column}</th>)}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const name = r.name || r.email || 'без имени';
                  const state = !r.active ? 'отключён' : !r.approved ? 'не одобрен' : null;
                  return (
                    <tr key={r.id} className={state ? styles.off : undefined}>
                      <td data-label="Имя">
                        <span className={styles.name}>
                          {name}
                          {state && <span className={`${ui.badge} ${ui.warn} ${styles.state}`}>{state}</span>}
                        </span>
                      </td>
                      <td className={styles.email} data-label="Почта">{r.email || '—'}</td>
                      <td data-label="Роль">{ROLE_LABELS[r.role] ?? r.role}</td>
                      {KINDS.map((k) => (
                        <td key={k.kind} data-label={k.column}>
                          <label className={shared.toggle}>
                            <input
                              type="checkbox"
                              className={shared.switch}
                              checked={r[k.field] === true}
                              disabled={saving.has(savingKey(r.id, k.kind))}
                              onChange={() => onToggle(r, k)}
                              aria-label={`${k.aria}: ${name}`}
                            />
                            <span aria-hidden="true">{r[k.field] ? 'Да' : 'Нет'}</span>
                          </label>
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </ScrollBox>
        </div>
      )}

      {rows && <SalesStaffJournal events={events} rows={rows} onRetry={reloadJournal} />}
    </div>
  );
}
