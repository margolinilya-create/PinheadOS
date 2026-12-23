import { SKU_CATEGORIES } from '../../../data/skuCatalog';
import { Dialog } from '../../../ui/Drawer';
import { Select } from '../../../ui/kit';
import kit from '../../../ui/kit.module.css';
import ui from '../../../ui/theme.module.css';
import m from './SkuModal.module.css';

/** «Добавить модель» каталога: форма ввода не закрывается промахом мимо окна */
export default function AddSkuModal({ addForm, setAddForm, onAdd, onClose }) {
  const set = (patch) => setAddForm({ ...addForm, ...patch });
  return (
    <Dialog
      title="Добавить модель" onClose={onClose} form
      foot={(close) => (
        <>
          <button type="button" className={ui.btn} onClick={close}>Отмена</button>
          <button type="submit" form="sku-add-form" className={`${ui.btn} ${ui.primary}`} disabled={!addForm.name.trim()}>Добавить модель</button>
        </>
      )}
    >
      <form
        id="sku-add-form"
        className={m.body}
        onSubmit={(e) => { e.preventDefault(); if (addForm.name.trim()) onAdd(); }}
      >
        <div className={kit.field}>
          <label htmlFor="sku-add-name">Название</label>
          <input id="sku-add-name" type="text" className={kit.input} value={addForm.name}
            onChange={e => set({ name: e.target.value })} placeholder="Например, Футболка оверсайз" autoFocus />
        </div>
        <div className={kit.field}>
          <label htmlFor="sku-add-category">Категория</label>
          <Select id="sku-add-category" value={addForm.category}
            onChange={e => set({ category: e.target.value })}>
            {SKU_CATEGORIES.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </div>
        {addForm.category !== 'accessories' && (
          <div className={kit.field}>
            <label htmlFor="sku-add-fit">Fit</label>
            <Select id="sku-add-fit" value={addForm.fit} onChange={e => set({ fit: e.target.value })}>
              <option value="regular">Regular</option>
              <option value="free">Free</option>
              <option value="oversize">Oversize</option>
            </Select>
          </div>
        )}
      </form>
    </Dialog>
  );
}
