import { COLUMNS, PRIORITY_LABELS, dueTone, formatDueOn, keepShortWords } from './boardModel';
import { Icon } from '../ui/Icon';
import board from './DevBoard.module.css';
import styles from './TaskPanel.module.css';

/** Многострочное поле ростом с текст */
export function GrowText({ value, className = '', ref, ...field }) {
  return (
    <span className={`${styles.grow} ${className}`} data-value={value} data-shown={keepShortWords(value)}>
      <textarea ref={ref} rows={1} value={value} {...field} />
    </span>
  );
}

function Row({ id, label, tone = '', children }) {
  return (
    <div className={styles.row}>
      <label htmlFor={id}>{label}</label>
      <span className={`${styles.pick} ${tone}`}>{children}</span>
    </div>
  );
}

/** Видно значение, поверх него — настоящий список: подпись и клавиатура остаются родными */
function Choice({ id, face, value, onChange, children }) {
  return (
    <>
      <span className={styles.face} aria-hidden="true">{face}</span>
      <select id={id} className={styles.cover} value={value} onChange={(e) => onChange(e.target.value)}>{children}</select>
    </>
  );
}

const TONES = { overdue: styles.toneErr, soon: styles.toneWarn };

/** Свойства задачи. `onStatus` нет — задача в архиве, колонку не меняют */
export function TaskFields({ values, members, projects, onChange, onStatus, onBlur }) {
  const assignee = members.find((m) => m.user_id === values.assignee_id)?.name;
  const set = (key) => (value) => onChange({ [key]: value });
  return (
    <div className={styles.rows}>
      {onStatus && (
        <Row id="dev-task-status" label="Колонка">
          <Choice
            id="dev-task-status" value={values.status} onChange={onStatus}
            face={<><i className={`${board.dot} ${board[values.status] ?? ''}`} />{COLUMNS.find((c) => c.id === values.status).label}</>}
          >
            {COLUMNS.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </Choice>
        </Row>
      )}
      <Row id="dev-task-assignee" label="Ответственный" tone={assignee ? '' : styles.toneDim}>
        <Choice
          id="dev-task-assignee" value={values.assignee_id ?? ''} onChange={(v) => onChange({ assignee_id: v || null })}
          face={assignee ? <><i className={board.avatar}>{assignee.charAt(0)}</i>{assignee}</> : <><Icon name="user" />Не&nbsp;назначен</>}
        >
          <option value="">Не&nbsp;назначен</option>
          {members.map((m) => <option key={m.user_id} value={m.user_id}>{m.name}</option>)}
        </Choice>
      </Row>
      <Row id="dev-task-due" label="Срок" tone={values.due_on ? TONES[dueTone(values)] : styles.toneDim}>
        <span className={styles.face} aria-hidden="true">
          <Icon name="calendar" />{values.due_on ? <>до&nbsp;{formatDueOn(values.due_on)}</> : <>Без&nbsp;срока</>}
        </span>
        <input
          id="dev-task-due" className={styles.date} type="date" value={values.due_on ?? ''}
          onChange={(e) => onChange({ due_on: e.target.value || null })} onBlur={() => onBlur?.('due_on')}
          // Календарь открывается нажатием в любом месте; где он не поддержан, дату набирают
          onClick={(e) => { try { e.currentTarget.showPicker(); } catch { /* остаётся набор с клавиатуры */ } }}
        />
      </Row>
      <Row id="dev-task-priority" label="Приоритет" tone={values.priority === 'high' ? styles.toneWarn : ''}>
        <Choice id="dev-task-priority" value={values.priority} onChange={set('priority')} face={<><Icon name="flag" />{PRIORITY_LABELS[values.priority]}</>}>
          {Object.entries(PRIORITY_LABELS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </Choice>
      </Row>
      <Row id="dev-task-project" label="Проект">
        <Icon name="folder" />
        <input
          id="dev-task-project" className={styles.plain} type="text" maxLength={60} list="dev-board-projects" placeholder="Без проекта"
          value={values.project} onChange={(e) => onChange({ project: e.target.value })}
        />
        <datalist id="dev-board-projects">{projects.map((p) => <option key={p} value={p} />)}</datalist>
      </Row>
    </div>
  );
}
