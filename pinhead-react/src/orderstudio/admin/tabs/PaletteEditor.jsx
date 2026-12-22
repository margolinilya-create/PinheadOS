import { useId, useState } from 'react';
import { sanitizeHex } from '../../../utils/sanitizeHex';
import { addColor, addGroup, isValidHex, updateColorAt, updateGroup } from '../../catalog/suppliers';
import { Select } from '../../../ui/kit';
import kit from '../../../ui/kit.module.css';
import ui from '../../../ui/theme.module.css';
import shared from '../admin.module.css';
import styles from './SuppliersTab.module.css';

/** Цвет нового образца — нейтральный серый, правится сразу */
const NEW_HEX = '#CCCCCC';

/** Ошибки строки цвета для полей: код (пуст, повтор по всем палитрам) и hex */
function rowErrors(list, supplier, index) {
  const c = supplier.palette.colors[index];
  const code = c.code.trim();
  let codeErr = '';
  if (!code) codeErr = 'Впишите код цвета';
  else {
    const owner = list.find((s) => s.palette.colors.some((x, i) => x.code.trim() === code && !(s.id === supplier.id && i === index)));
    if (owner) codeErr = `Код уже есть в палитре «${owner.name}»`;
  }
  const hexErr = isValidHex(c.hex) ? '' : 'Hex — в виде #RRGGBB, например #1A2B3C';
  return { codeErr, hexErr };
}

/** «320, 350» → [320, 350]; пусто — во всех плотностях (поле `densities` снимается) */
function parseDensities(text) {
  const list = [...new Set((text.match(/\d+/g) ?? []).map(Number).filter((n) => n > 0))].sort((a, b) => a - b);
  return list.length ? list : undefined;
}

const densitiesText = (c) => (c.densities?.length ? c.densities.join(', ') : '');

/** Плотности цвета текстом: в справочник — при уходе с поля, как «Свой цвет» в заказе */
function DensitiesInput({ color, onCommit }) {
  const [text, setText] = useState(densitiesText(color));
  return (
    <input
      className={`${kit.input} ${styles.cellInput}`}
      aria-label="Плотности, г/м²"
      placeholder="все"
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => {
        const next = parseDensities(text);
        setText(next ? next.join(', ') : '');
        onCommit(next);
      }}
    />
  );
}

function groupLabel(supplier, id) {
  return supplier.palette.groups.find((g) => g.id === id)?.label ?? 'Без группы';
}

/** Строка цвета в правке: поля с ошибками у полей (`aria-invalid` + `aria-describedby`) */
function EditRow({ list, supplier, index, savedCodes, onChange, onDone }) {
  const uid = useId();
  const c = supplier.palette.colors[index];
  const { codeErr, hexErr } = rowErrors(list, supplier, index);
  const set = (patch) => onChange(updateColorAt(list, supplier.id, index, patch));
  const codeLocked = savedCodes.has(c.code);
  return (
    <tr className={styles.editRow}>
      <td>
        <span className={shared.sample} data-testid="hex-sample" style={{ backgroundColor: sanitizeHex(c.hex) }} aria-hidden="true" />
      </td>
      <td>
        <input
          className={`${kit.input} ${styles.cellInput}`}
          aria-label="Код цвета"
          value={c.code}
          readOnly={codeLocked}
          title={codeLocked ? 'Код сохранённого цвета не меняется — он уже может стоять в заказах' : undefined}
          aria-invalid={codeErr ? 'true' : undefined}
          aria-describedby={codeErr ? `${uid}-code` : undefined}
          onChange={(e) => set({ code: e.target.value })}
          autoFocus={!codeLocked}
        />
        {codeErr && <span id={`${uid}-code`} className={`${kit.fieldError} ${styles.fieldError}`}>{codeErr}</span>}
      </td>
      <td>
        <input className={`${kit.input} ${styles.cellInput}`} aria-label="Название цвета" value={c.name} onChange={(e) => set({ name: e.target.value })} autoFocus={codeLocked} />
      </td>
      <td>
        <input
          className={`${kit.input} ${styles.cellInput}`}
          aria-label="Hex цвета"
          value={c.hex}
          aria-invalid={hexErr ? 'true' : undefined}
          aria-describedby={hexErr ? `${uid}-hex` : undefined}
          onChange={(e) => set({ hex: e.target.value.trim() })}
        />
        {hexErr && <span id={`${uid}-hex`} className={`${kit.fieldError} ${styles.fieldError}`}>{hexErr}</span>}
      </td>
      <td>
        <Select aria-label="Группа цвета" value={c.group} onChange={(e) => set({ group: e.target.value })}>
          <option value="">Без группы</option>
          {supplier.palette.groups.map((g) => <option key={g.id} value={g.id}>{g.label || g.id}</option>)}
        </Select>
      </td>
      <td>
        <DensitiesInput color={c} onCommit={(densities) => set({ densities })} />
      </td>
      <td>{c.active ? 'в продаже' : 'снят с продажи'}</td>
      <td>
        <button type="button" className={`${ui.btn} ${ui.sm}`} onClick={onDone}>Готово</button>
      </td>
    </tr>
  );
}

