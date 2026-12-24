import { useRef, useState } from 'react';
import { useErpStore } from '../../erp/store/useErpStore';
import { EMPLOYEE_ROLE_LABELS, MATERIAL_KIND_LABELS } from '../../erp/types';
import { confirm } from '../../store/useConfirmStore';
import { toast, useToastStore } from '../../store/useToastStore';
import { pluralize } from '../../utils/i18n';
import { Drawer } from '../../ui/Drawer';
import { Select } from '../../ui/kit';
import kit from '../../ui/kit.module.css';
import ui from '../../ui/theme.module.css';
import { Field, MoreMenu, Toggle } from '../parts';
import admin from '../Admin.module.css';
import { codeFrom, draftErrors, openTasks, sameDraft, toDraft, toPatch } from './departmentModel';
import { askDrop, askSave } from './leaveForm';
import { ReportFields } from './ReportFields';
import styles from './Departments.module.css';

const HEAD_ROLES = ['foreman', 'dispatcher', 'manager', 'director'];
const MATERIALS = Object.entries(MATERIAL_KIND_LABELS);

/** Задания останутся, но открыть их будет негде: число — главное, что нужно знать до ответа */
function tasksLine(deptId) {
  const count = openTasks(useErpStore.getState().orders ?? [], deptId);
  return count ? `На участке ${count} ${pluralize(count, 'незакрытое задание', 'незакрытых задания', 'незакрытых заданий')}: открыть их будет негде. ` : '';
}

