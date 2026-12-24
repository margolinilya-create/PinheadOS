import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { Icon } from './Icon';
import { growIn, shrinkOut } from './growFrom';
import kit from './kit.module.css';

/**
 * Панель поверх экрана: выезжает от правого края, на телефоне — лист снизу.
 * Закрывают крестик, Escape и щелчок мимо.
 * Рисуется на месте вызова (не порталом): `fieldset disabled` экрана действует и внутри.
 *
 * `auto` — высота по содержимому, а не во весь экран; `bar` — строка между шапкой и телом.
 * `form` — в панели набирают данные: щелчок мимо её не закрывает. `locked` — идёт запрос,
 * закрыть нельзя ничем. `viewOnly` — в теле нечего нажимать: прокручивать его с клавиатуры
 * можно, только если фокус встаёт на само тело (WCAG 2.1.1). `describedBy` — id пояснения к заголовку.
 * `foot`, `actions` и `children` функцией получают `close` — закрытие с анимацией. `sub` — строка под заголовком, `actions` — кнопки у крестика.
 * `guard(close)` спрашивает перед закрытием (несохранённые правки): `false` оставляет панель, `close(true)` закрывает без вопроса.
 */
export function Drawer({
  title, onClose, auto = false, narrow = false, center = false, form = false, locked = false, viewOnly = false, describedBy, sub, actions, guard, bar, foot, bodyClass = '', children,
}) {
  const titleId = useId();
  const [opener] = useState(() => document.activeElement);
  const close = async (force) => {
    const box = document.getElementById(titleId)?.closest('[role="dialog"]');
    // Уже закрывается: второй щелчок по крестику оборвал бы анимацию первого
    if (locked || !box || box.inert) return;
    if (guard && force !== true && !(await guard(close))) return;
    box.inert = true;
    await shrinkOut(box, opener);
    onClose();
  };
  const boxRef = useFocusTrap(true, close);
  const field = useRef(null);
  useLayoutEffect(() => {
    growIn(boxRef.current, opener);
    if (!boxRef.current.contains(document.activeElement)) return;
    // Поле с `autoFocus` уже в фокусе: ловушка запомнит кнопку-источник, а фокус вернём полю
    field.current = document.activeElement;
    opener?.focus?.({ preventScroll: true });
  }, [boxRef, opener]);
  useEffect(() => { field.current?.focus({ preventScroll: true }); }, []);
  // На время запроса нажатая кнопка закрыта и теряет фокус, а с ним Escape и Tab: после отказа возвращаем
  const last = useRef(null);
  useEffect(() => {
    if (!locked && document.activeElement === document.body) last.current?.focus({ preventScroll: true });
  }, [locked]);

  return (
    <>
      <div className={kit.scrim} onClick={form ? undefined : close} aria-hidden="true" />
      <div
        ref={boxRef}
        role="dialog"
        aria-modal="true"
        onFocus={(e) => { last.current = e.target; }}
        aria-labelledby={titleId}
        aria-describedby={describedBy}
        data-sheet=""
        data-side={center ? undefined : ''}
        className={`${kit.drawer} ${auto ? kit.drawerAuto : ''} ${narrow ? kit.drawerNarrow : ''} ${center ? kit.drawerCenter : ''}`}
      >
        <div className={kit.drawerHead}>
          <div className={kit.drawerTitle}>
            <h2 id={titleId}>{title}</h2>
            {sub && <p>{sub}</p>}
          </div>
          {typeof actions === 'function' ? actions(close) : actions}
          <button type="button" className={kit.iconBtn} aria-label="Закрыть" disabled={locked} onClick={close}><Icon name="x" /></button>
        </div>
        {bar}
        <div className={`${kit.drawerBody} ${bodyClass}`} tabIndex={viewOnly ? 0 : undefined}>{typeof children === 'function' ? children(close) : children}</div>
        {foot && <footer className={kit.drawerFoot}>{typeof foot === 'function' ? foot(close) : foot}</footer>}
      </div>
    </>
  );
}

/** Окно по центру: один вопрос или карточка (`wide`). Вырастает из кнопки, которой его открыли. На телефоне — тот же лист снизу */
export function Dialog({ wide = false, ...props }) {
  return <Drawer {...props} auto center narrow={!wide} />;
}