/** Строка цвета в просмотре: клик по строке — правка; снятие — кнопкой */
function ViewRow({ supplier, index, editable, onEdit, onToggle }) {
  const c = supplier.palette.colors[index];
  const edit = (e) => {
    if (!editable || e.target.closest('button')) return;
    onEdit();
  };
  return (
    <tr className={`${c.active ? '' : styles.off} ${editable ? styles.clickable : ''}`} onClick={edit}>
      <td><span className={shared.sample} style={{ backgroundColor: sanitizeHex(c.hex) }} aria-hidden="true" /></td>
      <td className={styles.code}>{c.code}</td>
      <td>{c.name}</td>
      <td className={styles.code}>{c.hex}</td>
      <td>{groupLabel(supplier, c.group)}</td>
      <td className={styles.code}>{densitiesText(c) || 'все'}</td>
      <td>{c.active ? 'в продаже' : 'снят с продажи'}</td>
      <td className={styles.actions}>
        {editable && (
          <>
            <button type="button" className={`${ui.btn} ${ui.sm}`} aria-label={`Изменить цвет ${c.code}`} onClick={onEdit}>Изменить</button>
            <button type="button" className={`${ui.btn} ${ui.sm}`} onClick={onToggle}>{c.active ? 'Снять с продажи' : 'Вернуть'}</button>
          </>
        )}
      </td>
    </tr>
  );
}

/**
 * Палитра поставщика: группы и цвета. Цвета списком — поиск, «Показать снятые»,
 * правка строки по клику, «Снять с продажи / Вернуть» (не удаляются — цвет
 * может стоять в заказах). Код сохранённого цвета не меняется; уникальность
 * кода — по ВСЕМ палитрам (сервер отклонит повтор).
 *
 * `list` — весь справочник (правка возвращает новый список), `savedCodes` —
 * коды из прочитанной версии.
 */
export default function PaletteEditor({ list, supplier, savedCodes, editable, onChange }) {
  const [search, setSearch] = useState('');
  const [showOff, setShowOff] = useState(false);
  const [editing, setEditing] = useState(-1);
  const colors = supplier.palette.colors;

  const q = search.trim().toLowerCase();
  const rows = colors
    .map((c, i) => ({ c, i }))
    .filter(({ c, i }) => i === editing || (
      (showOff || c.active)
      && (!q || c.code.toLowerCase().includes(q) || c.name.toLowerCase().includes(q))
    ));
  const offCount = colors.filter((c) => !c.active).length;

  const add = () => {
    setSearch('');
    onChange(addColor(list, supplier.id, { code: '', name: '', hex: NEW_HEX, group: '' }));
    setEditing(colors.length);
  };

  return (
    <div className={`${kit.card} ${kit.block}`}>
      <fieldset className={shared.group} disabled={!editable}>
        <legend>Группы палитры</legend>
        {supplier.palette.groups.length === 0 && <p className={kit.muted}>Групп нет&nbsp;— цвета идут одним списком.</p>}
        <div className={styles.groupList}>
          {supplier.palette.groups.map((g, i) => (
            <input
              key={g.id}
              className={`${kit.input} ${styles.groupInput}`}
              aria-label={`Группа ${i + 1}`}
              value={g.label}
              onChange={(e) => onChange(updateGroup(list, supplier.id, g.id, e.target.value))}
            />
          ))}
        </div>
        {editable && (
          <button type="button" className={`${ui.btn} ${ui.sm} ${styles.self}`} onClick={() => onChange(addGroup(list, supplier.id, 'Новая группа'))}>
            Добавить группу
          </button>
        )}
      </fieldset>

      <h3 className={shared.subhead}>Цвета палитры</h3>
      <div className={styles.toolbar}>
        <input
          className={`${kit.input} ${styles.search}`}
          type="search"
          aria-label="Поиск цвета в палитре"
          placeholder="Код или название"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <label className={kit.check}>
          <input type="checkbox" checked={showOff} onChange={(e) => setShowOff(e.target.checked)} />
          Показать снятые
        </label>
        {offCount > 0 && <span className={kit.muted}>снято: {offCount}</span>}
        {editable && <button type="button" className={ui.btn} onClick={add}>Добавить цвет</button>}
      </div>

      {colors.length === 0 ? (
        <p className={kit.muted}>В палитре нет цветов — в заказе менеджер впишет свой цвет текстом, как в накладной.</p>
      ) : (
        // Таблица шире телефона прокручивается сама: область в порядке Tab и с именем,
        // иначе на просмотре (без кнопок в строках) её не прокрутить с клавиатуры (axe)
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- axe scrollable-region-focusable
        <div className={shared.scroll} role="region" aria-label={`Цвета палитры ${supplier.name}`} tabIndex={0}>
          <table className={`${kit.table} ${styles.table}`}>
            <thead>
              <tr>
                <th scope="col">Образец</th>
                <th scope="col">Код</th>
                <th scope="col">Название</th>
                <th scope="col">Hex</th>
                <th scope="col">Группа</th>
                <th scope="col">Плотности, г/м²</th>
                <th scope="col">Статус</th>
                <th scope="col"><span className={kit.srOnly}>Действия</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ c, i }) => (i === editing && editable ? (
                <EditRow
                  key={i}
                  list={list}
                  supplier={supplier}
                  index={i}
                  savedCodes={savedCodes}
                  onChange={onChange}
                  onDone={() => setEditing(-1)}
                />
              ) : (
                <ViewRow
                  key={i}
                  supplier={supplier}
                  index={i}
                  editable={editable}
                  onEdit={() => setEditing(i)}
                  onToggle={() => onChange(updateColorAt(list, supplier.id, i, { active: !c.active }))}
                />
              )))}
            </tbody>
          </table>
          {rows.length === 0 && <p className={kit.muted}>Ничего не найдено.</p>}
        </div>
      )}
    </div>
  );
}
