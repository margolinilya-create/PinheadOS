import { useEffect, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useErpStore } from '../../erp/store/useErpStore';
import { MATERIAL_KIND_LABELS } from '../../erp/types';
import { toast } from '../../store/useToastStore';
import { typograph } from '../../utils/typograph';
import { Icon } from '../../ui/Icon';
import { Empty, PageSkeleton } from '../../ui/kit';
import kit from '../../ui/kit.module.css';
import admin from '../Admin.module.css';
import { DepartmentPanel } from './DepartmentPanel';
import { moveWrites } from './departmentModel';
import { LoadError, MoveButtons, OffList } from './shared';
import { useSlide } from './useSlide';
import styles from './Departments.module.css';

function deptHint(dept) {
  const waits = (dept.gate_material_kinds ?? []).map((k) => MATERIAL_KIND_LABELS[k]).join(', ');
  const text = [dept.is_production && 'своя очередь заданий', waits && `ждёт: ${waits}`].filter(Boolean).join(', ');
  return text && text[0].toUpperCase() + text.slice(1);
}

/** Участки производства: порядок стрелками, остальное — в панели. Участок не удаляется: на него ссылаются этапы заказов */
export function Departments({ adding, onAddClose }) {
  const { departments, loaded, failed, employees, loadAll, updateDepartment } = useErpStore(useShallow((s) => ({
    departments: s.departments, loaded: s.loaded, failed: s.loadError, employees: s.employees, loadAll: s.loadAll, updateDepartment: s.updateDepartment,
  })));
  const [openId, setOpenId] = useState(null);
  // Порядок на экране, пока номера ещё пишутся
  const [order, setOrder] = useState(null);
  // Куда поставить фокус, когда панель закроется: её кнопки-источника уже нет или нужна новая строка
  const [focus, setFocus] = useState(null);

  useEffect(() => { if (!useErpStore.getState().loaded) void loadAll(); }, [loadAll]);

  const active = departments.filter((d) => d.active).sort((a, b) => a.sort_order - b.sort_order);
  const shown = order ? order.map((id) => active.find((d) => d.id === id)).filter(Boolean) : active;
  const { listRef, remember } = useSlide(shown.map((d) => d.id).join());

  useEffect(() => { if (focus) listRef.current?.querySelector(focus.at)?.focus(); }, [focus, listRef]);

  if (failed && !loaded) return <LoadError title="Не удалось загрузить участки" onRetry={loadAll} />;
  if (!loaded) return <PageSkeleton />;

  const focusAt = (at) => setFocus({ at });

  const move = async (dept, by) => {
    if (order) return;
    const writes = moveWrites(active, dept.id, by);
    const ids = active.map((d) => d.id);
    const at = ids.indexOf(dept.id);
    [ids[at], ids[at + by]] = [ids[at + by], ids[at]];
    remember();
    setOrder(ids);
    const done = [];
    for (const w of writes) {
      if (!(await updateDepartment(w.id, { sort_order: w.sort_order }))) {
        for (const d of done) await updateDepartment(d.id, { sort_order: d.was });
        break;
      }
      done.push(w);
    }
    if (done.length < writes.length) remember();
    setOrder(null);
  };

  const restore = async ({ id, name }) => {
    if (!(await updateDepartment(id, { active: true }))) return;
    toast.success(`${name}: участок возвращён`);
    focusAt(`[data-row="${id}"] button`);
  };

  const row = (dept, i) => {
    const hint = deptHint(dept);
    const head = employees.find((e) => e.id === dept.head_employee_id)?.full_name;
    const norm = dept.norm_days ? `Срок ${dept.norm_days}\u00a0дн.` : '';
    return (
      <li key={dept.id} data-row={dept.id} className={styles.row}>
        <button type="button" className={styles.main} onClick={() => setOpenId(dept.id)}>
          <span className={admin.who}><b>{typograph(dept.name)}</b>{hint && <small>{typograph(hint)}</small>}</span>
          {(head || norm) && <span className={admin.two}>{head || norm}{head && norm && <small>{norm}</small>}</span>}
          <Icon name="chevronRight" />
        </button>
        <MoveButtons name={dept.name} first={i === 0} last={i === shown.length - 1} onMove={(by) => move(dept, by)} />
      </li>
    );
  };

  const opened = departments.find((d) => d.id === openId);
  return (
    <>
      <div ref={listRef} className={`${kit.card} ${admin.list}`}>
        {shown.length > 0
          ? <ul>{shown.map(row)}</ul>
          : <Empty title={departments.length ? 'Все участки отключены' : 'Участков нет'} text={departments.length ? 'Верните нужный из списка ниже.' : 'Добавьте первый: он появится в меню и на доске цехов.'} />}
        <OffList items={departments.filter((d) => !d.active)} onBack={restore} />
      </div>
      <p className={`${kit.muted} ${admin.foot}`}>В&nbsp;этом порядке участки идут в&nbsp;меню и&nbsp;на&nbsp;доске цехов.</p>
      {adding && <DepartmentPanel departments={departments} employees={employees} onClose={onAddClose} onAdded={(id) => focusAt(`[data-row="${id}"] button`)} />}
      {opened && (
        <DepartmentPanel
          key={opened.id} dept={opened} departments={departments} employees={employees}
          onClose={() => setOpenId(null)} onDisabled={() => focusAt('button[aria-expanded]')} onRestore={restore}
        />
      )}
    </>
  );
}
