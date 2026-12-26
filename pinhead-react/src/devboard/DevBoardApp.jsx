import { useLayoutEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import DevAnnotations from '../components/shared/DevAnnotations';
import { toast } from '../store/useToastStore';
import { pluralize } from '../utils/i18n';
import { confirm } from '../store/useConfirmStore';
import { markReleased, updateTask } from './boardApi';
import { COLUMNS, KIND_LABELS, NONE, findTask, isOverdue, isWaitingRelease, keepShortWords, matchesFilter, taskNumber } from './boardModel';
import { Icon } from '../ui/Icon';
import { BoardSkeleton, HeadAction, PageHead, RowsSkeleton, ToolsSkeleton } from '../ui/kit';
import { ListMenu, OptionGroup } from '../ui/ListMenu';
import { SearchField } from '../ui/SearchField';
import { NewTaskPanel } from './NewTaskPanel';
import { TaskCard } from './TaskCard';
import { TaskPanel } from './TaskPanel';
import { useBoard } from './useBoard';
import styles from './DevBoard.module.css';
import kit from '../ui/kit.module.css';
import ui from '../ui/theme.module.css';

/** Карточка, перед которой встанет перетаскиваемая; `null` — конец колонки */
function beforeAtPointer(column, y) {
  const next = [...column.querySelectorAll('[data-task]')].find((el) => {
    const box = el.getBoundingClientRect();
    return y < box.top + box.height / 2;
  });
  return next?.dataset.task ?? null;
}

/** После выкладки: отметить всех ждущих, кого сейчас видно */
function ReleaseAll({ tasks, onDone }) {
  const button = useRef(null);
  const [busy, setBusy] = useState(false);
  const mark = async () => {
    const ok = await confirm({
      title: `Отметить ${tasks.length}\u00A0${pluralize(tasks.length, 'задачу', 'задачи', 'задач')}?`,
      message: 'Исправления уже на\u00A0сайте, их можно проверять.',
      confirmLabel: 'Отметить',
    });
    if (!ok) return;
    const column = button.current.closest('section');
    setBusy(true);
    try {
      const count = await markReleased(tasks.map((t) => t.id));
      await onDone();
      // Кнопка исчезает вместе с ждущими: фокус остаётся в колонке
      column.focus();
      toast.success(`Отмечено на\u00A0сайте: ${count}`);
    } catch {
      toast.error('Не\u00A0удалось отметить. Попробуйте ещё раз.');
    }
    setBusy(false);
  };
  return <button ref={button} type="button" className={`${ui.btn} ${ui.sm}`} disabled={busy} onClick={mark}>{busy ? 'Отмечаем…' : <>Все на&nbsp;сайте</>}</button>;
}

function Columns({ tasks, names, openedId, onOpen, onChanged, move }) {
  const [drag, setDrag] = useState(null);
  const [drop, setDrop] = useState(null);
  const [announcement, setAnnouncement] = useState('');
  // Карточка в новой колонке — новый элемент: фокус возвращаем на то же действие
  // Layout-эффект: отложенный эффект прошлой перерисовки забрал бы цель до переноса
  const focusNext = useRef(null);
  useLayoutEffect(() => {
    if (!focusNext.current) return;
    document.querySelector(focusNext.current)?.focus();
    focusNext.current = null;
  }, [tasks]);

  const place = (task, status, beforeId, focus) => {
    focusNext.current = focus;
    const label = COLUMNS.find((c) => c.id === status).label;
    setAnnouncement(`«${task.title}»: ${label}`);
    void move(task.id, status, beforeId);
  };

  const onDrop = (status, rows) => {
    const task = tasks.find((t) => t.id === drag);
    const before = drop?.before ?? null;
    setDrag(null);
    setDrop(null);
    if (!task) return;
    const at = rows.findIndex((t) => t.id === task.id);
    const samePlace = at >= 0 && (before === task.id || before === (rows[at + 1]?.id ?? null));
    if (!samePlace) place(task, status, before, null);
  };

  return (
    <>
      <div className={styles.wrap}>
      <div className={`${styles.board} ${drag ? styles.dragging : ''}`}>
        {COLUMNS.map((column) => {
          const rows = tasks.filter((t) => t.status === column.id);
          const over = drop?.status === column.id;
          const waiting = rows.filter(isWaitingRelease);
          return (
            <section
              key={column.id}
              className={`${styles.column} ${over ? styles.over : ''}`}
              aria-label={column.label}
              tabIndex={-1}
              onDragOver={(e) => {
                if (!drag) return;
                e.preventDefault();
                const before = beforeAtPointer(e.currentTarget, e.clientY);
                setDrop((prev) => (prev?.status === column.id && prev.before === before ? prev : { status: column.id, before }));
              }}
              onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setDrop(null); }}
              onDrop={(e) => { e.preventDefault(); onDrop(column.id, rows); }}
            >
              <header className={styles.columnHead}>
                <span className={`${styles.dot} ${styles[column.id] ?? ''}`} />
                <h2>{column.label}</h2>
                <span className={styles.count}>{rows.length}</span>
                {waiting.length > 0 && <ReleaseAll tasks={waiting} onDone={onChanged} />}
              </header>
              <ul className={styles.cards}>
                {rows.map((task, i) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    assignee={names.get(task.assignee_id)}
                    canUp={i > 0}
                    canDown={i < rows.length - 1}
                    dragging={drag === task.id}
                    opened={openedId === task.id}
                    dropBefore={over && drop.before === task.id && drag !== task.id}
                    onOpen={(opener) => onOpen(task, opener)}
                    onStatus={(status) => place(task, status, null, `[data-open="${task.id}"]`)}
                    onUp={() => place(task, column.id, rows[i - 1].id, `[data-up="${task.id}"]`)}
                    onDown={() => place(task, column.id, rows[i + 2]?.id ?? null, `[data-down="${task.id}"]`)}
                    onDragStart={() => setDrag(task.id)}
                    onDragEnd={() => { setDrag(null); setDrop(null); }}
                  />
                ))}
              </ul>
              {rows.length === 0 && <p className={styles.columnEmpty}>Задач нет</p>}
            </section>
          );
        })}
      </div>
      </div>
      <p className={styles.srOnly} aria-live="polite">{announcement}</p>
    </>
  );
}

