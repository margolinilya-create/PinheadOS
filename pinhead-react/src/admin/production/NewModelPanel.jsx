import { useRef, useState } from 'react';
import { useErpStore } from '../../erp/store/useErpStore';
import { toast } from '../../store/useToastStore';
import { Drawer } from '../../ui/Drawer';
import kit from '../../ui/kit.module.css';
import ui from '../../ui/theme.module.css';
import { Field } from '../parts';
import admin from '../Admin.module.css';
import { askDrop } from './leaveForm';

const TAKEN = 'Модель с\u00a0таким артикулом уже есть';

/** Новая модель — черновик: в заказах она появится после «Выпустить в работу» */
export function NewModelPanel({ cards, onClose, onAdded }) {
  const [draft, setDraft] = useState({ code: '', name: '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const formRef = useRef(null);
  const change = (patch) => { setDraft({ ...draft, ...patch }); setErrors({}); };
  const show = (found) => {
    setErrors(found);
    requestAnimationFrame(() => formRef.current?.querySelector('[aria-invalid="true"]')?.focus());
  };

  const add = async (close) => {
    if (busy) return;
    const code = draft.code.trim();
    const name = draft.name.trim();
    const taken = (list) => list.some((c) => c.code.toLowerCase() === code.toLowerCase());
    const found = {
      ...(!code && { code: 'Укажите артикул' }),
      ...(code && taken(cards) && { code: TAKEN }),
      ...(!name && { name: 'Укажите название' }),
    };
    if (Object.keys(found).length) { show(found); return; }
    setBusy(true);
    const { createSkuCard, loadSkuCards } = useErpStore.getState();
    const row = await createSkuCard({ code, name });
    // Тот же артикул мог только что завести кто-то другой: спрашиваем базу, а не свой список
    if (!row) await loadSkuCards();
    setBusy(false);
    if (!row) {
      if (taken(useErpStore.getState().skuCards)) show({ code: TAKEN });
      return;
    }
    toast.success(`${row.name}: модель добавлена`);
    await close(true);
    onAdded(row.id);
  };

  return (
    <Drawer
      narrow form title="Новая модель" locked={busy} guard={() => !(draft.code || draft.name) || askDrop()} onClose={onClose}
      foot={(close) => (
        <>
          <button type="button" className={ui.btn} disabled={busy} onClick={close}>Отмена</button>
          <button type="button" className={`${ui.btn} ${ui.primary}`} disabled={busy} onClick={() => add(close)}>{busy ? 'Добавляем…' : 'Добавить'}</button>
        </>
      )}
    >
      <section ref={formRef} className={admin.sect}>
        <Field label="Артикул" maxLength={40} autoComplete="off" value={draft.code} error={errors.code} onChange={(e) => change({ code: e.target.value })} />
        <p className={kit.hint}>Тот&nbsp;же, что в&nbsp;каталоге цен: по&nbsp;нему они и&nbsp;связаны. Потом артикул не&nbsp;поменять.</p>
        <Field label="Название" maxLength={120} value={draft.name} error={errors.name} onChange={(e) => change({ name: e.target.value })} />
      </section>
    </Drawer>
  );
}
