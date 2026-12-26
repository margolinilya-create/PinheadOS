import { COLUMNS, KIND_LABELS, PRIORITY_LABELS, dueTone, formatDueOn, keepShortWords } from './boardModel';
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

/** Человек из списка доски. Прежний, уже без доступа, остаётся виден, пока его не сменят */
function Person({ id, label, value, empty, members, names, onChange }) {
  const name = value && (names?.get(value) ?? members.find((m) => m.user_id === value)?.name ?? 'Бывший участник');
  return (
    <Row id={id} label={label} tone={name ? '' : styles.toneDim}>
      <Choice
        id={id} value={value ?? ''} onChange={(v) => onChange(v || null)}
        face={name ? <><i className={board.avatar}>{name.charAt(0)}</i>{name}</> : <><Icon name="user" />{empty}</>}
      >
        <option value="">{empty}</option>
        {name && !members.some((m) => m.user_id === value) && <option value={value}>{name}</option>}
        {members.map((m) => <option key={m.user_id} value={m.user_id}>{m.name}</option>)}
      </Choice>
    </Row>
  );
}

const TONES = { overdue: styles.toneErr, soon: styles.toneWarn };

/** Свойства задачи. `onStatus` нет — задача в архиве, этап не меняют */
export function TaskFields({ values, members, names, projects, onChange, onStatus, onBlur }) {
  const set = (key) => (value) => onChange({ [key]: value });
  return (
    <div className={styles.rows}>
      {onStatus && (
        <Row id="dev-task-status" label="Этап">
          <Choice
            id="dev-task-status" value={values.status} onChange={onStatus}
            face={<><i className={`${board.dot} ${board[values.status] ?? ''}`} />{COLUMNS.find((c) => c.id === values.status).label}</>}
          >
            {COLUMNS.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </Choice>
        </Row>
      )}
      <Row id="dev-task-kind" label="Тип">
        <Choice id="dev-task-kind" value={values.kind} onChange={set('kind')} face={<><Icon name="tag" />{KIND_LABELS[values.kind]}</>}>
          {Object.entries(KIND_LABELS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </Choice>
      </Row>
      <Person
        id="dev-task-assignee" label="Ответственный" empty={'Не\u00A0назначен'} value={values.assignee_id}
        members={members} names={names} onChange={set('assignee_id')}
      />
      <Person
        id="dev-task-reviewer" label="Проверяющий" empty={'Не\u00A0назначен'} value={values.reviewer_id}
        members={members} names={names} onChange={set('reviewer_id')}
      />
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