function Archive({ tasks, onOpen, onRestored }) {
  const [busyId, setBusyId] = useState(null);
  const restore = async (task) => {
    setBusyId(task.id);
    try {
      await updateTask(task.id, { archived_at: null });
      await onRestored();
    } catch {
      toast.error('Не\u00A0удалось вернуть задачу. Попробуйте ещё раз.');
    }
    setBusyId(null);
  };
  return (
    <ul className={`${ui.surface} ${styles.archive}`}>
      {tasks.map((task) => (
        <li key={task.id}>
          <span className={styles.archiveNumber}>{taskNumber(task)}</span>
          <button type="button" className={styles.archiveTitle} onClick={(e) => onOpen(task, e.currentTarget)}>{keepShortWords(task.title)}</button>
          <button type="button" className={`${ui.btn} ${ui.sm}`} disabled={busyId !== null} onClick={() => restore(task)}>
            <Icon name="undo" />{busyId === task.id ? 'Возвращаем…' : 'Вернуть'}
          </button>
        </li>
      ))}
    </ul>
  );
}

function State({ title, text, role, children }) {
  return (
    <div className={`${ui.surface} ${styles.state}`} role={role}>
      <b>{title}</b>
      <p>{text}</p>
      {children}
    </div>
  );
}

/** Фильтр-меню: на кнопке выбранное, повторный выбор снимает фильтр */
function Filter({ name, value, options, onChange }) {
  return (
    <ListMenu name={name} label={options.find((o) => o.value === value)?.label ?? name} active={!!value}>
      <OptionGroup title={name} options={options} value={value} onPick={(v) => onChange(v === value ? '' : v)} />
    </ListMenu>
  );
}

