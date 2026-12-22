import { useRef, useState } from 'react';
import { useStore } from '../../../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { SIZES } from '../../../data';
import { isAccessory } from '../../../utils/pricing';
import { sizeOrder } from '../../../store/slices/helpers';
import { useEffectiveRules } from '../../../hooks/useEffectiveRules';
import { isSizeAvailable as checkSizeRule } from '../../../utils/skuRules';
import { Icon } from '../../../ui/Icon';
import kit from '../../../ui/kit.module.css';
import ui from '../../../ui/theme.module.css';
import panel from './panel.module.css';
import styles from './SizeTable.module.css';

function buildSortedRows(stdSizes, sizes, customSizes) {
  const stdRows = stdSizes.map(s => ({ type: 'std', label: s, qty: sizes[s] || 0 }));
  const customRows = (customSizes || []).map((cs, i) => ({ type: 'custom', label: cs.label, qty: cs.qty || 0, idx: i }));
  const all = [...stdRows, ...customRows];
  all.sort((a, b) => sizeOrder(a.label) - sizeOrder(b.label));
  return all;
}

/** Клетка размера: подпись (или название своего размера), количество и «−/+» */
function SizeCell({ name, head, value, qty, unavailable, disabled, inputRef, onKeyDown, onInput, onStep, inputName, minus, plus, children }) {
  return (
    <div
      className={[styles.cell, qty > 0 && styles.has, unavailable && styles.unavailable].filter(Boolean).join(' ')}
      title={unavailable ? `${name} недоступен для этого артикула` : undefined}
    >
      {head}
      <input
        ref={inputRef}
        type="number"
        inputMode="numeric"
        className={styles.qtyInput}
        min={0}
        max={99999}
        value={value}
        placeholder="0"
        aria-label={inputName}
        disabled={disabled}
        onChange={(e) => onInput(e.target.value)}
        onKeyDown={onKeyDown}
      />
      <div className={styles.step}>
        <button type="button" className={styles.qtyBtn} aria-label={minus} disabled={disabled} onClick={() => onStep(-1)}><Icon name="minus" /></button>
        <button type="button" className={styles.qtyBtn} aria-label={plus} disabled={disabled} onClick={() => onStep(1)}><Icon name="plus" /></button>
      </div>
      {children}
    </div>
  );
}

