import { useId, useRef } from 'react';
import { RESULT_FIELD_TARGET_LABELS } from '../../erp/types';
import { Icon } from '../../ui/Icon';
import { Select } from '../../ui/kit';
import kit from '../../ui/kit.module.css';
import ui from '../../ui/theme.module.css';
import { Field } from '../parts';
import admin from '../Admin.module.css';
import { newField } from './departmentModel';
import styles from './Departments.module.css';

/** Какие числа участок вносит, сдавая работу. Пусто — одно число «сколько сделано» */
export function ReportFields({ fields, errors, onChange }) {
  const id = useId();
  const boxRef = useRef(null);
  const focusField = (index) => requestAnimationFrame(() => {
    const box = boxRef.current?.querySelectorAll('fieldset')[index];
    (box?.querySelector('input') ?? boxRef.current?.querySelector('[data-add]'))?.focus();
    box?.scrollIntoView({ block: 'nearest' });
  });
  const patch = (key, value) => onChange(fields.map((f) => (f.key === key ? { ...f, ...value } : f)));

  return (
    <section ref={boxRef} className={admin.sect}>
      <h3>Отчёт при сдаче</h3>
      <p className={kit.hint}>{fields.length ? 'Что участок вносит, когда сдаёт работу.' : 'Участок вносит одно число: сколько сделано. Нужно больше, добавьте поля.'}</p>
      {fields.map((f, i) => {
        const wrong = errors[`target-${f.key}`];
        const targetId = `${id}-${f.key}`;
        return (
          <fieldset key={f.key} className={styles.report}>
            <legend>Поле {i + 1}</legend>
            <button
              type="button" className={kit.iconBtn} aria-label={`Удалить поле: ${f.label || i + 1}`} title="Удалить поле"
              onClick={() => { onChange(fields.filter((x) => x.key !== f.key)); focusField(Math.min(i, fields.length - 2)); }}
            >
              <Icon name="trash" />
            </button>
            <div className={styles.reportTop}>
              <Field label="Подпись" maxLength={60} value={f.label} error={errors[`label-${f.key}`]} onChange={(e) => patch(f.key, { label: e.target.value })} />
              <Field label="Единица" maxLength={12} value={f.unit} onChange={(e) => patch(f.key, { unit: e.target.value })} />
            </div>
            <div className={kit.field}>
              <label htmlFor={targetId}>Куда идёт число</label>
              <Select id={targetId} value={f.target} aria-invalid={Boolean(wrong)} aria-describedby={wrong ? `${targetId}-error` : undefined} onChange={(e) => patch(f.key, { target: e.target.value })}>
                <option value="">Выберите</option>
                {Object.entries(RESULT_FIELD_TARGET_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </Select>
              {wrong && <span id={`${targetId}-error`} className={kit.fieldError}>{wrong}</span>}
            </div>
            <label className={kit.check}><input type="checkbox" checked={f.required} onChange={(e) => patch(f.key, { required: e.target.checked })} />Обязательное</label>
          </fieldset>
        );
      })}
      <div>
        <button type="button" data-add="" className={`${ui.btn} ${ui.sm}`} onClick={() => { onChange([...fields, newField()]); focusField(fields.length); }}><Icon name="plus" />Добавить поле</button>
      </div>
    </section>
  );
}