/** Доска задач разработки: `/dev-board`, доступ — администратору и директору, проверяет база */
export default function DevBoardApp({ user }) {
  const { board, failed, load, move } = useBoard();
  const [params, setParams] = useSearchParams();
  const [creating, setCreating] = useState(false);
  const [opener, setOpener] = useState(null);

  const filter = {
    assignee: params.get('assignee') ?? '', project: params.get('project') ?? '', kind: params.get('kind') ?? '',
    query: params.get('q') ?? '', mine: params.get('mine') === '1' ? user?.id ?? '' : '',
  };
  const archive = params.get('archive') === '1';
  const setParam = (key, value) => setParams((prev) => {
    const next = new URLSearchParams(prev);
    if (value) next.set(key, value); else next.delete(key);
    return next;
  }, { replace: true });

  // Фильтры остаются при переходе в архив и обратно
  const tabPath = (toArchive) => {
    const next = new URLSearchParams(params);
    next.delete('task');
    if (toArchive) next.set('archive', '1'); else next.delete('archive');
    return { search: next.toString() };
  };

  const all = board?.tasks ?? [];
  const members = board?.members ?? [];
  // Открытая задача живёт в адресе: ссылку из него можно отправить
  const taskId = params.get('task');
  const opened = findTask(all, taskId);
  const openTask = (task, from) => { setOpener(from); setParam('task', taskNumber(task)); };
  const closePanel = () => {
    setCreating(false);
    if (taskId) setParam('task', '');
    void load();
  };
  const projects = [...new Set(all.map((t) => t.project).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ru'));
  const current = all.filter((t) => !!t.archived_at === archive);
  const shown = current.filter((t) => matchesFilter(t, filter));
  const overdue = archive ? 0 : shown.filter(isOverdue).length;
  const filtered = Object.values(filter).some(Boolean);
  const inWork = shown.filter((t) => t.status === 'in_progress').length;
  const total = `${shown.length} ${pluralize(shown.length, 'задача', 'задачи', 'задач')}`;
  const loading = !board && !failed;
  const summary = loading ? 'Загружаем задачи' : !board ? 'Задачи не\u00A0загрузились'
    : members.length > 0 && (archive || shown.length === 0 ? total : `${total}, ${inWork} в\u00A0работе`);
  const startTask = (e) => { setOpener(e.currentTarget); setCreating(true); };
  const addButton = <HeadAction primary icon="plus" label="Добавить задачу" onClick={startTask} />;
  const resetFilters = () => setParams(archive ? { archive: '1' } : {}, { replace: true });

  const content = () => {
    if (!board && failed) {
      return (
        <State role="alert" title={'Не\u00A0удалось загрузить доску'} text={'Проверьте интернет и\u00A0попробуйте ещё раз.'}>
          <button type="button" className={ui.btn} onClick={load}><Icon name="refresh" />Повторить</button>
        </State>
      );
    }
    if (!board) return archive ? <RowsSkeleton /> : <BoardSkeleton />;
    if (members.length === 0) {
      return <State title={'Нет доступа к\u00A0доске'} text={'Доску видят только администраторы и\u00A0директор.'} />;
    }
    if (current.length === 0) {
      return archive
        ? <State title="Архив пуст" text={'Сюда попадают задачи, убранные с\u00A0доски.'} />
        : <State title="Задач пока нет" text="Добавьте первую: достаточно названия."><button type="button" className={`${ui.btn} ${ui.primary}`} onClick={startTask}><Icon name="plus" />Добавить задачу</button></State>;
    }
    if (shown.length === 0) {
      return (
        <State title="Ничего не нашлось" text={'По\u00A0этому запросу и\u00A0фильтрам задач нет.'}>
          <button type="button" className={ui.btn} onClick={resetFilters}>Сбросить фильтры</button>
        </State>
      );
    }
    if (archive) return <Archive tasks={shown} onOpen={openTask} onRestored={load} />;
    return (
      <Columns
        tasks={shown}
        names={board.names}
        onChanged={load}
        openedId={opened?.id}
        onOpen={openTask}
        move={move}
      />
    );
  };

  return (
    <>
      <PageHead
        live title={archive ? 'Архив задач' : 'Задачи разработки'} text={summary}
        actions={members.length > 0 && !archive && addButton}
      >
        {loading && <ToolsSkeleton />}
        {members.length > 0 && (
          <>
            <SearchField label="Найти задачу" placeholder="Номер или текст" value={filter.query} onChange={(q) => setParam('q', q)} />
            <button type="button" className={kit.group} aria-pressed={!!filter.mine} title="Я&nbsp;ответственный или&nbsp;проверяющий" onClick={() => setParam('mine', filter.mine ? '' : '1')}>Мои</button>
            <Filter
              name="Тип" value={filter.kind} onChange={(v) => setParam('kind', v)}
              options={Object.entries(KIND_LABELS).map(([value, label]) => ({ value, label }))}
            />
            <Filter
              name="Ответственный" value={filter.assignee} onChange={(v) => setParam('assignee', v)}
              options={[...members.map((m) => ({ value: m.user_id, label: m.name })), { value: NONE, label: 'Не\u00A0назначен' }]}
            />
            <Filter
              name="Проект" value={filter.project} onChange={(v) => setParam('project', v)}
              options={[...projects.map((p) => ({ value: p, label: p })), { value: NONE, label: 'Без проекта' }]}
            />
            {filtered && <button type="button" className={`${ui.btn} ${ui.sm}`} onClick={resetFilters}>Сбросить</button>}
            {overdue > 0 && <span className={`${ui.badge} ${ui.err}`}>Просрочено: {overdue}</span>}
            <nav className={`${kit.seg} ${styles.tabs}`} aria-label="Задачи и архив">
              <Link to={tabPath(false)} aria-current={archive ? undefined : 'page'}>Задачи</Link>
              <Link to={tabPath(true)} aria-current={archive ? 'page' : undefined}>Архив</Link>
            </nav>
          </>
        )}
      </PageHead>
      {board && failed && (
        <div className={`${ui.surface} ${styles.stale}`} role="status">
          <span>Не&nbsp;удалось обновить доску, показаны прежние данные.</span>
          <button type="button" className={`${ui.btn} ${ui.sm}`} onClick={load}><Icon name="refresh" />Повторить</button>
        </div>
      )}
      {taskId && members.length > 0 && !opened && (
        <div className={`${ui.surface} ${styles.stale}`} role="status">
          <span>Задача по&nbsp;этой ссылке не&nbsp;найдена.</span>
          <button type="button" className={`${ui.btn} ${ui.sm}`} onClick={() => setParam('task', '')}>Понятно</button>
        </div>
      )}
      {content()}
      {creating && !opened && <NewTaskPanel opener={opener} me={user?.id} members={members} projects={projects} onClose={closePanel} />}
      {opened && (
        <TaskPanel
          key={opened.id} task={opened} me={user?.id} opener={opener} members={members} names={board.names} projects={projects}
          onMove={(status) => move(opened.id, status, null)} onSaved={load} onClose={closePanel}
        />
      )}
      <DevAnnotations />
    </>
  );
}
