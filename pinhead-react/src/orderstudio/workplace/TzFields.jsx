import kit from '../../ui/kit.module.css';
import MoreFields from './MoreFields';

/** Что заполнено под «Подробно для ТЗ»; крой не называем — он приходит из модели */
const DETAILS = [
  ['main_fabric', 'Полотно'],
  ['color_supplier', 'Цвет полотна'],
  ['trim_material', 'Отделка'],
  ['client_pattern', 'Лекало клиента'],
  ['model_description', 'Описание модели'],
  ['cutting_note', 'Заметки кроя'],
  ['sewing_note', 'Заметки пошива'],
  ['labels_note', 'Комментарий к\u00a0биркам'],
];

/** «Крой и пошив для ТЗ»: одно поле на виду, остальные — по раскрытию */
export default function TzFields({ item, readOnly, asked, onChange }) {
  const text = (field) => ({ className: kit.input, value: item[field], onChange: (e) => onChange({ [field]: e.target.value }) });
  return (
    <fieldset className={kit.fieldset} disabled={readOnly}>
      <label className={kit.field}>Особенности кроя и пошива
        <textarea {...text('tz_comment')} rows={3} placeholder="Например: удлинить рукав на 3 см, двойная строчка по низу" aria-describedby="tz-comment-hint" />
        <span id="tz-comment-hint" className={kit.hint}>Комментарий к&nbsp;ТЗ: печатается в&nbsp;документе отдельной строкой</span>
      </label>
      <MoreFields title="Подробно для ТЗ" asked={asked} filled={DETAILS.filter(([f]) => item[f].trim()).map(([, name]) => name)}>
        <label className={kit.field}>Полотно для ТЗ
          <input {...text('main_fabric')} placeholder="Кулирка, 100% хлопок, 180 г/м²" />
        </label>
        <label className={kit.field}>Цвет полотна / поставщик
          <input {...text('color_supplier')} placeholder="Чёрный / Медас" />
        </label>
        <label className={kit.field}>Отделка
          <input {...text('trim_material')} placeholder="Рибана 1×1" />
        </label>
        <label className={kit.field}>Крой
          <input {...text('fit')} />
        </label>
        <label className={`${kit.field} ${kit.wide}`}>Лекало клиента
          <input {...text('client_pattern')} aria-describedby="tz-pattern-hint" />
          <span id="tz-pattern-hint" className={kit.hint}>Если шьём по&nbsp;лекалам клиента. В&nbsp;ТЗ печатается вместо названия модели</span>
        </label>
        <label className={`${kit.field} ${kit.wide}`}>Описание модели
          <textarea {...text('model_description')} />
        </label>
        <label className={`${kit.field} ${kit.wide}`}>Заметки кроя
          <textarea {...text('cutting_note')} />
        </label>
        <label className={`${kit.field} ${kit.wide}`}>Заметки пошива
          <textarea {...text('sewing_note')} />
        </label>
        <label className={`${kit.field} ${kit.wide}`}>Бирки — общий комментарий
          <input {...text('labels_note')} />
        </label>
      </MoreFields>
    </fieldset>
  );
}