/** Размеры позиции. `readOnly` — поля и кнопки закрыты, добавить размер нельзя. Цены здесь нет: она у позиции одна */
export default function SizeTable({ readOnly = false }) {
  const { type, sku, sizes, setSize, setOneSizeQty, customSizes, addCustomSize, removeCustomSize, setCustomSizeQty, setCustomSizeLabel } = useStore(
    useShallow(s => ({ type: s.type, sku: s.sku, sizes: s.sizes, setSize: s.setSize, setOneSizeQty: s.setOneSizeQty,
      customSizes: s.customSizes, addCustomSize: s.addCustomSize, removeCustomSize: s.removeCustomSize,
      setCustomSizeQty: s.setCustomSizeQty, setCustomSizeLabel: s.setCustomSizeLabel }))
  );
  const [showAddForm, setShowAddForm] = useState(false);
  const [newLabel, setNewLabel] = useState('');
  const [newQty, setNewQty] = useState(0);
  const sizeRefs = useRef({});
  const isAcc = isAccessory(type);
  const rules = useEffectiveRules();

  const isSizeAvailable = (s) => {
    // Check per-SKU availableSizes (existing behavior)
    if (sku?.availableSizes && !sku.availableSizes.includes(s)) return false;
    // Check category rules
    if (rules && !checkSizeRule(rules, s)) return false;
    return true;
  };

  const handleSizeKeyDown = (e, currentLabel, allLabels) => {
    if (e.key === 'Tab' && !e.shiftKey) {
      const idx = allLabels.indexOf(currentLabel);
      if (idx >= 0 && idx < allLabels.length - 1) {
        e.preventDefault();
        const nextLabel = allLabels[idx + 1];
        sizeRefs.current[nextLabel]?.focus();
      }
    }
  };

  if (isAcc) {
    const qty = sizes['ONE SIZE'] || 1;
    return (
      <div className={`${panel.section} ${styles.one}`}>
        <SizeCell
          head={<span className={styles.label}>Тираж, шт</span>}
          value={qty}
          qty={qty}
          disabled={readOnly}
          inputName="Тираж"
          minus="Уменьшить тираж"
          plus="Увеличить тираж"
          onInput={(v) => setOneSizeQty(Math.min(99999, parseInt(v) || 1))}
          onStep={(d) => setOneSizeQty(qty + d)}
        />
      </div>
    );
  }

  const stdQty = Object.values(sizes).reduce((s, v) => s + (parseInt(v) || 0), 0);
  const customQty = (customSizes || []).reduce((s, c) => s + (parseInt(c.qty) || 0), 0);

  const allRows = buildSortedRows(SIZES, sizes, customSizes);
  const inputKeyOf = (r) => (r.type === 'std' ? r.label : 'cs-' + r.idx);
  const allInputLabels = allRows.filter(r => r.type !== 'std' || isSizeAvailable(r.label)).map(inputKeyOf);

  const handleAddSize = () => {
    const raw = newLabel.trim().toUpperCase();
    if (!raw) return;
    const xMatch = raw.match(/^(X+)L$/);
    const normalized = xMatch && xMatch[1].length >= 2
      ? `${xMatch[1].length}XL`
      : raw;
    const allExisting = [...SIZES.map(s => s.toUpperCase()), ...(customSizes || []).map(c => c.label.toUpperCase())];
    if (allExisting.includes(normalized)) {
      setNewLabel('');
      return;
    }
    addCustomSize(normalized);
    if (newQty > 0) {
      setTimeout(() => {
        const cs = useStore.getState().customSizes;
        const idx = cs.findIndex(c => c.label === normalized);
        if (idx >= 0) setCustomSizeQty(idx, newQty);
      }, 0);
    }
    setNewLabel('');
    setNewQty(0);
    setShowAddForm(false);
  };

  return (
    <div className={panel.section}>
      <div className={styles.grid}>
        {allRows.map((row) => {
          const std = row.type === 'std';
          const available = std ? isSizeAvailable(row.label) : true;
          const inputKey = inputKeyOf(row);
          const qty = parseInt(row.qty) || 0;
          const set = (v) => (std ? setSize(row.label, v) : setCustomSizeQty(row.idx, v));
          return (
            <SizeCell
              key={inputKey}
              name={row.label}
              head={std
                ? <span className={styles.label}>{row.label}</span>
                : <input type="text" className={styles.labelInput} aria-label="Название размера" disabled={readOnly} value={row.label} onChange={e => setCustomSizeLabel(row.idx, e.target.value)} />}
              value={row.qty || ''}
              qty={qty}
              unavailable={!available}
              disabled={!available || readOnly}
              inputRef={el => { sizeRefs.current[inputKey] = el; }}
              onKeyDown={e => handleSizeKeyDown(e, inputKey, allInputLabels)}
              inputName={`Размер ${row.label}`}
              minus={`Уменьшить ${row.label}`}
              plus={`Увеличить ${row.label}`}
              onInput={set}
              onStep={(d) => set(Math.max(0, qty + d))}
            >
              {!std && !readOnly && (
                <button type="button" className={`${kit.iconBtn} ${styles.removeBtn}`} onClick={() => removeCustomSize(row.idx)} aria-label={`Удалить размер ${row.label}`}><Icon name="x" /></button>
              )}
            </SizeCell>
          );
        })}
      </div>
      <p className={styles.total}>Тираж: <b>{stdQty + customQty}&nbsp;шт</b></p>

      {readOnly ? null : showAddForm ? (
        <div className={styles.addForm}>
          <label className={`${kit.field} ${styles.addField}`}>Размер
            <input
              type="text"
              className={kit.input}
              placeholder="4XL, 5XL..."
              value={newLabel}
              onChange={e => setNewLabel(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleAddSize()}
              autoFocus
            />
          </label>
          <label className={`${kit.field} ${styles.addField}`}>Кол-во
            <input
              type="number"
              className={kit.input}
              min={0}
              value={newQty || ''}
              placeholder="0"
              onChange={e => setNewQty(parseInt(e.target.value) || 0)}
              onKeyDown={e => e.key === 'Enter' && handleAddSize()}
            />
          </label>
          <button type="button" className={`${ui.btn} ${ui.primary}`} onClick={handleAddSize}>Добавить</button>
          <button type="button" className={ui.btn} onClick={() => { setShowAddForm(false); setNewLabel(''); setNewQty(0); }}>Отмена</button>
        </div>
      ) : (
        <button type="button" className={panel.add} onClick={() => setShowAddForm(true)}><Icon name="plus" />Добавить размер</button>
      )}
    </div>
  );
}
