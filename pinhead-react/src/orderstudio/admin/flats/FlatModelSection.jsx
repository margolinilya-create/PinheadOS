import { useState } from 'react';
import { SKU_CATEGORIES } from '../../../data/skuCatalog';
import { GARMENT_TYPE_LABELS } from '../../design/catalog/flatLabels';
import { updateMeta } from '../../design/edit/flatEdit';
import { addSize, removeSize, setBaseSize } from '../../design/edit/flatSizes';
import { GARMENT_TYPES } from '../../design/types';
import { Icon } from '../../../ui/Icon';
import ModelPicker from './ModelPicker';
import { Field, FieldErrors } from './flatFields';
import { ACTIVE_HINT, errorsAt, errorTextId, fieldAria, flatFieldId, OFF_TEXT } from './flatEditorView';
import kit from '../../../ui/kit.module.css';
import ui from '../../../ui/theme.module.css';
import { Select } from '../../../ui/kit';
import shared from '../admin.module.css';
import styles from './FlatEditor.module.css';

const FITS = [['regular', 'Regular'], ['oversize', 'Oversize'], ['free', 'Free'], ['classic', 'Classic']];

function Toggles({ label, options, value, onChange }) {
  const flip = (id) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);
  return (
    <div className={kit.groups} role="group" aria-label={label}>
      <span className={`${kit.label} ${styles.groupLabel}`} aria-hidden="true">{label}</span>
      {options.map(([id, name]) => (
        <button key={id} type="button" className={kit.group} aria-pressed={value.includes(id)} onClick={() => flip(id)}>{name}</button>
      ))}
    </div>
  );
}

/**
 * Вкладка «Модель и подбор»: метаданные флэта — правка без новой версии (К6).
 * Имя, тип, «Силуэт: типовой / точный», «Предлагать для новых позиций»,
 * модели, категории, посадки, размеры; «Сделать точный силуэт для модели».
 */
export default function FlatModelSection({ ctx }) {
  const { draft } = ctx;
  const [size, setSize] = useState('');
  const meta = (p) => ctx.edit((f) => updateMeta(f, p));
  const err = (field) => errorsAt(ctx.errors, undefined, undefined, field);
  const described = (field) => (err(field).length ? errorTextId(flatFieldId(field)) : undefined);
  const addOne = () => {
    ctx.edit((f) => addSize(f, size));
    setSize('');
  };

  return (
    <section className={styles.section} aria-labelledby="flat-model-head">
      <div className={`${kit.card} ${kit.block}`}>
      <h3 id="flat-model-head">Модель и&nbsp;подбор</h3>
      <Field id={flatFieldId('name')} label="Название флэта" errors={err('name')}>
        <input {...fieldAria(flatFieldId('name'), err('name'))} className={kit.input} value={draft.name} onChange={(e) => meta({ name: e.target.value })} />
      </Field>
      <Field id={flatFieldId('garment_type')} label="Тип изделия" errors={err('garment_type')}>
        <Select {...fieldAria(flatFieldId('garment_type'), err('garment_type'))} value={draft.garment_type} onChange={(e) => meta({ garment_type: e.target.value })}>
          {!GARMENT_TYPES.includes(draft.garment_type) && <option value={draft.garment_type}>{`Неизвестный тип: ${draft.garment_type}`}</option>}
          {GARMENT_TYPES.map((t) => <option key={t} value={t}>{GARMENT_TYPE_LABELS[t]}</option>)}
        </Select>
      </Field>

      </div>

      <fieldset className={`${kit.card} ${styles.group}`} id={flatFieldId('typical')} tabIndex={-1}>
        <legend>Силуэт</legend>
        <label className={kit.check}>
          <input type="radio" name="flat-typical" checked={draft.typical} onChange={() => meta({ typical: true })} />
          Типовой для вида изделия
        </label>
        <label className={kit.check}>
          <input type="radio" name="flat-typical" checked={!draft.typical} onChange={() => meta({ typical: false })} />
          Точный для выбранных моделей
        </label>
      </fieldset>

      <div className={`${kit.card} ${kit.block}`}>
      <label className={shared.toggle} htmlFor={flatFieldId('active')}>
        <input id={flatFieldId('active')} className={shared.switch} type="checkbox" checked={draft.active} onChange={(e) => meta({ active: e.target.checked })} aria-describedby="flat-active-hint" />
        Предлагать для новых позиций
      </label>
      <p id="flat-active-hint" className={kit.muted}>{draft.active ? ACTIVE_HINT : OFF_TEXT}</p>

      <ModelPicker id={flatFieldId('sku_codes')} label="Модели" skus={ctx.skus} categories={draft.categories} value={draft.sku_codes}
        onChange={(codes) => meta({ sku_codes: codes })} describedBy={described('sku_codes')} />
      <FieldErrors id={flatFieldId('sku_codes')} errors={err('sku_codes')} />

      <Toggles label="Категории" options={SKU_CATEGORIES.map((c) => [c.id, c.name])} value={draft.categories} onChange={(v) => meta({ categories: v })} />
      <Toggles label="Посадки (пусто — любая)" options={FITS} value={draft.fits} onChange={(v) => meta({ fits: v })} />

      </div>

      <fieldset className={`${kit.card} ${styles.group}`} id={flatFieldId('sizes')} tabIndex={-1}>
        <legend>Размеры</legend>
        <ul className={styles.chips} aria-label="Размеры флэта">
          {draft.sizes.map((s) => (
            <li key={s} className={styles.chip}>
              {s}
              {s === draft.base_size ? <span className={styles.tag}>базовый</span> : (
                <button type="button" className={styles.chipX} aria-label={`Удалить размер ${s}`} onClick={() => ctx.edit((f) => removeSize(f, s))}>
                  <Icon name="x" />
                </button>
              )}
            </li>
          ))}
        </ul>
        <div className={styles.inline}>
          <label className={kit.field} htmlFor="flat-size-add">
            Новый размер
            <input id="flat-size-add" className={kit.input} value={size} onChange={(e) => setSize(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') addOne(); }} />
          </label>
          <button type="button" className={ui.btn} onClick={addOne} disabled={!size.trim()}>Добавить размер</button>
        </div>
        {draft.sizes.length > 0 && (
          <label className={kit.field} htmlFor={flatFieldId('base_size')}>
            Базовый размер
            <Select id={flatFieldId('base_size')} value={draft.base_size} onChange={(e) => ctx.edit((f) => setBaseSize(f, e.target.value))}>
              {draft.sizes.map((s) => <option key={s} value={s}>{s}</option>)}
            </Select>
          </label>
        )}
      </fieldset>

      {ctx.onMakeExact && (
        <button type="button" className={`${ui.btn} ${styles.self}`} onClick={ctx.onMakeExact}>Сделать точный силуэт для модели</button>
      )}
    </section>
  );
}
