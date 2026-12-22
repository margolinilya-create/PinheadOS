import { useId, useRef } from 'react';
import { typograph } from '../utils/typograph';
import { Dialog } from './Drawer';
import ui from './theme.module.css';
import styles from './Question.module.css';

/**
 * Вопрос с ответами-кнопками: «Удалить?», «Уйти без сохранения?». Крестик, Escape
 * и щелчок мимо — то же, что `onClose`. Ответ срабатывает, когда окно уже закрылось.
 *
 * `answers`: `{ label, onClick, kind?: 'primary' | 'danger', disabled?, autoFocus? }`,
 * последний — главный: он же срабатывает по Enter в поле, если оно есть (`children`).
 */
export function Question({ title, message, onClose, answers, children }) {
  const textId = useId();
  const answer = useRef(null);
  const reply = (onClick, close) => {
    // Ответ один: пока окно гаснет, второй щелчок его не меняет
    answer.current ??= onClick;
    close();
  };
  const main = answers.at(-1);

  return (
    <Dialog
      title={typograph(title)}
      describedBy={message ? textId : undefined}
      form={Boolean(children)}
      onClose={() => (answer.current ?? onClose)()}
    >
      {(close) => (
        <form className={styles.form} onSubmit={(e) => { e.preventDefault(); reply(main.onClick, close); }}>
          {message && <p id={textId} className={styles.text}>{typograph(message)}</p>}
          {children}
          <div className={styles.answers}>
            {answers.map(({ label, kind, onClick, ...button }) => (
              <button
                key={label}
                {...button}
                type={label === main.label ? 'submit' : 'button'}
                className={`${ui.btn} ${kind ? ui.primary : ''} ${kind === 'danger' ? styles.danger : ''}`}
                onClick={label === main.label ? undefined : () => reply(onClick, close)}
              >
                {label}
              </button>
            ))}
          </div>
        </form>
      )}
    </Dialog>
  );
}
