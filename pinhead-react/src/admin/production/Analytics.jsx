import { useEffect, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useDictionary } from '../../erp/store/useDictionary';
import { useErpStore } from '../../erp/store/useErpStore';
import { analyticsCsv, analyticsCsvFileName } from '../../erp/utils/analyticsCsv';
import { Icon } from '../../ui/Icon';
import { Empty, Seg, Select } from '../../ui/kit';
import kit from '../../ui/kit.module.css';
import ui from '../../ui/theme.module.css';
import { factoryToday } from '../../utils/date';
import { pluralize } from '../../utils/i18n';
import { typograph } from '../../utils/typograph';
import { cutSnapshot, dayLabel, hasData, num, periodRange, rangeDays, rangeError } from './analyticsModel';
import { AnalyticsTables } from './AnalyticsTables';
import styles from './Analytics.module.css';

const PERIODS = [
  { value: '7', label: '7\u00a0дней' }, { value: '30', label: '30\u00a0дней' },
  { value: 'month', label: 'Этот месяц' }, { value: 'own', label: 'Свой' },
];

const HOW = [
  ['Выпущено', 'Годные изделия из отчётов последнего цеха.'],
  ['Сверх тиража', 'Сколько закрой сделал сверх заказа, запас на брак.'],
  ['Сборка одного изделия', 'Среднее по изделиям, где швейный цех внёс стоимость.'],
  ['Ткань', 'По рулонам закроя. Если рулон в килограммах, метры считаются по его коэффициенту. Рулоны без коэффициента не входят, тогда у числа будет «неполные данные».'],
  ['Ткани на изделие', 'Метры, делённые на годный крой тех же сдач, вместе с запасом.'],
  ['Брак, %', 'От сделанного: годные плюс брак.'],
];

