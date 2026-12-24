import { useId, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useErpStore } from '../../erp/store/useErpStore';
import { BYPASS_KIND_HINTS } from '../../erp/types';
import { confirm } from '../../store/useConfirmStore';
import { toast } from '../../store/useToastStore';
import { Drawer } from '../../ui/Drawer';
import { Select } from '../../ui/kit';
import kit from '../../ui/kit.module.css';
import ui from '../../ui/theme.module.css';
import { typograph } from '../../utils/typograph';
import admin from '../Admin.module.css';
import { Warn } from '../parts';
import styles from './Checks.module.css';
import { askDrop } from './leaveForm';

/** «Всё производство» в селекте; в базе это `null`, а пустая строка значит «не выбрано» */
const ALL = 'all';

/** Панель «Снять проверку»: где и почему. `active` — действующие снятия этой же проверки */
export function CheckPanel({ kind, title, active, onDone, onClose }) {
  const { orders, loaded, loadError, loadAll, createBypass } = useErpStore(
    useShallow((s) => ({ orders: s.orders, loaded: s.loaded, loadError: s.loadError, loadAll: s.loadAll, createBypass: s.createBypass })),
  );
  const [where, setWhere] = useState('');
  const [why, setWhy] = useState('');
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const whereId = useId();
  const whyId = useId();

  const running = orders.filter((o) => o.status === 'active');
  const name = (o) => o.title || o.bitrix_id || o.id.slice(0, 8);
  // Повтор сервер отклонит уникальным индексом: говорим об этом у поля, до отправки
  const taken = active.some((b) => (b.order_id ?? ALL) === where);
  const whereError = taken ? 'Здесь эта проверка уже снята' : errors.where;
  const hint = `${typograph(BYPASS_KIND_HINTS[kind])}.`;

  const submit = async (close) => {
    if (busy) return;
    if (!where || taken) {
      if (!where) setErrors({ where: 'Выберите, где снять' });
      document.getElementById(whereId).focus();
      return;
    }
    if (!why.trim()) {
      setErrors({ why: 'Напишите причину, она останется в\u00a0журнале' });
      document.getElementById(whyId).focus();
      return;
    }
    const scope = where === ALL
      ? 'Действует для\u00a0всех заказов сразу.'
      : `Действует для\u00a0заказа «${typograph(name(running.find((o) => o.id === where) ?? { id: where }))}».`;
    const yes = await confirm({
      title: 'Снять проверку?', message: `${hint} ${scope} Снятие видно цеху и\u00a0остаётся в\u00a0журнале.`, confirmLabel: 'Снять', variant: 'danger',
    });
    if (!yes) return;
    setBusy(true);
    const created = await createBypass(kind, where === ALL ? null : where, why);
    setBusy(false);
    if (!created) return;
    toast.success('Проверка снята');
    onDone(created.id);
    void close(true);
  };

  return (
    <Drawer
      title="Снять проверку" sub={title} narrow form locked={busy} onClose={onClose}
      guard={() => (where || why.trim() ? askDrop() : true)}
      foot={(close) => (
        <>
          <button type="button" className={ui.btn} disabled={busy} onClick={() => { void close(); }}>Отмена</button>
          <button type="button" className={`${ui.btn} ${ui.primary} ${styles.danger}`} aria-disabled={busy || undefined} onClick={() => { void submit(close); }}>Снять проверку</button>
        </>
      )}
    >
      <div className={admin.sect}>
        <p className={kit.muted}>{hint}</p>
        <div className={kit.field}>
          <label htmlFor={whereId}>Где</label>
          <Select
            id={whereId} value={where} aria-invalid={Boolean(whereError)} aria-describedby={`${whereId}-note`}
            onChange={(e) => { setWhere(e.target.value); setErrors({}); }}
          >
            <option value="">Выберите</option>
            <option value={ALL}>Все заказы</option>
            {running.map((o) => <option key={o.id} value={o.id}>{name(o)}</option>)}
          </Select>
          <span id={`${whereId}-note`} className={whereError ? kit.fieldError : kit.hint}>
            {whereError
              || (loadError ? 'Список заказов не\u00a0загрузился.'
                : !loaded ? 'Загружаем заказы…'
                  : running.length ? 'Лучше снять для\u00a0одного заказа: остальные пойдут по\u00a0обычным правилам.' : 'Действующих заказов в\u00a0производстве сейчас нет.')}
          </span>
          {loadError && <button type="button" className={`${ui.btn} ${ui.sm}`} onClick={() => { void loadAll(); }}>Загрузить заказы ещё раз</button>}
        </div>
        {where === ALL && !taken && <Warn icon="alert" title={'Снимется для\u00a0всех заказов сразу'}>И&nbsp;для&nbsp;новых тоже, пока проверку не&nbsp;вернут.</Warn>}
        <div className={kit.field}>
          <label htmlFor={whyId}>Причина</label>
          <textarea
            id={whyId} className={kit.input} value={why} placeholder={'Например, склад не\u00a0может провести приёмку из-за ошибки'}
            aria-invalid={Boolean(errors.why)} aria-describedby={errors.why ? `${whyId}-error` : undefined}
            onChange={(e) => { setWhy(e.target.value); setErrors({}); }}
          />
          {errors.why && <span id={`${whyId}-error`} className={kit.fieldError}>{errors.why}</span>}
        </div>
      </div>
    </Drawer>
  );
}
