import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { DICTIONARY_HINTS, DICTIONARY_LABELS } from '../../erp/types';
import { useErpStore } from '../../erp/store/useErpStore';
import { toast, useToastStore } from '../../store/useToastStore';
import { typograph } from '../../utils/typograph';
import { Icon } from '../../ui/Icon';
import { Empty, PageSkeleton, Select } from '../../ui/kit';
import kit from '../../ui/kit.module.css';
import ui from '../../ui/theme.module.css';
import admin from '../Admin.module.css';
import { MoreMenu } from '../parts';
import { LoadError, MoveButtons, OffList } from './shared';
import { StatusLegend } from './StatusLegend';
import { useSlide } from './useSlide';
import styles from './Dictionaries.module.css';

// Порядок и состав видов — по подписям: новый вид появится здесь сам
const KINDS = Object.keys(DICTIONARY_LABELS);

/** Вкладка «Справочники»: списки подсказок производства и памятка по статусам */
export function Dictionaries() {
  const { dictionaries, error, load } = useErpStore(useShallow((s) => ({
    dictionaries: s.dictionaries, error: s.dictionariesError, load: s.loadDictionaries,
  })));
  const [kind, setKind] = useState(KINDS[0]);
  // Пакет оболочки при сбое молча помечает справочники загруженными и пустыми, поэтому вкладка читает их сама
  const [read, setRead] = useState(false);
  useEffect(() => { void load().then(() => setRead(true)); }, [load]);

  if (error) return <LoadError title="Не удалось загрузить справочники" onRetry={load} />;
  if (!read) return <PageSkeleton />;

  const item = (id, label, count) => (
    <button key={id} type="button" aria-pressed={id === kind} onClick={() => setKind(id)}>
      {label}{count !== undefined && <small>{count}</small>}
    </button>
  );
  return (
    <div className={admin.columns}>
      <nav className={`${kit.card} ${admin.aside}`} aria-label="Справочники">
        {KINDS.map((k) => item(k, DICTIONARY_LABELS[k], dictionaries.filter((d) => d.kind === k && d.active).length))}
        <p>Памятка</p>
        {item('statuses', 'Статусы')}
      </nav>
      <label className={`${kit.field} ${admin.pick}`}>
        Справочник
        <Select value={kind} onChange={(e) => setKind(e.target.value)}>
          {KINDS.map((k) => <option key={k} value={k}>{DICTIONARY_LABELS[k]}</option>)}
          <option value="statuses">Статусы, памятка</option>
        </Select>
      </label>
      {kind === 'statuses' ? <StatusLegend /> : <Values key={kind} kind={kind} />}
    </div>
  );
}

