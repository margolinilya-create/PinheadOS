import { Link } from 'react-router-dom';
import { Icon } from './Icon';
import { typograph } from '../utils/typograph';
import kit from './kit.module.css';
import ui from './theme.module.css';

/**
 * Шапка раздела, одна на все экраны. Высота от содержимого не зависит: строка заголовка с действиями
 * (`actions`), под ней строка вкладок или фильтров (`children`). Что в две строки не входит, стоит под шапкой.
 * `live` — пояснение меняется на глазах (счётчик, загрузка), читалка его объявляет.
 */
export function PageHead({ title, text, live = false, back, actions, children }) {
  return (
    <header className={`${kit.card} ${kit.pageHead}`}>
      <div className={kit.headRow}>
        <div className={kit.pageTitle}>
          <h1>{title}</h1>
          <p role={live ? 'status' : undefined}>{text}</p>
        </div>
        {actions && <div className={kit.headActions}>{actions}</div>}
      </div>
      <div className={kit.headTools}>{back}{children}</div>
    </header>
  );
}

/** Действие в шапке: кнопка или ссылка (`to`). Когда тесно, остаётся значок, название — у читалки и в подсказке */
export function HeadAction({ icon, label, to, primary = false, ...props }) {
  const Tag = to ? Link : 'button';
  return (
    <Tag
      {...(to ? { to } : { type: 'button' })}
      className={`${ui.btn} ${primary ? ui.primary : ''} ${kit.headAction}`}
      data-primary={primary || undefined}
      title={typeof label === 'string' ? label : undefined}
      {...props}
    >
      <Icon name={icon} /><span>{label}</span>
    </Tag>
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

/** Место под фильтры в шапке, пока неизвестно, какие они */
export function ToolsSkeleton() {
  return <><span className={kit.skTool} aria-hidden="true" /><span className={kit.skTool} aria-hidden="true" /></>;
}

/** Шапка раздела, пока грузится его код: тот же размер и то же место. Заголовок настоящий — у загруженного экрана */
export function HeadSkeleton({ title }) {
  return (
    <div className={`${kit.card} ${kit.pageHead}`} aria-hidden="true">
      <div className={kit.headRow}>
        <div className={kit.pageTitle}><b>{title}</b><p>Загружаем…</p></div>
      </div>
      <div className={kit.headTools}><ToolsSkeleton /></div>
    </div>
  );
}

const BOARD_CARDS = [2, 1, 2, 1];

/** Место под доску: четыре колонки с карточками. О загрузке читалке говорит экран */
export function BoardSkeleton() {
  return (
    <div className={kit.skBoard} aria-hidden="true">
      {BOARD_CARDS.map((cards, i) => (
        <div key={i} className={kit.skCol}>
          <span className={kit.skLine} />
          {Array.from({ length: cards }, (_, n) => (
            <div key={n} className={kit.skCard}><span className={kit.skLine} /><span className={kit.skLine} /><span className={kit.skLine} /></div>
          ))}
        </div>
      ))}
    </div>
  );
}

const ROWS = [0, 1, 2, 3, 4, 5];

/** Место под список или таблицу. О загрузке читалке говорит экран */
export function RowsSkeleton() {
  return (
    <div className={`${kit.card} ${kit.skRows}`} aria-hidden="true">
      {ROWS.map((i) => <div key={i}><span className={kit.skLine} /><span className={kit.skLine} /><span className={kit.skTool} /></div>)}
    </div>
  );
}

/** Место под экран, пока он грузится; читалка слышит «Загрузка» */
export function PageSkeleton() {
  return (
    <div role="status">
      <span className={kit.srOnly}>Загрузка</span>
      <RowsSkeleton />
    </div>
  );
}
