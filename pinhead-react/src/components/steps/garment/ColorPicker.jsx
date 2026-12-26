import { useState } from 'react';
import { useStore } from '../../../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { isAccessory } from '../../../utils/pricing';
import { useEffectiveRules } from '../../../hooks/useEffectiveRules';
import { pluralize } from '../../../utils/i18n';
import { sanitizeHex } from '../../../utils/sanitizeHex';
import {
  codeOwner, defaultSupplier, findPaletteColor, offeredColors, supplierForFabric,
} from '../../../orderstudio/catalog/suppliers';
import { allowedFor } from '../../../orderstudio/catalog/allowedColors';
import { colorDensitiesText, colorInDensity } from '../../../orderstudio/catalog/fabricDensity';
import { Icon } from '../../../ui/Icon';
import kit from '../../../ui/kit.module.css';
import panel from './panel.module.css';
import styles from './ColorPicker.module.css';

/** Подсказка у поля «Свой цвет», когда палитры у поставщика ткани нет */
export const OWN_COLOR_HINT = 'У поставщика нет палитры — впишите цвет, как в накладной';

/** Палитра: поставщик ткани из каталога, иначе выбранная (`colorSupplier`), иначе по умолчанию */
function paletteSupplier(fabric, fabricsCatalog, suppliers, colorSupplier) {
  const entry = (fabricsCatalog || []).find((f) => f.code === fabric);
  return (entry && supplierForFabric(entry, suppliers))
    || suppliers.find((s) => s.id === colorSupplier)
    || defaultSupplier(suppliers);
}

/** Цвета палитры по группам; цвета без группы — в конце */
function grouped(supplier, colors) {
  const groups = supplier?.palette.groups ?? [];
  const known = new Set(groups.map((g) => g.id));
  const out = groups
    .map((g) => ({ id: g.id, label: g.label, colors: colors.filter((c) => c.group === g.id) }))
    .filter((g) => g.colors.length > 0);
  const rest = colors.filter((c) => !known.has(c.group));
  if (rest.length) out.push({ id: '', label: 'Без группы', colors: rest });
  return out;
}

/** Цвет образца — вычисляемым `--swatch-color`; hex только через sanitizeHex */
const swatchColor = (hex) => ({ '--swatch-color': sanitizeHex(hex) });

/** Свой цвет текстом: в буфер — по Enter или уходу с поля, без записи на каждую букву */
function OwnColorField({ initial, readOnly, onCommit, hint }) {
  const [text, setText] = useState(initial);
  // Цвет сменился снаружи (выбор образца, другая позиция) — поле за ним;
  // без перемонтирования, чтобы фокус оставался в поле после Enter
  const [seen, setSeen] = useState(initial);
  if (seen !== initial) {
    setSeen(initial);
    setText(initial);
  }
  const commit = () => {
    const v = text.trim();
    if (v && v !== initial) onCommit(v);
  };
  return (
    <div className={`${kit.field} ${styles.own}`}>
      <label htmlFor="color-own-input">Свой цвет</label>
      <input
        id="color-own-input"
        type="text"
        className={kit.input}
        value={text}
        disabled={readOnly}
        placeholder="Как в накладной"
        aria-describedby={hint ? 'color-own-hint' : undefined}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); commit(); } }}
      />
      {hint && <p id="color-own-hint" className={kit.hint}>{hint}</p>}
    </div>
  );
}

/** Выбранный цвет, которого нет среди предлагаемых: снятый, из другой палитры */
function CurrentColor({ entry, note }) {
  return (
    <p className={`${kit.note} ${styles.current}`} data-testid="color-current">
      <span className={styles.mini} style={swatchColor(entry.hex)} aria-hidden="true" />
      Выбран: {entry.name} ({entry.code}) — {note}
    </p>
  );
}

/**
 * Образец палитры: кнопка с `aria-pressed`; выбранный обведён рамкой карточки,
 * поверх самого цвета ничего не рисуем — оттенок виден целиком.
 * `missing` — цвета нет в плотности ткани: образец бледный, не выбирается, причина в подписи.
 */
function Swatch({ color, selected, readOnly, missing, onPick }) {
  const label = `${color.name} (${color.code})${missing ? ` — ${missing}` : ''}`;
  return (
    <button
      type="button"
      className={`${styles.swatch}${selected ? ` ${styles.selected}` : ''}${missing ? ` ${styles.missing}` : ''}`}
      title={label}
      aria-pressed={selected}
      aria-label={label}
      aria-disabled={readOnly || Boolean(missing) || undefined}
      onClick={() => { if (!missing) onPick(color.code); }}
    >
      <span className={styles.circle} style={swatchColor(color.hex)} data-swatch-circle="" aria-hidden="true" />
      <span className={styles.text}>
        <span className={styles.label}>{color.name}</span>
        <span className={styles.code}>{color.code}</span>
      </span>
    </button>
  );
}

/** Пометка у выбранного цвета, которого среди предлагаемых нет */
function offNote(entry, suppliers, supplier) {
  const owner = codeOwner(suppliers, entry.code);
  if (!entry.active) return 'снят с продажи';
  if (owner && owner.id !== supplier?.id) return `из палитры «${owner.name}»`;
  return 'не входит в цвета этой модели';
}

/**
 * Цвет базы — палитра поставщика ткани из справочника «Поставщики и палитры»
 * (веха 4): привязка по имени поставщика ткани, иначе палитра по умолчанию.
 * Предлагаются только активные цвета; выбранный снятый или чужой показан
 * с пометкой и не стирается. Своего цвета нет в палитре — «Свой цвет» текстом.
 * Ограничение цветов модели (`allowedColors`) пересекается с палитрой ткани:
 * пустое пересечение — палитра целиком (К10 вехи 8).
 *
 * `readOnly` — образцы видны, но цвет не меняется (`aria-disabled`).
 */