function downloadCsv(data, bucket, deptName) {
  const url = URL.createObjectURL(new Blob([analyticsCsv(data, { bucket, deptNames: deptName })], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = analyticsCsvFileName(data.overview);
  a.click();
  URL.revokeObjectURL(url);
}

/** Пять плиток сводки; отметки о пересчёте и неполноте ткани видны всегда */
function Tiles({ overview }) {
  const { released, released_prev: prev, extra, assembly_avg: cost, assembly_covered_qty: covered, fabric_m: metres, fabric_per_item: perItem } = overview;
  const delta = released - prev;
  const tiles = [
    ['Выпущено', `${num(released)}\u00a0шт`, prev > 0 ? `${delta < 0 ? '−' : '+'}${num(Math.abs(delta))} к прошлому периоду, было ${num(prev)}` : 'Сравнить не с чем: в прошлом периоде выпуска не было'],
    ['Сверх тиража', `${num(extra)}\u00a0шт`, 'Запас с закроя'],
    ['Сборка одного изделия', cost === null ? 'Нет данных' : `${num(cost, 2)}\u00a0₽`, cost === null ? 'Стоимость не вносили' : `Посчитано по ${num(covered)} шт из ${num(released)}`],
    ['Ткань', metres > 0 ? `${num(metres, 2)}\u00a0м` : 'Нет данных', overview.fabric_rolls > 0 ? `Рулонов в работе: ${overview.fabric_rolls}` : 'Расход считается по рулонам закроя',
      [overview.fabric_calc && ['расчёт', 'часть метров пересчитана из кг по коэффициенту рулона'], overview.fabric_incomplete && ['неполные данные', 'рулоны без коэффициента не входят']].filter(Boolean)],
    ['Ткани на изделие', perItem === null ? 'Нет данных' : `${num(perItem, 2)}\u00a0м`, perItem === null
      ? 'Нужны расход в метрах и годный крой по тем же сдачам'
      : `На ${num(overview.fabric_cut_good)} годных скроенных вместе с запасом. Норматив добавим позже`],
  ];
  return (
    <ul className={styles.kpis} aria-label="Показатели">
      {tiles.map(([label, value, hint, notes = []]) => (
        <li key={label} className={`${kit.card} ${styles.kpi}`}>
          <span>{typograph(label)}</span>
          <b>{value}</b>
          <small>{typograph(hint)}</small>
          {notes.map(([mark, why]) => <small key={mark} className={styles.note}><span className={`${ui.badge} ${ui.warn}`}>{mark}</span>{typograph(why)}</small>)}
        </li>
      ))}
    </ul>
  );
}

/** Сводка производства за период. Считает сервер; числа показываются только с теми датами и фильтрами, по которым пришли */
export function Analytics() {
  const { departments, loadAnalytics } = useErpStore(useShallow((s) => ({ departments: s.departments, loadAnalytics: s.loadAnalytics })));
  const products = useDictionary('product_type');
  const today = factoryToday();
  const [period, setPeriod] = useState('30');
  const [own, setOwn] = useState(() => periodRange('30', null, today));
  const [product, setProduct] = useState('');
  const [dept, setDept] = useState('');
  const [bucket, setBucket] = useState('day');
  const [view, setView] = useState('dept');
  const [how, setHow] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // Ответ вместе с тем, о чём спрашивали: снимок из стора может быть от прежнего периода
  const [result, setResult] = useState(null);
  const resultsRef = useRef(null);

  const range = periodRange(period, own, today);
  const { from, to } = range;
  const error = rangeError(range);
  const asked = [from, to, product, dept].join('|');

  useEffect(() => {
    if (error) return undefined;
    let alive = true;
    void loadAnalytics({ from, to, bucket, product: product || null, dept: dept || null })
      .then((data) => { if (alive) setResult({ asked, bucket, attempt, data }); });
    return () => { alive = false; };
  }, [loadAnalytics, from, to, bucket, product, dept, asked, attempt, error]);

  // Другой шаг при тех же фильтрах плитки не меняет — они остаются, ждёт только выпуск по времени
  const answer = !error && result?.asked === asked && result.attempt === attempt && (result.data?.overview || result.bucket === bucket) ? result : null;
  const failed = Boolean(answer && !answer.data?.overview);
  const data = answer && !failed ? cutSnapshot(answer.data, product, dept) : null;
  const filled = Boolean(data && hasData(data));
  const deptName = new Map(departments.map((d) => [d.id, d.name]));
  const csvBlocked = (error && 'Проверьте даты') || (!answer && 'Дождитесь расчёта')
    || (failed && 'Числа не\u00a0загрузились') || (!filled && 'За\u00a0этот период нечего скачивать') || '';

  // Отказ мог убрать кнопку, на которой стоял фокус
  useEffect(() => {
    if (failed && document.activeElement === document.body) resultsRef.current.focus();
  }, [failed]);

  const retry = () => {
    setAttempt(attempt + 1);
    resultsRef.current.focus();
  };
  const pickPeriod = (next) => {
    if (next === 'own') setOwn(range);
    setPeriod(next);
  };
  const dateField = (key, label, invalid) => (
    <label className={kit.field}>
      {label}
      <input
        type="date" className={kit.input} value={own[key]} onChange={(e) => setOwn({ ...own, [key]: e.target.value })}
        aria-invalid={invalid || undefined} aria-describedby={invalid ? 'analytics-period-error' : undefined}
      />
      {invalid && <span id="analytics-period-error" className={kit.fieldError} aria-live="polite">{error}</span>}
    </label>
  );
  const days = error ? 0 : rangeDays(range);

  return (
    <>
      <div className={`${kit.card} ${kit.block} ${styles.filters}`}>
        <div className={styles.head}>
          <div className={styles.periodSeg}><Seg label="Период" value={period} options={PERIODS} onChange={pickPeriod} /></div>
          <button
            type="button" className={`${ui.btn} ${ui.sm} ${styles.csv}`} aria-disabled={Boolean(csvBlocked) || undefined}
            aria-describedby={csvBlocked ? 'analytics-csv-why' : undefined} title={csvBlocked || undefined}
            onClick={() => { if (!csvBlocked) downloadCsv(data, answer.bucket, deptName); }}
          >
            <Icon name="download" />Скачать CSV
          </button>
          {csvBlocked && <span id="analytics-csv-why" className={kit.srOnly}>{csvBlocked}</span>}
        </div>
        <div className={styles.fields}>
          {period === 'own' && dateField('from', <>С&nbsp;даты</>, false)}
          {period === 'own' && dateField('to', <>По&nbsp;дату</>, Boolean(error))}
          <label className={kit.field}>
            Изделие
            <Select value={product} onChange={(e) => setProduct(e.target.value)}>
              <option value="">Все изделия</option>
              {products.map((p) => <option key={p.id} value={p.name}>{p.name}</option>)}
            </Select>
          </label>
          <label className={kit.field}>
            Цех
            <Select value={dept} onChange={(e) => setDept(e.target.value)}>
              <option value="">Все цеха</option>
              {departments.filter((d) => d.active).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </Select>
          </label>
        </div>
        {!error && (
          <p className={kit.muted} aria-live="polite">
            С&nbsp;{dayLabel(from)} по&nbsp;{dayLabel(to)}. Сравниваем с&nbsp;{days}&nbsp;{pluralize(days, 'днём', 'днями', 'днями')} до&nbsp;этого.
          </p>
        )}
      </div>

      <div ref={resultsRef} tabIndex={-1} className={styles.results}>
        {!error && !answer && <div className={`${kit.card} ${kit.block}`} role="status"><p className={kit.muted}>Считаем…</p></div>}
        {failed && (
          <div className={kit.card}>
            <Empty alert title="Не удалось загрузить аналитику" text="За этот период чисел нет, старые мы не показываем.">
              <button type="button" className={ui.btn} onClick={retry}><Icon name="refresh" />Повторить</button>
            </Empty>
          </div>
        )}
        {data && !filled && (
          <div className={kit.card}>
            <Empty
              title="За этот период данных нет"
              text="Выпуск и брак берутся из отчётов цехов, ткань из рулонов закроя, стоимость сборки вносит швейный цех. По заказам, закрытым до 16 сентября, этих данных нет."
            />
          </div>
        )}
        {filled && (
          <>
            <Tiles overview={data.overview} />
            <div className={styles.how}>
              <button type="button" className={styles.howToggle} aria-expanded={how} onClick={() => setHow(!how)}>
                Как это считается<Icon name={how ? 'chevronUp' : 'chevronDown'} />
              </button>
              {how && <dl>{HOW.map(([term, text]) => <div key={term}><dt>{term}</dt><dd>{typograph(text)}</dd></div>)}</dl>}
            </div>
            <AnalyticsTables
              view={view} onView={setView} data={data} deptName={deptName} dept={dept}
              range={range} bucket={bucket} loaded={answer.bucket} onBucket={setBucket}
            />
          </>
        )}
      </div>
    </>
  );
}
