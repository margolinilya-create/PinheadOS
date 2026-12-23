import { useState } from 'react';
import { ROLE_LABELS } from '../data/roles';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { useTheme } from '../hooks/useTheme';
import { useAuthStore } from '../store/useAuthStore';
import { Hosts } from '../ui/Hosts';
import { Icon } from '../ui/Icon';
import styles from '../ui/Shell.module.css';
import ui from '../ui/theme.module.css';

/** Оболочка нового дизайна: меню слева, до 1024 px — шапка с выезжающим меню */
export function DevBoardShell({ user, children }) {
  const { theme, toggleTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const sideRef = useFocusTrap(open, close);
  const name = user?.name || user?.email || '';

  return (
    <div className={`${ui.theme} ${styles.shell}`}>
      <a href="#main-content" className={styles.skip}>Перейти к&nbsp;задачам</a>
      <header className={styles.top}>
        <a href="/" className={styles.brand} aria-label="Pinhead OS"><span className={styles.logo} /></a>
        <button type="button" className={styles.iconBtn} aria-label="Меню" aria-expanded={open} aria-controls="dev-board-menu" onClick={() => setOpen(true)}>
          <Icon name="menu" />
        </button>
      </header>
      {/* С клавиатуры меню закрывают Escape и крестик */}
      {open && <div className={styles.scrim} aria-hidden="true" onPointerDown={close} />}
      <aside ref={sideRef} id="dev-board-menu" className={`${styles.side} ${open ? styles.open : ''}`} aria-label="Меню">
        <div className={styles.sideHead}>
          {/* Обычная ссылка: оболочка выбирается один раз за загрузку страницы */}
          <a href="/" className={styles.brand} aria-label="Pinhead OS"><span className={styles.logo} /></a>
          <button type="button" className={`${styles.iconBtn} ${styles.close}`} aria-label="Закрыть меню" onClick={close}>
            <Icon name="x" />
          </button>
        </div>
        <nav aria-label="Разделы">
          <a href="/dev-board" className={styles.item} aria-current="page"><Icon name="board" />Задачи разработки</a>
          <a href="/" className={styles.item}><Icon name="arrowLeft" />В&nbsp;Pinhead OS</a>
        </nav>
        <div className={styles.sep} />
        <button type="button" role="switch" aria-checked={theme === 'dark'} className={styles.item} onClick={toggleTheme}>
          <Icon name="moon" />Тёмная тема<span className={styles.track} />
        </button>
        <div className={styles.user}>
          <b aria-hidden="true">{name.charAt(0).toUpperCase()}</b>
          <span>{name}<small>{ROLE_LABELS[user?.role] ?? ''}</small></span>
          <button type="button" className={styles.iconBtn} aria-label="Выйти" title="Выйти" onClick={() => useAuthStore.getState().logout()}>
            <Icon name="power" />
          </button>
        </div>
      </aside>
      <main className={styles.main} id="main-content" tabIndex={-1}>{children}</main>
      <Hosts />
    </div>
  );
}
