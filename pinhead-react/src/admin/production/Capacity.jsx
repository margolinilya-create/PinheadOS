import { useEffect, useId, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useErpAccess } from '../../erp/store/useErpAccess';
import { useErpStore } from '../../erp/store/useErpStore';
import { ERP_PERMISSION_LABELS } from '../../erp/types';
import { dailyCapacity, monthCapacityReport, monthDates, monthLabel, workingDays } from '../../erp/utils/capacity';
import { PageSkeleton, Select } from '../../ui/kit';
import kit from '../../ui/kit.module.css';
import ui from '../../ui/theme.module.css';
import { factoryToday } from '../../utils/date';
import { pluralize } from '../../utils/i18n';
import admin from '../Admin.module.css';
import { Field, Warn } from '../parts';
import styles from './Capacity.module.css';
import { LoadError } from './shared';

const DAYS = [
  ['5', '5, с\u00a0понедельника по\u00a0пятницу'],
  ['6', '6, с\u00a0понедельника по\u00a0субботу'],
  ['7', '7, без выходных'],
];
const num = (n) => n.toLocaleString('ru-RU');

/** Мощность фабрики за месяц и загрузка против неё. Расчёт идёт по введённым значениям, ещё не сохранённым */
export function Capacity() {
  const { capacity, capacityLoaded, capacityError, loadSettings, saveCapacity, orders, loaded, loadError, loadAll } = useErpStore(
    useShallow((s) => ({
      capacity: s.capacity, capacityLoaded: s.capacityLoaded, capacityError: s.capacityError,
      loadSettings: s.loadSettings, saveCapacity: s.saveCapacity,
      orders: s.orders, loaded: s.loaded, loadError: s.loadError, loadAll: s.loadAll,
    })),
  );
  const canManage = useErpAccess().can('plan.manage');
  const [edit, setEdit] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const formRef = useRef(null);
  const daysId = useId();
  const idleId = useId();

  const load = () => { void loadSettings(); void loadAll(); };
  // Экран «Производства» закрыт, поэтому настройки и заказы никто, кроме нас, не загрузит
  useEffect(() => { void loadSettings(); void loadAll(); }, [loadSettings, loadAll]);

  // Слайс при сбое чтения держит запасное значение: показывать его как сохранённое нельзя
  if (capacityError || loadError) return <LoadError title="Мощность не загрузилась" onRetry={load} />;
  if (!capacityLoaded || !loaded) return <PageSkeleton />;

  const saved = { units: capacity.monthly_units === null ? '' : String(capacity.monthly_units), days: String(capacity.work_days_per_week) };
  const { units, days } = edit ?? saved;
  const typed = Math.round(Number(units));
  const invalid = units.trim() !== '' && !(typed >= 1);
  const draft = { monthly_units: typed >= 1 ? typed : null, work_days_per_week: Number(days) };
  const dirty = draft.monthly_units !== capacity.monthly_units || draft.work_days_per_week !== capacity.work_days_per_week;
  const idle = busy || (!dirty && !invalid);

  const today = factoryToday();
  const report = monthCapacityReport(orders, today, draft);
  const perDay = Math.round(dailyCapacity(draft, today) ?? 0);
  const workDays = workingDays(monthDates(today), draft.work_days_per_week);

  const change = (patch) => { setEdit({ units, days, ...patch }); setError(''); };

  const submit = async (event) => {
    event.preventDefault();
    const input = formRef.current.querySelector('input');
    if (invalid || input.validity.badInput) {
      setError('Укажите число больше нуля или оставьте поле пустым');
      input.focus();
      return;
    }
    if (idle) return;
    setBusy(true);
    const ok = await saveCapacity(draft);
    setBusy(false);
    // Набранное во время запроса не стираем
    if (ok) setEdit((now) => (now === edit ? null : now));
  };

  return (
    <div className={`${kit.card} ${kit.block}`}>
      <section className={styles.part}>
        <h2>Загрузка, {monthLabel(today).replace(/\sг\.$/, '')}</h2>
        <div className={styles.part} aria-live="polite">
          {report.capacity === null ? (
            <p className={kit.muted}>{canManage ? 'Укажите, сколько изделий делаете в\u00a0месяц, и\u00a0здесь появится загрузка.' : 'Мощность ещё не\u00a0задана.'}</p>
          ) : (
            <>
              <div className={styles.head}>
                <b>{num(report.percent ?? 0)}{'\u00a0'}%</b>
                <span>
                  Набрано {num(report.used)} из{'\u00a0'}{num(report.capacity)}
                  {report.over === 0 && (report.left ? `, свободно ${num(report.left)}` : ', свободного места нет')}
                </span>
              </div>
              <div className={`${styles.meter} ${report.over ? styles.over : ''}`} role="img" aria-label={`Загрузка ${report.percent} процентов`}>
                <span style={{ width: `${Math.min(report.percent ?? 0, 100)}%` }} />
              </div>
              {report.over > 0 && <Warn icon="alert" title={`Сверх мощности ${num(report.over)}`}>Часть заказов не&nbsp;успеть в&nbsp;этом месяце.</Warn>}
              <p className={kit.muted}>
                {workDays}{'\u00a0'}{pluralize(workDays, 'рабочий день', 'рабочих дня', 'рабочих дней')}, примерно{' '}
                {num(perDay)}{'\u00a0'}{pluralize(perDay, 'изделие', 'изделия', 'изделий')} в&nbsp;день. Праздники не&nbsp;учитываются.
              </p>
            </>
          )}
        </div>
      </section>
      {canManage ? (
        <form ref={formRef} className={`${styles.part} ${styles.form}`} noValidate onSubmit={submit}>
          <h2>Сколько фабрика делает</h2>
          <div className={kit.fields}>
            <div>
              <Field
                label={<>Изделий в&nbsp;месяц</>} error={error} type="number" min="0" step="100" inputMode="numeric"
                value={units} onChange={(e) => change({ units: e.target.value })}
              />
              <p className={`${kit.hint} ${styles.hint}`}>Готовые изделия, а&nbsp;не&nbsp;работа по&nbsp;цехам</p>
            </div>
            <div className={kit.field}>
              <label htmlFor={daysId}>Рабочих дней в&nbsp;неделе</label>
              <Select id={daysId} value={days} onChange={(e) => change({ days: e.target.value })}>
                {!DAYS.some(([value]) => value === days) && <option value={days}>{days}</option>}
                {DAYS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </Select>
            </div>
          </div>
          <div>
            <button type="submit" className={`${ui.btn} ${ui.primary}`} aria-disabled={idle || undefined} aria-describedby={!busy && idle ? idleId : undefined}>Сохранить</button>
            {!busy && idle && <span id={idleId} className={kit.srOnly}>Изменений нет</span>}
          </div>
        </form>
      ) : (
        <>
          <dl className={admin.facts}>
            <div><dt>Изделий в&nbsp;месяц</dt><dd>{capacity.monthly_units === null ? 'Не\u00a0задано' : num(capacity.monthly_units)}</dd></div>
            <div><dt>Рабочих дней в&nbsp;неделе</dt><dd>{DAYS.find(([value]) => value === days)?.[1] ?? days}</dd></div>
          </dl>
          <p className={kit.muted}>Менять может тот, у&nbsp;кого есть право «{ERP_PERMISSION_LABELS['plan.manage']}».</p>
        </>
      )}
    </div>
  );
}
