import { Icon } from '../../../ui/Icon';
import kit from '../../../ui/kit.module.css';
import { EMB_DOP_LABELS, EMB_MODE_LABELS, EMB_SURCHARGES } from '../../../utils/printRules';
import { getPrices } from '../../../utils/pricing';
import OptionGroup from './OptionGroup';
import ExpressSilk from './ExpressSilk';
import ExpressFlex from './ExpressFlex';
import ExpressDtf from './ExpressDtf';
import ExpressDtg from './ExpressDtg';
import QtyField from './QtyField';
import ExpressEmpty from './ExpressEmpty';
import ExpressSum from './ExpressSum';
import { TECH_OPTIONS, rub, withTech } from './expressModel';
import { printQuote } from './printModel';

const PARAMS = { screen: ExpressSilk, flex: ExpressFlex, dtf: ExpressDtf, dtg: ExpressDtg };
const EMB_MODES = Object.entries(EMB_MODE_LABELS).map(([value, label]) => ({ value, label }));
const EMB_DOPS = [{ value: '', label: 'Нет' }, ...Object.entries(EMB_DOP_LABELS).map(([value, label]) => ({ value, label }))];
const EMB_EXTRAS = [['metallic', 'Металлик'], ['puff', 'Объёмная (пуф)'], ['urgent', 'Срочно']];
// Подписи без «×1,3»: у DTG цветной текстиль — своя таблица, а не множитель
const DTG_TEXTILES = [{ value: 'white', label: 'Белый' }, { value: 'color', label: 'Цветной' }];

/** «Нанесение»: цена одного нанесения без изделия */
export default function PrintMode({ form, onChange }) {
  const { qty, entry, futer, width, height, mode, extras } = form;
  const result = printQuote(form);
  const patch = (next) => onChange({ ...form, ...next });
  const setParam = (key, val) => patch({ entry: { ...entry, [key]: val } });
  const Params = PARAMS[entry.tech];

  return (
    <div className={kit.split}>
      <div className={`${kit.card} ${kit.block}`}>
        <OptionGroup label="Техника" options={TECH_OPTIONS} value={entry.tech} onChange={(tech) => patch({ entry: withTech(entry, tech) })} />
        <div className={kit.fields}>
          <QtyField label="Тираж, шт" value={qty} onChange={(v) => patch({ qty: v })} />
        </div>

        {Params && <Params entry={entry} onParam={setParam} />}
        {entry.tech === 'dtg' && (
          <OptionGroup label="Текстиль" options={DTG_TEXTILES} value={entry.textile} onChange={(v) => setParam('textile', v)} />
        )}
        {entry.tech === 'screen' && (
          <label className={kit.check}>
            <input type="checkbox" checked={futer} onChange={(e) => patch({ futer: e.target.checked })} />
            Печать по&nbsp;футеру
          </label>
        )}
        {entry.tech === 'embroidery' && (
          <>
            <div className={kit.fields}>
              <QtyField label="Ширина, мм" value={width} onChange={(v) => patch({ width: v })} />
              <QtyField label="Высота, мм" value={height} onChange={(v) => patch({ height: v })} />
            </div>
            <OptionGroup label="Где вышиваем" options={EMB_MODES} value={mode} onChange={(v) => patch({ mode: v })} />
            <OptionGroup label="Доп" options={EMB_DOPS} value={form.dop ?? ''} onChange={(v) => patch({ dop: v })} />
            <div role="group" aria-label="Надбавки" className={kit.opts}>
              {EMB_EXTRAS.map(([key, name]) => {
                const on = extras.includes(key);
                return (
                  <button
                    type="button"
                    key={key}
                    aria-pressed={on}
                    className={kit.opt}
                    onClick={() => patch({ extras: on ? extras.filter((k) => k !== key) : [...extras, key] })}
                  >
                    <span className={kit.box}>{on && <Icon name="check" />}</span>
                    <span>
                      <b>{name}</b>
                      <small>+{Math.round(((getPrices().embSurcharges || EMB_SURCHARGES)[key] ?? 0) * 100)}%</small>
                    </span>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>

      <PrintResult result={result} tech={entry.tech} qty={qty} />
    </div>
  );
}

function PrintResult({ result, tech, qty }) {
  const { problem, unit, total, belowMin } = result;
  if (problem === 'qty') return <ExpressEmpty title="Укажите тираж">Цена появится здесь.</ExpressEmpty>;
  if (problem === 'size') return <ExpressEmpty title="Укажите размер макета">Нужны ширина и&nbsp;высота.</ExpressEmpty>;
  if (problem === 'nofit') return <ExpressEmpty title="Макет не&nbsp;помещается">Уменьшите размер: на&nbsp;плёнку DTF он не&nbsp;входит.</ExpressEmpty>;
  if (problem === 'noprice') return <ExpressEmpty title="Нет цены">Для этих параметров в&nbsp;прайсе ничего нет.</ExpressEmpty>;
  return (
    <div className={`${kit.card} ${kit.block}`}>
      <h2>Нанесение</h2>
      <dl className={kit.price}>
        <dt>{TECH_OPTIONS.find((t) => t.value === tech).label}, за&nbsp;штуку</dt>
        <dd>{rub(unit)}</dd>
        <dt>Тираж</dt>
        <dd>×&nbsp;{qty.toLocaleString('ru-RU')}&nbsp;шт</dd>
      </dl>
      <ExpressSum label={<>За&nbsp;тираж</>} value={rub(total)} />
      <p className={kit.muted}>Одно нанесение на&nbsp;одно место, без изделия.</p>
      {belowMin && tech === 'screen' && (
        <p className={`${kit.note} ${kit.noteWarn}`}>Шелкография&nbsp;— от&nbsp;{belowMin}&nbsp;шт: на&nbsp;меньший тираж цена первой ступени.</p>
      )}
      {belowMin && tech === 'embroidery' && (
        <p className={`${kit.note} ${kit.noteWarn}`}>Вышивка меньше {belowMin}&nbsp;шт&nbsp;— по&nbsp;согласованию: здесь цена первой ступени.</p>
      )}
    </div>
  );
}
