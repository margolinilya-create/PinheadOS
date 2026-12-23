import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { ProfileMenu } from '../profile/ProfileMenu';
import { Hosts } from '../ui/Hosts';
import { Icon } from '../ui/Icon';
import styles from '../ui/Shell.module.css';
import ui from '../ui/theme.module.css';
import tone from './tone.module.css';

/** Оболочка раздела «Разработка»: светлое меню слева, до 1024 px — шапка с выезжающим меню */
export function DevBoardShell({ user, children }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const sideRef = useFocusTrap(open, close);
  const [params] = useSearchParams();
  const archive = params.get('archive') === '1';
  // Фильтры остаются при переходе в архив и обратно
  const view = (toArchive) => {
    const next = new URLSearchParams(params);
    next.delete('task');
    if (toArchive) next.set('archive', '1'); else next.delete('archive');
    return { pathname: '/dev-board', search: next.toString() };
  };

  return (
    <div className={`${ui.theme} ${styles.shell} ${tone.tone}`}>
      <a href="#main-content" className={styles.skip}>Перейти к&nbsp;задачам</a>
      <header className={styles.top}>
        <span className={tone.brandRow}>
          <a href="/" className={styles.brand} aria-label="Pinhead OS"><span className={styles.logo} /></a>
          Разработка
        </span>
        <button type="button" className={styles.iconBtn} aria-label="Меню" aria-expanded={open} aria-controls="dev-board-menu" onClick={() => setOpen(true)}>
          <Icon name="menu" />
        </button>
      </header>
      {/* С клавиатуры меню закрывают Escape и крестик */}
      <div className={`${styles.scrim} ${open ? styles.scrimOn : ''}`} aria-hidden="true" onPointerDown={close} />
      <aside ref={sideRef} id="dev-board-menu" className={`${styles.side} ${open ? styles.open : ''}`} aria-label="Меню">
        <div className={styles.sideHead}>
          {/* Обычная ссылка: оболочка выбирается один раз за загрузку страницы */}
          <a href="/" className={styles.brand} aria-label="Pinhead OS"><span className={styles.logo} /></a>
          <button type="button" className={`${styles.iconBtn} ${styles.close}`} aria-label="Закрыть меню" onClick={close}>
            <Icon name="x" />
          </button>
        </div>
        <div className={tone.section}>Разработка</div>
        <nav aria-label="Разделы">
          <Link to={view(false)} className={styles.item} aria-current={archive ? undefined : 'page'} onClick={close}><Icon name="board" />Задачи</Link>
          <Link to={view(true)} className={styles.item} aria-current={archive ? 'page' : undefined} onClick={close}><Icon name="archive" />Архив</Link>
          <a href="/" className={styles.item}><Icon name="arrowLeft" />В&nbsp;Pinhead OS</a>
        </nav>
        <ProfileMenu user={user} />
      </aside>
      <main className={styles.main} id="main-content" tabIndex={-1}>{children}</main>
      <Hosts />
    </div>
  );
}