/** Участок: без `dept` — новый. Сохраняется одной кнопкой, код участка не меняется никогда */
export function DepartmentPanel({ dept, departments, employees, onClose, onAdded, onDisabled, onRestore }) {
  const [start] = useState(() => toDraft(dept));
  const [draft, setDraft] = useState(start);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const formRef = useRef(null);
  const dirty = !sameDraft(start, draft);

  const change = (patch) => { setDraft({ ...draft, ...patch }); setErrors({}); };
  const write = async (action) => {
    setBusy(true);
    try {
      return await action();
    } finally {
      setBusy(false);
    }
  };

  const save = async (close) => {
    if (busy || (dept && !dirty)) return;
    const found = draftErrors(draft, departments, dept?.id);
    setErrors(found);
    if (Object.keys(found).length) {
      requestAnimationFrame(() => formRef.current?.querySelector('[aria-invalid="true"]')?.focus());
      return;
    }
    if (dept?.is_production && !draft.production) {
      const ok = await confirm({
        title: 'Убрать очередь заданий?',
        message: `${tasksLine(dept.id)}${draft.name.trim()} пропадёт из меню, с доски цехов и из маршрута новых заказов. ТЗ участку больше не понадобится.`,
        confirmLabel: 'Убрать',
        variant: 'danger',
      });
      if (!ok) return;
    }
    const { createDepartment, updateDepartment } = useErpStore.getState();
    const patch = toPatch(draft);
    if (dept) {
      if (!(await write(() => updateDepartment(dept.id, patch)))) return;
      toast.success('Сохранено');
      close(true);
      return;
    }
    const last = departments.reduce((max, d) => Math.max(max, d.sort_order), 0);
    const created = await write(() => createDepartment({ ...patch, code: codeFrom(patch.name, `dept_${Date.now().toString(36)}`), sort_order: last + 10 }));
    if (!created) return;
    toast.success(`${created.name}: участок добавлен`);
    await close(true);
    onAdded(created.id);
  };

  const disable = async (close) => {
    const ok = await confirm({
      title: 'Отключить участок?',
      message: `${tasksLine(dept.id)}${dept.name} пропадёт из меню, очередей и с доски цехов. Данные сохранятся, вернуть можно внизу списка.`,
      confirmLabel: 'Отключить',
      variant: 'danger',
    });
    if (!ok || !(await write(() => useErpStore.getState().updateDepartment(dept.id, { active: false })))) return;
    useToastStore.getState().offer(`${dept.name}: участок отключён`, { label: 'Вернуть', run: () => void onRestore(dept) });
    await close(true);
    onDisabled();
  };

  const guard = async (close) => {
    if (!dirty) return true;
    return dept ? askSave(() => save(close)) : askDrop();
  };

  // Назначенный раньше остаётся в списке, даже если сменил должность или отключён
  const heads = employees.filter((e) => e.id === draft.head || (e.active && ((dept && e.department_id === dept.id) || HEAD_ROLES.includes(e.role))));
  return (
    <Drawer
      narrow form title={dept ? dept.name : 'Новый участок'} locked={busy} guard={guard} onClose={onClose}
      actions={(close) => dept && <MoreMenu close={close} items={[{ icon: 'power', label: 'Отключить участок', run: disable }]} />}
      foot={(close) => (
        <>
          <button type="button" className={ui.btn} disabled={busy} onClick={close}>Отмена</button>
          <button type="button" className={`${ui.btn} ${ui.primary}`} disabled={busy} aria-disabled={(dept && !dirty) || undefined} onClick={() => save(close)}>
            {busy ? 'Сохраняем…' : dept ? 'Сохранить' : 'Добавить'}
          </button>
        </>
      )}
    >
      <div ref={formRef}>
        <section className={admin.sect}>
          <Field label="Название" maxLength={80} value={draft.name} error={errors.name} onChange={(e) => change({ name: e.target.value })} />
          <div className={kit.fields}>
            <label className={kit.field}>
              Руководитель
              <Select value={draft.head} onChange={(e) => change({ head: e.target.value })}>
                <option value="">Не&nbsp;назначен</option>
                {draft.head && !heads.some((e) => e.id === draft.head) && <option value={draft.head}>Назначен, имя не&nbsp;загрузилось</option>}
                {heads.map((e) => (
                  <option key={e.id} value={e.id}>{e.role && e.role !== 'pending' ? `${e.full_name}, ${EMPLOYEE_ROLE_LABELS[e.role].toLowerCase()}` : e.full_name}</option>
                ))}
              </Select>
            </label>
            <Field label="Обычный срок, дней" type="number" min="0" inputMode="numeric" value={draft.norm} error={errors.norm} onChange={(e) => change({ norm: e.target.value })} />
          </div>
          <p className={kit.hint}>Срок подставится сам, когда задание возьмут в&nbsp;работу.</p>
        </section>
        <section className={admin.sect}>
          <h3>Как работает</h3>
          <div className={admin.stack}>
            <Toggle
              title="Своя очередь заданий" hint="Участок есть в&nbsp;меню, на&nbsp;доске цехов и&nbsp;в&nbsp;маршруте, ему нужно&nbsp;ТЗ"
              checked={draft.production} onChange={(e) => change({ production: e.target.checked })}
            />
            <Toggle
              title="Может сдать больше тиража" hint="Например, закрой кроит с&nbsp;запасом на&nbsp;брак"
              checked={draft.overPlan} onChange={(e) => change({ overPlan: e.target.checked })}
            />
          </div>
        </section>
        <section className={admin.sect}>
          <h3>Без чего нельзя начать</h3>
          <p className={kit.hint}>Задание подождёт, пока склад не&nbsp;примет отмеченное.</p>
          <div className={kit.groups} role="group" aria-label="Без чего нельзя начать">
            {MATERIALS.map(([kind, label]) => {
              const on = draft.gate.includes(kind);
              return (
                <button key={kind} type="button" className={kit.group} aria-pressed={on} onClick={() => change({ gate: on ? draft.gate.filter((k) => k !== kind) : [...draft.gate, kind] })}>
                  {label[0].toUpperCase() + label.slice(1)}
                </button>
              );
            })}
          </div>
        </section>
        <ReportFields fields={draft.fields} errors={errors} onChange={(fields) => change({ fields })} />
        {dept && <p className={`${kit.hint} ${styles.code}`}>Код участка: {dept.code}</p>}
      </div>
    </Drawer>
  );
}
