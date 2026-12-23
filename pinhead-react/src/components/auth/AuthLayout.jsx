import { useState } from 'react';
import { Icon } from '../../ui/Icon';
import kit from '../../ui/kit.module.css';
import shell from '../../ui/Shell.module.css';
import ui from '../../ui/theme.module.css';
import styles from './AuthLayout.module.css';

/** «OS» буквами логотипа: шрифта у него нет, поэтому контуры в его единицах — буква 171, штрих 73, просвет 25 */
function OsLetters() {
  return (
    <svg className={styles.os} viewBox="0 -4 357 375" aria-hidden="true">
      <path fillRule="evenodd" d="M0 58C0 17 31-4 85.5-4S171 17 171 58V309C171 350 140 371 85.5 371S0 350 0 309ZM73 58V312C73 321 77 325 85.5 325S98 321 98 312V58C98 49 94 45 85.5 45S73 49 73 58Z" />
      <path d="M357 130H284V58C284 49 280 45 271.5 45S259 49 259 58V92C259 112 268 121 294 137C340 165 357 186 357 230V309C357 350 326 371 271.5 371S186 350 186 309V238H259V312C259 321 263 325 271.5 325S284 321 284 312V268C284 247 275 238 249 222C203 194 186 173 186 129V58C186 17 217-4 271.5-4S357 17 357 58Z" />
    </svg>
  );
}

/** Экраны до входа: тёмная панель с логотипом, как меню разделов, и карточка с содержимым */
export function AuthLayout({ children }) {
  return (
    <div className={`${ui.theme} ${styles.page}`}>
      <header className={styles.side}>
        <div className={styles.brand} role="img" aria-label="Pinhead OS">
          <span className={shell.logo} />
          <OsLetters />
        </div>
        <div className={styles.about}>
          <p className={styles.motto}>Операционная система Pinhead</p>
          <p>Производство и&nbsp;оформление заказов</p>
        </div>
      </header>
      <main className={`${kit.card} ${styles.card}`}>
        <div className={styles.content}>{children}</div>
      </main>
    </div>
  );
}

export function AuthHead({ title, children }) {
  return (
    <div className={styles.head}>
      <h1>{title}</h1>
      {children && <p>{children}</p>}
    </div>
  );
}

/** Экран-сообщение: письмо ушло, ссылка не действует, доступ ждёт администратора. `actions` — кнопки */
export function AuthMessage({ icon, title, children, error, actions }) {
  return (
    <>
      <span className={styles.badge} aria-hidden="true"><Icon name={icon} /></span>
      <AuthHead title={title} />
      <div className={styles.text}>{children}</div>
      <AuthError>{error}</AuthError>
      {actions && <div className={styles.actions}>{actions}</div>}
    </>
  );
}

export function AuthError({ children }) {
  return children ? <p className={`${kit.note} ${kit.noteErr}`} role="alert">{children}</p> : null;
}

export function AuthForm({ onSubmit, children }) {
  return <form className={styles.form} onSubmit={onSubmit} noValidate>{children}</form>;
}

export function TextField({ id, label, hint, error, children, ...input }) {
  const note = error || hint;
  return (
    <div className={kit.field}>
      <label htmlFor={id}>{label}</label>
      <div className={styles.control}>
        <input
          {...input}
          id={id}
          className={kit.input}
          aria-invalid={error ? true : undefined}
          aria-describedby={note ? `${id}-note` : undefined}
        />
        {children}
      </div>
      {note && <span id={`${id}-note`} className={error ? kit.fieldError : kit.hint}>{note}</span>}
    </div>
  );
}

/** Подпись глазка постоянная, состояние — `aria-pressed`: читалка скажет «Показать пароль, нажата» */
export function PasswordField(props) {
  const [shown, setShown] = useState(false);
  return (
    <TextField {...props} type={shown ? 'text' : 'password'} maxLength={128}>
      <button type="button" className={styles.eye} aria-label="Показать пароль" aria-pressed={shown} onClick={() => setShown(!shown)}>
        <Icon name={shown ? 'eyeOff' : 'eye'} />
      </button>
    </TextField>
  );
}