export default function ColorPicker({ readOnly = false }) {
  const { type, color, selectColor, colorSupplier, fabric, fabricsCatalog, suppliers } = useStore(
    useShallow((s) => ({
      type: s.type, color: s.color, selectColor: s.selectColor, colorSupplier: s.colorSupplier,
      fabric: s.fabric, fabricsCatalog: s.fabricsCatalog, suppliers: s.suppliers,
    })),
  );
  const [colorSearch, setColorSearch] = useState('');
  const [pickedGroup, setPickedGroup] = useState(null);
  const [ownOpen, setOwnOpen] = useState(false);
  const rules = useEffectiveRules();
  if (isAccessory(type)) return null;

  const supplier = paletteSupplier(fabric, fabricsCatalog, suppliers, colorSupplier);
  const density = (fabricsCatalog || []).find((f) => f.code === fabric)?.density;
  const missingOf = (c) => (colorInDensity(c, density) ? '' : `нет в ${density} г/м², ${colorDensitiesText(c)}`);
  const allColors = offeredColors(supplier);
  const allowed = allowedFor(rules, allColors);
  const colors = allowed ?? allColors;

  const q = colorSearch.trim().toLowerCase();
  const shown = q
    ? colors.filter((c) => c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q))
    : colors;

  const entry = color ? findPaletteColor(color, suppliers, supplier) : null;
  const offered = !!entry && colors.some((c) => c.code === entry.code);
  const missing = colors.filter((c) => missingOf(c));
  const ownText = color && !entry ? color : '';
  // Открыта группа выбранного цвета, иначе первая; группа другой палитры не держится
  const allGroups = grouped(supplier, colors);
  const has = (id) => id === '' || allGroups.some((g) => g.id === id);
  const own = pickedGroup !== null && has(pickedGroup) ? pickedGroup : (offered ? entry.group ?? '' : allGroups[0]?.id ?? '');
  const group = allGroups.length > 1 && has(own) ? own : '';
  const ownField = ownOpen || !!ownText || allColors.length === 0 || (!!q && shown.length === 0);
  const pick = (code) => {
    if (readOnly) return;
    // Найденный поиском цвет может быть из другой группы — откроется его
    setPickedGroup(q ? null : group);
    selectColor(code);
  };
  const visible = grouped(supplier, shown).filter((g) => q || !group || g.id === group);

  return (
    <section className={panel.section} aria-labelledby="garment-color-title">
      <p className={styles.title} id="garment-color-title">
        <span>Цвет{color && <>: <b>{entry?.name ?? color}</b></>}</span>
        {supplier && allColors.length > 0 && (
          <span className={styles.from}>палитра «{supplier.name}», {allColors.length}&nbsp;{pluralize(allColors.length, 'цвет', 'цвета', 'цветов')}</span>
        )}
      </p>
      {allGroups.length > 1 && (
        <div className={kit.groups} role="group" aria-label="Группы цветов">
          {[{ id: '', label: 'Все', colors }, ...allGroups.filter((g) => g.id)].map((g) => (
            <button key={g.id || 'all'} type="button" className={kit.group} aria-pressed={!q && g.id === group} onClick={() => { setPickedGroup(g.id); setColorSearch(''); }}>
              {g.label}
              <small>{g.colors.length}</small>
            </button>
          ))}
        </div>
      )}
      {allColors.length > 0 && (
        <div className={`${panel.search} ${styles.search}`}>
          <Icon name="search" />
          <input
            type="text"
            className={kit.input}
            placeholder="Название или код"
            aria-label="Поиск цвета"
            value={colorSearch}
            onChange={(e) => setColorSearch(e.target.value)}
          />
        </div>
      )}
      {allowed && (
        <p className={kit.muted}>
          Для&nbsp;этой модели доступно {colors.length} из&nbsp;{allColors.length} цветов «{supplier.name}»
        </p>
      )}
      {entry && !offered && <CurrentColor entry={entry} note={offNote(entry, suppliers, supplier)} />}
      {entry && offered && missingOf(entry) && <CurrentColor entry={entry} note={missingOf(entry)} />}
      {colors.length > 0 && (
        <div className={styles.swatches} role="group" aria-label={`Палитра ${supplier?.name ?? ''}`}>
          {visible.map((g) => [
            !q && !group && <div key={`gl-${g.id || 'none'}`} className={styles.groupLabel}>{g.label}</div>,
            ...g.colors.map((c) => (
              <Swatch key={c.code} color={c} selected={color === c.code} readOnly={readOnly} missing={missingOf(c)} onPick={pick} />
            )),
          ])}
          {q && shown.length === 0 && (
            <p className={`${kit.muted} ${styles.empty}`}>Такого цвета в&nbsp;палитре нет&nbsp;— впишите свой ниже</p>
          )}
        </div>
      )}
      {missing.length > 0 && (
        <p className={kit.hint}>
          Нет в&nbsp;{density}&nbsp;г/м²: {missing.map((c) => `${c.name} (${colorDensitiesText(c)})`).join(', ')}
        </p>
      )}
      {ownField && (
        <OwnColorField
          initial={ownText}
          readOnly={readOnly}
          onCommit={selectColor}
          hint={allColors.length === 0 ? OWN_COLOR_HINT : ''}
        />
      )}
      {!ownField && !readOnly && (
        <button type="button" className={panel.add} onClick={() => setOwnOpen(true)}><Icon name="plus" />Свой цвет</button>
      )}
    </section>
  );
}
