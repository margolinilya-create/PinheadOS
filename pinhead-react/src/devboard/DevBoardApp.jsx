import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTheme } from '../hooks/useTheme';
import { toast } from '../store/useToastStore';
import { updateTask } from './boardApi';
import { COLUMNS, NONE, isOverdue, matchesFilter } from './boardModel';
import { TaskCard } from './TaskCard';
import { TaskDialog } from './TaskDialog';
import { useBoard } from './useBoard';
import styles from './DevBoard.module.css';

/** Карточка, перед которой встанет перетаскиваемая; `null` — конец колонки */
function beforeAtPointer(column, y) {
  const next = [...column.querySelectorAll('[data-task]')].find((el) => {
    const box = el.getBoundingClientRect();
    return y < box.top + box.height / 2;
  });
  return next?.dataset.task ?? null;
}

function Message({ title, children, action }) {
  return (
    <div className={styles.message}>
      <h2>{title}</h2>
      <p>{children}</p>
      {action}
    </div>
  );
}

function Columns({ tasks, names, onOpen, move }) {
  const [drag, setDrag] = useState(null);
  const [drop, setDrop] = useState(null);
  const [announcement, setAnnouncement] = useState('');
  // Карточка в новой колонке — новый элемент: фокус возвращаем на то же действие
  const focusNext = useRef(null);
  useEffect(() => {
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
    <div className={styles.columns}>
      {COLUMNS.map((column) => {
        const rows = tasks.filter((t) => t.status === column.id);
        const over = drop?.status === column.id;
        return (
          <section
            key={column.id}
            className={over ? `${styles.column} ${styles.columnOver}` : styles.column}
            aria-label={column.label}
            onDragOver={(e) => {
              if (!drag) return;
              e.preventDefault();
              const before = beforeAtPointer(e.currentTarget, e.clientY);
              setDrop((prev) => (prev?.status === column.id && prev.before === before ? prev : { status: column.id, before }));
            }}
            onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setDrop(null); }}
            onDrop={(e) => { e.preventDefault(); onDrop(column.id, rows); }}
          >
            <h2 className={styles.columnTitle}>{column.label} <span>{rows.length}</span></h2>
            <ul className={styles.cards}>
              {rows.map((task, i) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  assignee={names.get(task.assignee_id)}
                  canUp={i > 0}
                  canDown={i < rows.length - 1}
                  dragging={drag === task.id}
                  dropBefore={over && drop.before === task.id && drag !== task.id}
                  onOpen={() => onOpen(task)}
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
      <p className={styles.srOnly} aria-live="polite">{announcement}</p>
    </div>
  );
}

function Archive({ tasks, onRestored }) {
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
    <ul className={styles.archive}>
      {tasks.map((task) => (
        <li key={task.id}>
          <span>{task.title}</span>
          <button type="button" className={styles.secondary} disabled={busyId !== null} onClick={() => restore(task)}>
            {busyId === task.id ? 'Возвращаем…' : 'Вернуть'}
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Доска задач по разработке: `/dev-board`, доступ — по списку участников в базе */
export default function DevBoardApp() {
  useTheme();
  const { board, failed, load, move } = useBoard();
  const [params, setParams] = useSearchParams();
  const [dialog, setDialog] = useState(null);

  const filter = { assignee: params.get('assignee') ?? '', project: params.get('project') ?? '' };
  const archive = params.get('archive') === '1';
  const setParam = (key, value) => setParams((prev) => {
    const next = new URLSearchParams(prev);
    if (value) next.set(key, value); else next.delete(key);
    return next;
  }, { replace: true });

  const all = board?.tasks ?? [];
  const members = board?.members ?? [];
  const projects = [...new Set(all.map((t) => t.project).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ru'));
  const current = all.filter((t) => !!t.archived_at === archive);
  const shown = current.filter((t) => matchesFilter(t, filter));
  const overdue = archive ? 0 : shown.filter(isOverdue).length;
  const filtered = !!(filter.assignee || filter.project);
  const addButton = (
    <button type="button" className={styles.primary} onClick={() => setDialog({ task: null })}>Добавить задачу</button>
  );
  const resetFilters = () => setParams(archive ? { archive: '1' } : {}, { replace: true });

  const content = () => {
    if (!board && failed) {
      return (
        <Message title="Не удалось загрузить доску" action={<button type="button" className={styles.primary} onClick={load}>Повторить</button>}>
          Проверьте связь и&nbsp;попробуйте ещё раз.
        </Message>
      );
    }
    if (!board) return <p className={styles.loading} role="status">Загружаем задачи…</p>;
    if (members.length === 0) {
      return <Message title="Нет доступа к доске">Доску видят только её участники. Попросите добавить вас в&nbsp;список.</Message>;
    }
    if (current.length === 0) {
      return archive
        ? <Message title="Архив пуст">Сюда попадают задачи, убранные с&nbsp;доски.</Message>
        : <Message title="Задач пока нет" action={addButton}>Добавьте первую: достаточно названия.</Message>;
    }
    if (shown.length === 0) {
      return (
        <Message title="Ничего не найдено" action={<button type="button" className={styles.secondary} onClick={resetFilters}>Сбросить фильтры</button>}>
          По&nbsp;выбранным фильтрам задач нет.
        </Message>
      );
    }
    if (archive) return <Archive tasks={shown} onRestored={load} />;
    return (
      <Columns
        tasks={shown}
        names={new Map(members.map((m) => [m.user_id, m.name]))}
        onOpen={(task) => setDialog({ task })}
        move={move}
      />
    );
  };

  return (
    <main className={styles.page}>
      <header className={styles.head}>
        <div>
          <a href="/" className={styles.back}>Pinhead OS</a>
          <h1>{archive ? 'Архив задач' : 'Задачи разработки'}</h1>
        </div>
        {members.length > 0 && !archive && addButton}
      </header>
      {members.length > 0 && (
        <div className={styles.filters}>
          <label>
            <span>Ответственный</span>
            <select value={filter.assignee} onChange={(e) => setParam('assignee', e.target.value)}>
              <option value="">Все</option>
              {members.map((m) => <option key={m.user_id} value={m.user_id}>{m.name}</option>)}
              <option value={NONE}>Не&nbsp;назначен</option>
            </select>
          </label>
          <label>
            <span>Проект</span>
            <select value={filter.project} onChange={(e) => setParam('project', e.target.value)}>
              <option value="">Все</option>
              {projects.map((p) => <option key={p} value={p}>{p}</option>)}
              <option value={NONE}>Без проекта</option>
            </select>
          </label>
          {filtered && <button type="button" className={styles.secondary} onClick={resetFilters}>Сбросить</button>}
          <button type="button" className={styles.secondary} onClick={() => setParam('archive', archive ? '' : '1')}>
            {archive ? 'К доске' : 'Архив'}
          </button>
          {overdue > 0 && <span className={styles.overdue}>Просрочено: {overdue}</span>}
        </div>
      )}
      {board && failed && (
        <p className={styles.stale} role="status">
          Не&nbsp;удалось обновить доску, показаны прежние данные.{' '}
          <button type="button" className={styles.secondary} onClick={load}>Повторить</button>
        </p>
      )}
      {content()}
      {dialog && (
        <TaskDialog
          task={dialog.task}
          members={members}
          projects={projects}
          onClose={() => setDialog(null)}
          onSaved={() => { setDialog(null); void load(); }}
        />
      )}
    </main>
  );
}