function Values({ kind }) {
  const { dictionaries, create, update, move } = useErpStore(useShallow((s) => ({
    dictionaries: s.dictionaries, create: s.createDictionaryItem, update: s.updateDictionaryItem, move: s.moveDictionaryItem,
  })));
  const all = dictionaries.filter((d) => d.kind === kind);
  const on = all.filter((d) => d.active);
  const off = all.filter((d) => !d.active);
  const [draft, setDraft] = useState('');
  const [addError, setAddError] = useState(null);
  const [edit, setEdit] = useState(null);
  const [busy, setBusy] = useState(false);
  const { listRef, remember } = useSlide(on.map((d) => d.id).join());
  const cardRef = useRef(null);
  const inputRef = useRef(null);
  const queue = useRef(Promise.resolve());
  // Куда вернуть фокус, когда строка перерисуется
  const [goTo, setGoTo] = useState(null);
  useLayoutEffect(() => {
    if (goTo) cardRef.current.querySelector(goTo.to)?.focus();
  }, [goTo]);

  const menuOf = (id) => `[data-row="${id}"] [aria-haspopup]`;
  // Записи идут по очереди: откат сбоя возвращает весь список и стёр бы соседнюю запись
  // Соседей искать внутри очереди: пока действие ждало, список мог измениться
  const shown = () => useErpStore.getState().dictionaries.filter((d) => d.kind === kind && d.active);
  const inTurn = (request) => (queue.current = queue.current.then(request, request));
  const offer = (text, run) => useToastStore.getState().offer(text, { label: 'Вернуть', run: () => void inTurn(run) });
  const twin = (name, except) => all.find((d) => d.id !== except && d.name.trim().toLowerCase() === name.toLowerCase());
  // Форма остаётся на экране до ответа: двойное нажатие не должно слать запрос дважды
  const write = async (request) => {
    if (busy) return undefined;
    setBusy(true);
    const result = await inTurn(request);
    setBusy(false);
    return result;
  };

  const add = async (e) => {
    e.preventDefault();
    const name = draft.trim();
    const same = twin(name);
    inputRef.current.focus();
    if (!name) return setAddError({ text: 'Введите значение' });
    if (same) return setAddError(same.active ? { text: 'Такое значение уже есть' } : { text: 'Такое значение отключено.', off: same });
    if (await write(() => create(kind, name))) {
      setDraft('');
      toast.success(`«${name}»: добавлено`);
    }
  };

  const restore = async ({ id, name }) => {
    if (!(await inTurn(() => update(id, { active: true })))) return;
    setGoTo({ to: menuOf(id) });
    setDraft('');
    setAddError(null);
    toast.success(`«${name}»: возвращено`);
  };

  const turnOff = async ({ id, name }) => {
    const ok = await inTurn(async () => {
      const list = shown();
      const at = list.findIndex((d) => d.id === id);
      const near = list.filter((d) => d.id !== id)[Math.min(at, list.length - 2)];
      const done = await update(id, { active: false });
      setGoTo({ to: done ? (near ? menuOf(near.id) : 'button[aria-expanded]:not([aria-haspopup])') : menuOf(id) });
      return done;
    });
    if (ok) offer(`«${name}»: отключено`, () => update(id, { active: true }));
  };

  const closeEdit = () => {
    setGoTo({ to: menuOf(edit.id) });
    setEdit(null);
  };

  const rename = async (e, value) => {
    e.preventDefault();
    const name = edit.name.trim();
    const same = twin(name, value.id);
    if (!name || same) {
      e.currentTarget.querySelector('input').focus();
      const text = !name ? 'Укажите название' : same.active ? 'Такое значение уже есть' : 'Такое значение есть среди отключённых';
      return setEdit({ ...edit, error: text });
    }
    if (name === value.name) return closeEdit();
    if (!(await write(() => update(value.id, { name })))) return;
    closeEdit();
    offer('Название изменено', () => update(value.id, { name: value.name }));
  };

  const shift = async (id, by) => {
    await inTurn(async () => {
      const list = shown();
      const at = list.findIndex((d) => d.id === id);
      const near = list[at + by];
      if (at < 0 || !near) return;
      remember();
      const done = await move(id, by < 0 ? 'up' : 'down', near.id);
      // После отката строка переезжает назад, и фокус с неё слетает
      if (!done) setGoTo({ to: `[data-row="${id}"] [data-move="${by}"]` });
    });
  };

  const row = (value, i) => (edit?.id === value.id ? (
    <form key={value.id} data-row={value.id} className={`${styles.row} ${styles.editing}`} onSubmit={(e) => rename(e, value)}>
      <div className={styles.grow}>
        <input
          className={kit.input} autoFocus maxLength={80} value={edit.name} aria-label={`Новое название: ${value.name}`}
          aria-invalid={Boolean(edit.error)} aria-describedby={edit.error ? 'dict-rename-error' : undefined}
          onFocus={(e) => e.target.select()} onChange={(e) => setEdit({ id: value.id, name: e.target.value })}
          onKeyDown={(e) => { if (e.key === 'Escape') closeEdit(); }}
        />
        {edit.error && <span id="dict-rename-error" className={kit.fieldError}>{edit.error}</span>}
      </div>
      <div className={styles.actions}>
        <button type="submit" className={kit.iconBtn} aria-disabled={busy || undefined} aria-label="Сохранить название" title="Сохранить"><Icon name="check" /></button>
        <button type="button" className={kit.iconBtn} aria-label="Отменить" title="Отменить" onClick={closeEdit}><Icon name="x" /></button>
      </div>
    </form>
  ) : (
    <div key={value.id} data-row={value.id} className={styles.row}>
      <span className={styles.grow}>{typograph(value.name)}</span>
      <div className={styles.actions}>
        <MoveButtons name={value.name} first={i === 0} last={i === on.length - 1} onMove={(by) => shift(value.id, by)} />
        <MoreMenu
          name={value.name}
          items={[
            { icon: 'pencil', label: 'Переименовать', run: () => setEdit({ id: value.id, name: value.name }) },
            { icon: 'power', label: 'Отключить', run: () => turnOff(value) },
          ]}
        />
      </div>
    </div>
  ));

  return (
    <div ref={cardRef} className={`${kit.card} ${kit.block}`}>
      <h2>{DICTIONARY_LABELS[kind]}</h2>
      <p className={kit.muted}>{typograph(DICTIONARY_HINTS[kind])}</p>
      <form className={styles.add} onSubmit={add}>
        <div className={styles.grow}>
          <input
            ref={inputRef} className={kit.input} maxLength={80} placeholder="Новое значение" value={draft}
            aria-label={`Новое значение: ${DICTIONARY_LABELS[kind]}`}
            aria-invalid={Boolean(addError)} aria-describedby={addError ? 'dict-add-error' : undefined}
            onChange={(e) => { setDraft(e.target.value); setAddError(null); }}
          />
          {addError && (
            <div className={styles.addError}>
              <span id="dict-add-error" className={kit.fieldError}>{addError.text}</span>
              {addError.off && <button type="button" className={`${ui.btn} ${ui.sm}`} onClick={() => restore(addError.off)}>Вернуть</button>}
            </div>
          )}
        </div>
        <button type="submit" className={ui.btn} aria-disabled={busy || undefined}><Icon name="plus" />Добавить</button>
      </form>
      {on.length > 0 ? <div ref={listRef}>{on.map(row)}</div> : (
        <Empty
          title={off.length ? 'Все значения отключены' : 'Пока пусто'}
          text={off.length ? 'Верните нужное из списка ниже.' : 'Добавьте первое значение, и оно появится в подсказках.'}
        />
      )}
      <div className={styles.off}><OffList items={off} onBack={restore} /></div>
    </div>
  );
}
