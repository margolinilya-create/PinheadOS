import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Icon } from '../../ui/Icon';
import shell from '../../ui/Shell.module.css';
import ui from '../../ui/theme.module.css';
import { OrderSidebar } from './OrderSidebar';
import styles from './OrderLayout.module.css';

/** Экраны, которые уже на новом дизайне; остальные получают его цвета под старыми именами токенов */
const isMigrated = (pathname) => pathname === '/sales';

/**
 * Оболочка раздела «Оформление заказа»: меню слева, до 1024 px — шапка
 * с выезжающим меню. Skip-link и `main#main-content` живут здесь.
 */
export default function OrderLayout({ user, children }) {
  const [navOpen, setNavOpen] = useState(false);
  const { pathname } = useLocation();
  const close = () => setNavOpen(false);

  return (
    <div className={`${ui.theme} ${shell.shell} ${styles.frame}`}>
      <a href="#main-content" className={shell.skip}>Перейти к&nbsp;основному содержимому</a>
      <header className={`${shell.top} ${styles.top}`}>
        <span className={shell.logo} role="img" aria-label="Pinhead" />
        <button
          type="button"
          className={shell.iconBtn}
          aria-label="Меню"
          aria-expanded={navOpen}
          aria-controls="order-menu"
          onClick={() => setNavOpen(true)}
        >
          <Icon name="menu" />
        </button>
      </header>
      {/* С клавиатуры меню закрывают Escape и крестик */}
      {navOpen && <div className={shell.scrim} aria-hidden="true" onPointerDown={close} />}
      <OrderSidebar user={user} open={navOpen} onClose={close} />
      <main className={`${styles.main} ${isMigrated(pathname) ? '' : styles.legacy}`} id="main-content" tabIndex={-1}>
        {children}
      </main>
    </div>
  );
}
