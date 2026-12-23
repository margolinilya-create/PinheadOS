import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { UPDATE_BANNER_TEXT, UPDATE_TITLE } from '../lib/appUpdate';
import { useAppUpdateStore } from '../store/useAppUpdateStore';
import { useConfirmStore } from '../store/useConfirmStore';
import { TOAST_ACTION_TTL_MS, useToastStore } from '../store/useToastStore';
import { typograph } from '../utils/typograph';
import { Icon } from './Icon';
import { Question } from './Question';
import { growIn, shrinkOut } from './growFrom';
import kit from './kit.module.css';
import ui from './theme.module.css';
import styles from './Hosts.module.css';

/**
 * Сообщения, вопросы (`confirm`) и «вышло обновление» в новом дизайне. Сторы те же, что
 * у `GlobalHosts` («Производство» и вход); оболочка нового дизайна рисует этот набор вместо него.
 * `children` — свои окна оболочки: вне обёртки `.theme` они остались бы без токенов.
 */
export function Hosts({ children, onReload = () => window.location.reload() }) {
  return (
    <div className={`${ui.theme} ${styles.hosts}`}>
      <div className={styles.stack}>
        <Toasts />
        <Update onReload={onReload} />
      </div>
      {children}
      <Confirm />
    </div>
  );
}

/** Область стоит на странице и пустая: читалка объявляет только то, что появилось внутри неё */
function Toasts() {
  const toasts = useToastStore((s) => s.toasts);
  const [known, setKnown] = useState(toasts);
  const [items, setItems] = useState(toasts);
  // Стор о сообщении уже забыл, а на экране оно ещё гаснет
  if (known !== toasts) {
    const gone = items.filter((i) => !toasts.some((t) => t.id === i.id)).map((i) => ({ ...i, gone: true }));
    setKnown(toasts);
    setItems([...gone, ...toasts].sort((a, b) => a.id - b.id));
  }
  const forget = useCallback((id) => setItems((list) => list.filter((i) => i.id !== id)), []);

  return (
    <div role="status" aria-live="polite" aria-label="Оповещения">
      {items.map((item) => <Toast key={item.id} item={item} onGone={forget} />)}
    </div>
  );
}

function Toast({ item: { id, type, message, count, action, gone }, onGone }) {
  const box = useRef(null);
  useLayoutEffect(() => { growIn(box.current, null); }, []);
  useEffect(() => {
    if (gone) shrinkOut(box.current, null).then(() => onGone(id));
  }, [gone, id, onGone]);

  return (
    <div ref={box} className={styles.toast}>
      {action ? null : <Icon name={type === 'success' ? 'check' : 'alert'} className={styles[type]} />}
      <span className={styles.text}>{typograph(message)}{count > 1 && <b>{`\u00A0×${count}`}</b>}</span>
      {action && !gone && <Undo id={id} action={action} box={box} />}
      {/* Успех гаснет за три секунды сам, а отказ висит дольше: его можно убрать */}
      {(type !== 'success' || action) && (
        <button type="button" className={styles.close} aria-label="Закрыть сообщение" onClick={() => useToastStore.getState().remove(id)}>
          <Icon name="x" />
        </button>
      )}
    </div>
  );
}

/** Кнопка отмены с отсчётом: пока на сообщении мышь или фокус, время стоит */
function Undo({ id, action, box }) {
  const [left, setLeft] = useState(TOAST_ACTION_TTL_MS);
  const [held, setHeld] = useState(false);
  useEffect(() => {
    const el = box.current;
    const hold = () => { setHeld(true); useToastStore.getState().pause(id); };
    const release = () => setHeld(el.matches(':hover') || el.contains(document.activeElement));
    const leave = () => setTimeout(release);
    el.addEventListener('pointerenter', hold);
    el.addEventListener('focusin', hold);
    el.addEventListener('pointerleave', leave);
    el.addEventListener('focusout', leave);
    return () => {
      el.removeEventListener('pointerenter', hold);
      el.removeEventListener('focusin', hold);
      el.removeEventListener('pointerleave', leave);
      el.removeEventListener('focusout', leave);
    };
  }, [box, id]);
  useEffect(() => {
    if (held) return undefined;
    const end = performance.now() + left;
    useToastStore.getState().resume(id, left);
    const timer = setInterval(() => setLeft(Math.max(0, end - performance.now())), 250);
    return () => clearInterval(timer);
    // Остаток читается на момент запуска отсчёта, а не на каждом шаге
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [held, id]);

  return (
    <>
      <span className={styles.left} aria-hidden="true">{Math.max(1, Math.ceil(left / 1000))}</span>
      <button type="button" className={styles.action} onClick={() => { useToastStore.getState().remove(id); action.run(); }}>{action.label}</button>
    </>
  );
}

/** Не гаснет само: обновить страницу человек решает, когда закончит действие. «Позже» — на полчаса */
function Update({ onReload }) {
  const show = useAppUpdateStore((s) => s.available && s.snoozedUntil === 0);
  const box = useRef(null);
  useLayoutEffect(() => { if (show) growIn(box.current, null); }, [show]);
  const later = async () => {
    await shrinkOut(box.current, null);
    useAppUpdateStore.getState().snooze();
  };

  return (
    <div role="status" aria-live="polite" aria-label="Обновление приложения">
      {show && (
        <div ref={box} className={`${styles.toast} ${styles.update}`}>
          <span className={styles.text}><b>{UPDATE_TITLE}.</b> {typograph(UPDATE_BANNER_TEXT)}</span>
          <button type="button" className={styles.action} onClick={onReload}>Обновить</button>
          <button type="button" className={styles.later} onClick={later}>Позже</button>
        </div>
      )}
    </div>
  );
}

function Confirm() {
  const { open, nonce, ...question } = useConfirmStore(useShallow((s) => ({
    open: s.open,
    nonce: s.nonce,
    title: s.title,
    message: s.message,
    confirmLabel: s.confirmLabel,
    cancelLabel: s.cancelLabel,
    variant: s.variant,
    prompt: s.prompt,
    extraLabel: s.extraLabel,
    reply: s._close,
  })));
  // По `nonce` окно создаётся заново: поле следующего вопроса чистое
  return open ? <Ask key={nonce} {...question} /> : null;
}

function Ask({ title, message, confirmLabel, cancelLabel, variant, prompt, extraLabel, reply }) {
  const [value, setValue] = useState(prompt?.initialValue ?? '');
  const text = value.trim();

  return (
    <Question
      title={title}
      message={message}
      onClose={() => reply(false)}
      answers={[
        { label: cancelLabel, onClick: () => reply(false), autoFocus: !prompt },
        ...(extraLabel ? [{ label: extraLabel, onClick: () => reply(false, '', true) }] : []),
        {
          label: confirmLabel,
          onClick: () => reply(true, text),
          kind: variant === 'danger' ? 'danger' : 'primary',
          disabled: Boolean(prompt?.required) && !text,
        },
      ]}
    >
      {prompt && (
        <label className={kit.field}>
          {prompt.label}
          <input
            className={kit.input}
            type={prompt.type ?? 'text'}
            value={value}
            placeholder={prompt.placeholder}
            onChange={(e) => setValue(e.target.value)}
            autoFocus
          />
        </label>
      )}
    </Question>
  );
}
