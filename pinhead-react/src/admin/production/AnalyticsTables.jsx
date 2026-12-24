import { Seg } from '../../ui/kit';
import kit from '../../ui/kit.module.css';
import { typograph } from '../../utils/typograph';
import { dayLabel, num } from './analyticsModel';
import { OutputChart } from './OutputChart';
import styles from './Analytics.module.css';

const VIEWS = [
  { value: 'dept', label: 'По\u00a0цехам' }, { value: 'sku', label: 'По\u00a0моделям' },
  { value: 'fabric', label: 'Ткань' }, { value: 'time', label: 'По\u00a0дням' },
];
const STEPS = [{ value: 'day', label: 'Дни' }, { value: 'week', label: 'Недели' }];

/** На телефоне строки становятся карточками; `display: block` отнимает у таблицы смысл, поэтому роли названы явно */
function Table({ label, columns, rows }) {
  /* eslint-disable jsx-a11y/no-redundant-roles, jsx-a11y/no-interactive-element-to-noninteractive-role */
  return (
    <div className={styles.tableBox}>
      <table className={styles.table} role="table">
        <caption className={kit.srOnly}>{label}</caption>
        <thead role="rowgroup">
          <tr role="row">{columns.map((c) => <th key={c} role="columnheader" scope="col">{c}</th>)}</tr>
        </thead>
        <tbody role="rowgroup">
          {rows.map(({ key, cells: [head, ...cells] }) => (
            <tr key={key} role="row">
              <th role="rowheader" scope="row">{head}</th>
              {cells.map((cell, i) => <td key={columns[i + 1]} role="cell" data-l={columns[i + 1]}>{cell}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
  /* eslint-enable jsx-a11y/no-redundant-roles, jsx-a11y/no-interactive-element-to-noninteractive-role */
}

const marks = (calc, incomplete) => (calc || incomplete) && (
  <span className={styles.marks}>
    {calc && <small>расчёт</small>}
    {incomplete && <small>неполные данные</small>}
  </span>
);

/** Что значат отметки у метров: видно рядом с таблицей, без наведения */
function Legend({ calc, incomplete }) {
  return (
    <>
      {calc && <p className={kit.hint}>Расчёт: часть метров пересчитана из&nbsp;кг по&nbsp;коэффициенту рулона.</p>}
      {incomplete && <p className={kit.hint}>Неполные данные: часть записей не&nbsp;пересчитана, у&nbsp;рулонов нет коэффициента, они исключены.</p>}
    </>
  );
}

const TABLES = {
  dept: (data, deptName) => data.byDept.length > 0 && (
    <Table
      label={'Брак и\u00a0переделка по\u00a0цехам'}
      columns={['Цех', 'Сдано, шт', 'Брак, шт', 'В\u00a0переделку, шт', 'Брак, %']}
      rows={data.byDept.map((r) => ({
        key: r.department_id,
        cells: [typograph(deptName.get(r.department_id) ?? '—'), num(r.done_qty), num(r.defect), num(r.rework), r.defect_pct === null ? '—' : `${num(r.defect_pct)}\u00a0%`],
      }))}
    />
  ),
  sku: (data) => data.bySku.length > 0 && (
    <Table
      label={'Выпуск по\u00a0моделям'}
      columns={['Изделие', 'Выпущено, шт', 'Брак, шт', 'Брак, %', 'Сборка, ₽/шт', 'Заказов']}
      rows={data.bySku.map((r) => ({
        key: `${r.sku_card_id}-${r.product_type}`,
        cells: [typograph(r.product_type), num(r.released), num(r.defect), r.defect_pct === null ? '—' : `${num(r.defect_pct)}\u00a0%`, num(r.assembly_avg, 2), num(r.orders)],
      }))}
    />
  ),
  fabric: (data) => data.fabricBySku.length > 0 && (
    <>
      <Table
        label={'Расход ткани по\u00a0моделям, материалу и\u00a0ширине'}
        columns={['Изделие', 'Материал', 'Ширина, см', 'Расход, м', 'Скроено годных', 'На\u00a0изделие, м', 'Заказов']}
        rows={data.fabricBySku.map((r) => ({
          key: `${r.product_type}-${r.material}-${r.width_cm}`,
          cells: [
            typograph(r.product_type), typograph(r.material), num(r.width_cm),
            <span key="m">{num(r.fabric_m, 2)}{marks(r.calc, r.incomplete)}</span>,
            num(r.cut_good), r.per_item === null ? 'Нет данных' : num(r.per_item, 2), num(r.orders),
          ],
        }))}
      />
      <Legend calc={data.fabricBySku.some((r) => r.calc)} incomplete={data.fabricBySku.some((r) => r.incomplete)} />
    </>
  ),
};

/** Выпуск по времени. Пока едет другой шаг, прежние строки не показываются */
function Timeline({ data, range, bucket, loaded, onBucket }) {
  const rows = data.series.toReversed();
  return (
    <>
      <div className={styles.stepSeg}><Seg label="Шаг" value={bucket} options={STEPS} onChange={onBucket} /></div>
      {loaded !== bucket && <p className={kit.muted} role="status">Считаем…</p>}
      {loaded === bucket && rows.length === 0 && <Nothing />}
      {loaded === bucket && rows.length > 0 && (
        <>
          <OutputChart series={data.series} range={range} bucket={bucket} />
          <Table
            label={'Выпуск по\u00a0времени'}
            columns={[bucket === 'week' ? 'Неделя с' : 'День', 'Выпущено, шт', 'Брак, шт', 'Переделка, шт', 'Сверх тиража, шт', 'Ткань, м']}
            rows={rows.map((r) => ({
              key: r.bucket,
              cells: [
                dayLabel(r.bucket), num(r.released), num(r.defect), num(r.rework), num(r.extra),
                <span key="m">{num(r.fabric, 2)}{marks(r.fabric_calc, r.fabric_incomplete)}</span>,
              ],
            }))}
          />
          <Legend calc={rows.some((r) => r.fabric_calc)} incomplete={rows.some((r) => r.fabric_incomplete)} />
        </>
      )}
    </>
  );
}

const Nothing = ({ dept }) => (
  <div className={kit.empty}>
    <b>Здесь пусто</b>
    <p>{dept ? <>У&nbsp;этого цеха за&nbsp;период таких данных нет.</> : <>За&nbsp;этот период таких данных нет.</>}</p>
  </div>
);

export function AnalyticsTables({ view, onView, data, deptName, dept, ...time }) {
  return (
    <div className={`${kit.card} ${kit.block}`}>
      <div className={styles.viewSeg}><Seg label="Что показать" value={view} options={VIEWS} onChange={onView} /></div>
      {view === 'time' ? <Timeline data={data} {...time} /> : TABLES[view](data, deptName) || <Nothing dept={dept} />}
    </div>
  );
}
