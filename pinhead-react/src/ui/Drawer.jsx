import { useId, useLayoutEffect, useState } from 'react';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { Icon } from './Icon';
import { growIn, shrinkOut } from './growFrom';
import kit from './kit.module.css';

/**
 * Панель поверх экрана: справа, на телефоне — лист снизу. Вырастает из кнопки,
 * которой её открыли, и сжимается обратно; закрывают крестик, Escape и щелчок мимо.
 * Рисуется на месте вызова (не порталом): `fieldset disabled` экрана действует и внутри.
 *
 * `auto` — высота по содержимому, а не во весь экран; `bar` — строка между шапкой и телом.
 */
export function Drawer({ title, onClose, auto = false, narrow = false, bar, foot, bodyClass = '', children }) {
  const titleId = useId();
  const [opener] = useState(() => document.activeElement);
  const close = async () => {
    await shrinkOut(document.getElementById(titleId).closest('[role="dialog"]'), opener);
    onClose();
  };
  const boxRef = useFocusTrap(true, close);
  useLayoutEffect(() => { growIn(boxRef.current, opener); }, [boxRef, opener]);

  return (
    <>
      <div className={kit.scrim} onClick={close} aria-hidden="true" />
      <div
        ref={boxRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-sheet=""
        className={`${kit.drawer} ${auto ? kit.drawerAuto : ''} ${narrow ? kit.drawerNarrow : ''}`}
      >
        <header className={kit.drawerHead}>
          <h2 id={titleId}>{title}</h2>
          <button type="button" className={kit.iconBtn} aria-label="Закрыть" onClick={close}><Icon name="close" /></button>
        </header>
        {bar}
        <div className={`${kit.drawerBody} ${bodyClass}`}>{children}</div>
        {foot && <footer className={kit.drawerFoot}>{typeof foot === 'function' ? foot(close) : foot}</footer>}
      </div>
    </>
  );
}
