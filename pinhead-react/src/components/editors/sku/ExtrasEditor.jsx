import { useState } from 'react';
import { SKU_CATEGORIES } from '../../../data/skuCatalog';
import { confirm } from '../../../store/useConfirmStore';
import { Icon } from '../../../ui/Icon';
import { typograph } from '../../../utils/typograph';
import kit from '../../../ui/kit.module.css';
import ui from '../../../ui/theme.module.css';
import t from './skuTable.module.css';
import x from './Extras.module.css';

const MODES = [['by-category', 'По категории'], ['by-extra', 'По обработке']];

/** Флажок «обработка доступна категории» — подпись связана с контролом, работает с клавиатуры */
function CatCheck({ checked, onChange, children, price }) {
  return (
    <label className={x.item}>
      <input type="checkbox" checked={checked} onChange={onChange} />
      <span className={x.name}>{typeof children === 'string' ? typograph(children) : children}</span>
      {price !== undefined && <span className={x.price}>{price} ₽</span>}
    </label>
  );
}

/**
 * Вкладка «Обработки»: какие обработки доступны каким категориям — двумя
 * взглядами («по категории» и «по обработке»), цена за штуку.
 */
export default function ExtrasEditor({ extras, onUpdate, onAdd, onDelete, onToggleCat, readOnly = false }) {
  const [mode, setMode] = useState('by-category');
  const [selectedCat, setSelectedCat] = useState('tshirts');
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPrice, setNewPrice] = useState(30);

  const handleAdd = (e) => {
    e.preventDefault();
    if (!newName.trim()) return;
    onAdd();
    const idx = extras.length;
    setTimeout(() => {
      onUpdate(idx, 'name', newName.trim());
      onUpdate(idx, 'price', Number(newPrice) || 0);
    }, 0);
    setNewName('');
    setNewPrice(30);
    setShowAddForm(false);
  };

  const handleDelete = async (idx) => {
    const ok = await confirm({ title: `Удалить «${extras[idx]?.name}»?`, variant: 'danger', confirmLabel: 'Удалить' });
    if (!ok) return;
    onDelete(idx);
    if (selectedIdx >= extras.length - 1) setSelectedIdx(Math.max(0, extras.length - 2));
  };

  const current = extras[selectedIdx] || null;

  return (
    <div className={`${kit.card} ${kit.block}`}>
      <div className={t.toolbar}>
        <div className={kit.seg} role="group" aria-label="Вид списка">
          {MODES.map(([id, label]) => (
            <button key={id} type="button" aria-pressed={mode === id} onClick={() => setMode(id)}>{label}</button>
          ))}
        </div>
        <span className={t.count}>Обработок: {extras.length}</span>
      </div>

      {mode === 'by-category' && (
        <>
          <div className={kit.groups} role="group" aria-label="Категория">
            {SKU_CATEGORIES.map((c) => (
              <button key={c.id} type="button" className={kit.group} aria-pressed={selectedCat === c.id}
                onClick={() => setSelectedCat(c.id)}>
                {c.name}
              </button>
            ))}
          </div>
          <fieldset className={t.fieldset} disabled={readOnly}>
            <legend className={kit.srOnly}>
              Обработки категории «{SKU_CATEGORIES.find((c) => c.id === selectedCat)?.name}»
            </legend>
            <div className={x.list}>
              {extras.map((e, i) => (
                <CatCheck key={e.code + i} checked={(e.forCategories || []).includes(selectedCat)}
                  onChange={() => onToggleCat(i, selectedCat)} price={e.price}>
                  {e.name}
                </CatCheck>
              ))}
            </div>
          </fieldset>
        </>
      )}

      {mode === 'by-extra' && (
        <>
          <div className={t.toolbar}>
            <button type="button" className={ui.btn} disabled={selectedIdx <= 0} onClick={() => setSelectedIdx(selectedIdx - 1)}>
              <Icon name="arrowLeft" />Предыдущая
            </button>
            <span className={t.count} aria-live="polite">{current ? `${selectedIdx + 1} из ${extras.length}` : '—'}</span>
            <button type="button" className={ui.btn} disabled={selectedIdx >= extras.length - 1} onClick={() => setSelectedIdx(selectedIdx + 1)}>
              Следующая<Icon name="arrowRight" />
            </button>
          </div>
          {current && (
            <fieldset className={t.fieldset} disabled={readOnly}>
              <legend className={kit.srOnly}>Обработка «{current.name}»</legend>
              <div className={x.detail}>
                <div className={x.row}>
                  <label className={`${kit.field} ${x.wide}`}>
                    <span>Название</span>
                    <input type="text" className={kit.input} value={current.name}
                      onChange={(e) => onUpdate(selectedIdx, 'name', e.target.value)} />
                  </label>
                  <label className={kit.field}>
                    <span>Цена, ₽</span>
                    <input type="number" className={`${kit.input} ${t.short}`} value={current.price}
                      onChange={(e) => onUpdate(selectedIdx, 'price', Number(e.target.value) || 0)} />
                  </label>
                  <button type="button" className={ui.btn} onClick={() => handleDelete(selectedIdx)}>
                    <Icon name="trash" />Удалить обработку
                  </button>
                </div>
                <div className={x.list} role="group" aria-label="Категории обработки">
                  {SKU_CATEGORIES.map((c) => (
                    <CatCheck key={c.id} checked={(current.forCategories || []).includes(c.id)}
                      onChange={() => onToggleCat(selectedIdx, c.id)}>
                      {c.name}
                    </CatCheck>
                  ))}
                </div>
              </div>
            </fieldset>
          )}
        </>
      )}

      {!readOnly && (showAddForm ? (
        <form className={x.row} onSubmit={handleAdd}>
          <label className={`${kit.field} ${x.wide}`}>
            <span>Название обработки</span>
            <input type="text" className={kit.input} value={newName} onChange={(e) => setNewName(e.target.value)} autoFocus />
          </label>
          <label className={kit.field}>
            <span>Цена, ₽</span>
            <input type="number" className={`${kit.input} ${t.short}`} value={newPrice} onChange={(e) => setNewPrice(e.target.value)} />
          </label>
          <button type="submit" className={`${ui.btn} ${ui.primary}`} disabled={!newName.trim()}>Добавить</button>
          <button type="button" className={ui.btn} onClick={() => setShowAddForm(false)}>Отмена</button>
        </form>
      ) : (
        <div>
          <button type="button" className={ui.btn} onClick={() => setShowAddForm(true)}>
            <Icon name="plus" />Добавить обработку
          </button>
        </div>
      ))}
    </div>
  );
}
