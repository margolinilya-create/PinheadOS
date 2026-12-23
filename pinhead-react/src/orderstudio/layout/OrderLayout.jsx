import { useState } from 'react';
import DevAnnotations from '../../components/shared/DevAnnotations';
import { storageGetRaw, storageSetRaw } from '../../lib/storage';
import { Icon } from '../../ui/Icon';
import shell from '../../ui/Shell.module.css';
import ui from '../../ui/theme.module.css';
import { OrderSidebar } from './OrderSidebar';
import styles from './OrderLayout.module.css';

const FOLDED_KEY = 'pinhead_order_menu';

/**
 * Оболочка раздела «Оформление заказа»: меню слева (сворачивается до значков),
 * до 1024 px — шапка с выезжающим меню. Skip-link и `main#main-content` живут здесь.
 */
export default function OrderLayout({ user, children }) {
  const [navOpen, setNavOpen] = useState(false);
  const close = () => setNavOpen(false);
  const [folded, setFolded] = useState(() => storageGetRaw(FOLDED_KEY) === '1');
  // Не запоминается: после перезагрузки кнопка замечаний снова не закрывает экран
  const [notes, setNotes] = useState(false);
  const toggleNotes = () => {
    setNotes(!notes);
    close();
  };
  const toggleFold = () => {
    storageSetRaw(FOLDED_KEY, folded ? '0' : '1');
    setFolded(!folded);
  };

  return (
    <div className={`${ui.theme} ${shell.shell} ${styles.frame} ${folded ? styles.folded : ''}`}>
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
      <div className={`${shell.scrim} ${navOpen ? shell.scrimOn : ''}`} aria-hidden="true" onPointerDown={close} />
      <OrderSidebar user={user} open={navOpen} onClose={close} folded={folded} onFold={toggleFold} notes={notes} onNotes={toggleNotes} />
      <main className={`${styles.main} ${styles.bridge}`} id="main-content" tabIndex={-1}>
        {children}
      </main>
      {notes && <DevAnnotations />}
    </div>
  );
}
