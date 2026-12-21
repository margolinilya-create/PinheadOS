import { Icon } from '../erp/components/Icon';
import { COLUMNS, PRIORITY_LABELS, formatDueOn, isOverdue, keepShortWords } from './boardModel';
import styles from './DevBoard.module.css';

/**
 * Карточка задачи. Перетаскивание — только один из способов: колонку меняет
 * список внизу карточки, место в колонке — стрелки.
 */
export function TaskCard({
  task, assignee, canUp, canDown, dropBefore, dragging,
  onOpen, onStatus, onUp, onDown, onDragStart, onDragEnd,
}) {
  const overdue = isOverdue(task);
  return (
    <li
      data-task={task.id}
      className={[styles.card, dropBefore && styles.dropBefore, dragging && styles.dragging].filter(Boolean).join(' ')}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', task.id);
        onDragStart();
      }}
      onDragEnd={onDragEnd}
    >
      {/* Не <button>: Firefox не начинает перетаскивание карточки, если тянуть за кнопку */}
      <span
        role="button"
        tabIndex={0}
        className={styles.cardTitle}
        data-open={task.id}
        onClick={onOpen}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' && e.key !== ' ') return;
          e.preventDefault();
          onOpen();
        }}
      >
        {keepShortWords(task.title)}
      </span>
      {(task.project || task.priority !== 'normal' || task.due_on || assignee) && (
        <div className={styles.meta}>
          {task.priority !== 'normal' && (
            <span className={task.priority === 'high' ? styles.high : styles.low}>
              {PRIORITY_LABELS[task.priority]} приоритет
            </span>
          )}
          {task.due_on && (
            <span className={overdue ? styles.overdue : undefined}>
              {overdue ? 'Просрочено: ' : 'Срок: '}{formatDueOn(task.due_on)}
            </span>
          )}
          {assignee && <span>{assignee}</span>}
          {task.project && <span className={styles.project}>{task.project}</span>}
        </div>
      )}
      <div className={styles.cardActions}>
        <select aria-label={`Колонка задачи «${task.title}»`} value={task.status} onChange={(e) => onStatus(e.target.value)}>
          {COLUMNS.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
        </select>
        <button type="button" className={styles.iconBtn} aria-label={`Выше: «${task.title}»`} aria-disabled={!canUp} data-up={task.id} onClick={canUp ? onUp : undefined}>
          <Icon name="arrowUp" size={16} />
        </button>
        <button type="button" className={styles.iconBtn} aria-label={`Ниже: «${task.title}»`} aria-disabled={!canDown} data-down={task.id} onClick={canDown ? onDown : undefined}>
          <Icon name="arrowDown" size={16} />
        </button>
      </div>
    </li>
  );
}
