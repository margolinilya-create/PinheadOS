import { Icon } from './Icon';
import { typograph } from '../utils/typograph';
import kit from './kit.module.css';

/** Шапка страницы карточкой: заголовок, пояснение, действия справа */
export function PageHead({ title, text, back, children }) {
  return (
    <header className={`${kit.card} ${kit.pageHead}`}>
      <div className={kit.pageTitle}>
        {back}
        <h1>{title}</h1>
        {text && <p>{text}</p>}
      </div>
      {children}
    </header>
  );
}

/** Значок в сером круге у подписи плитки или раздела */
export function HeadIcon({ name }) {
  return <span className={kit.headIcon} aria-hidden="true"><Icon name={name} /></span>;
}

/** Выпадающий список со своей стрелкой; свойства уходят в `select` */
export function Select({ children, ...props }) {
  return (
    <span className={kit.selectBox}>
      <select {...props} className={kit.input}>{children}</select>
      <Icon name="chevronDown" />
    </span>
  );
}

/** Переключатель: `options` — `[{ value, label, full? }]`, выбран один; `full` — полное название при сокращённой подписи */
export function Seg({ label, value, options, onChange, disabled = false }) {
  return (
    <div className={kit.seg} role="group" aria-label={label}>
      {options.map((o) => (
        <button key={String(o.value)} type="button" aria-pressed={o.value === value} aria-label={o.full} title={o.full} disabled={disabled} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

const STATE = {
  done: ['Готово', kit.stateDone],
  todo: ['Заполнить', kit.stateTodo],
  later: ['По\u00a0желанию', kit.stateLater],
};

/** Раздел-строка: свёрнутый показывает пометками, что внутри; открытость держит родитель */
export function Section({ id, icon, title, chips = [], empty, state = 'later', open, onToggle, children }) {
  const [stateText, stateClass] = STATE[state];
  return (
    <details
      id={id}
      className={kit.section}
      data-done={state === 'done' || undefined}
      open={open}
      onToggle={(e) => { if (e.currentTarget.open !== open) onToggle(e.currentTarget.open); }}
    >
      <summary>
        <HeadIcon name={icon} />
        <span className={kit.sectionText}>
          <span className={kit.sectionTitle}>{title}</span>
          <span className={kit.chips}>
            {chips.length > 0
              ? chips.map((c, i) => <span key={`${c}-${i}`} className={kit.chip}>{c}</span>)
              : <span className={`${kit.chip} ${kit.chipEmpty}`}>{empty}</span>}
          </span>
        </span>
        <span className={`${kit.sectionState} ${stateClass}`}>{state === 'done' && <Icon name="check" />}{stateText}</span>
        <Icon name="chevronDown" className={kit.chevron} />
      </summary>
      <div className={kit.sectionBody}>{children}</div>
    </details>
  );
}

/** Пустое состояние или отказ: что случилось, что делать дальше и кнопка */
export function Empty({ title, text, alert = false, children }) {
  return (
    <div className={kit.empty} role={alert ? 'alert' : undefined}>
      <b>{typeof title === 'string' ? typograph(title) : title}</b>
      {text && <p>{typeof text === 'string' ? typograph(text) : text}</p>}
      {children}
    </div>
  );
}

/** Место под экран, пока он грузится; читалка слышит «Загрузка» */
export function PageSkeleton() {
  return (
    <div className={kit.skeleton} role="status">
      <span className={kit.srOnly}>Загрузка</span>
      <span aria-hidden="true" />
      <span aria-hidden="true" />
      <span aria-hidden="true" />
    </div>
  );
}
