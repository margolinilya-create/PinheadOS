import { Icon } from '../ui/Icon';
import { COLUMNS, PRIORITY_LABELS, dueTone, formatDueOn, keepShortWords } from './boardModel';
import styles from './DevBoard.module.css';
import ui from '../ui/theme.module.css';

const PRIORITY_CLASS = { high: ui.warn, low: '' };
const DUE_CLASS = { overdue: `${ui.badge} ${ui.err}`, soon: `${ui.badge} ${ui.warn}` };

/**
 * Карточка задачи. Перетаскивание — только один из способов: колонку меняет
 * список внизу карточки, место в колонке — стрелки.
 */
export function TaskCard({
  task, assignee, canUp, canDown, dropBefore, dragging, opened,
  onOpen, onStatus, onUp, onDown, onDragStart, onDragEnd,
}) {
  const tone = dueTone(task);
  return (
    <li
      data-task={task.id}
      className={[styles.card, dropBefore && styles.dropBefore, dragging && styles.lifted, opened && styles.opened].filter(Boolean).join(' ')}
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
        onClick={(e) => onOpen(e.currentTarget.closest('li'))}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' && e.key !== ' ') return;
          e.preventDefault();
          onOpen(e.currentTarget.closest('li'));
        }}
      >
        {keepShortWords(task.title)}
      </span>
      {(task.project || task.due_on) && (
        <div className={styles.meta}>
          {task.project && <span>{task.project}</span>}
          {task.due_on && (
            <span className={`${styles.due} ${DUE_CLASS[tone] ?? ''}`}>
              {tone === 'overdue' ? 'срок был' : 'до'}&nbsp;{formatDueOn(task.due_on)}
            </span>
          )}
        </div>
      )}
      {(assignee || task.priority !== 'normal' || task.comment_count > 0) && (
        <div className={styles.meta}>
          {assignee && (
            <span className={styles.person}>
              <span className={styles.avatar} aria-hidden="true">{assignee.charAt(0)}</span>{assignee}
            </span>
          )}
          {task.comment_count > 0 && (
            <span className={styles.talkCount}>
              <Icon name="message" /><span aria-hidden="true">{task.comment_count}</span>
              <span className={styles.srOnly}>Комментариев: {task.comment_count}</span>
            </span>
          )}
          {task.priority !== 'normal' && (
            <span className={`${ui.badge} ${PRIORITY_CLASS[task.priority]}`}>
              <Icon name="flag" />{PRIORITY_LABELS[task.priority]}<span className={styles.srOnly}> приоритет</span>
            </span>
          )}
        </div>
      )}
      <div className={styles.cardFoot}>
        <span className={styles.move}>
          <select aria-label={`Колонка задачи «${task.title}»`} value={task.status} onChange={(e) => onStatus(e.target.value)}>
            {COLUMNS.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
          <Icon name="chevronDown" />
        </span>
        {/* `aria-disabled`, а не `disabled`: карточка дошла до края — фокус остаётся на стрелке */}
        <button type="button" className={styles.arrow} aria-label={`Выше: «${task.title}»`} aria-disabled={!canUp} data-up={task.id} onClick={canUp ? onUp : undefined}>
          <Icon name="arrowUp" />
        </button>
        <button type="button" className={styles.arrow} aria-label={`Ниже: «${task.title}»`} aria-disabled={!canDown} data-down={task.id} onClick={canDown ? onDown : undefined}>
          <Icon name="arrowDown" />
        </button>
      </div>
    </li>
  );
}
