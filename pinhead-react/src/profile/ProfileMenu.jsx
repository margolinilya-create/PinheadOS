import { Suspense, lazy, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import ErrorBoundary from '../components/shared/ErrorBoundary';
import { useTheme } from '../hooks/useTheme';
import { Dialog } from '../ui/Drawer';
import { Icon } from '../ui/Icon';
import { useMenu } from '../ui/useMenu';
import kit from '../ui/kit.module.css';
import shell from '../ui/Shell.module.css';
import ui from '../ui/theme.module.css';
import { askLogout, roleCaption } from './account';
import { PasswordDialog } from './PasswordDialog';
import styles from './ProfileMenu.module.css';

const THEMES = [
  { mode: 'light', label: 'Светлая', icon: 'sun' },
  { mode: 'dark', label: 'Тёмная', icon: 'moon' },
  { mode: 'auto', label: 'Как на устройстве', icon: 'monitor' },
];
/** Окно тянет код доски и скриншотов: нужен он только по нажатию */
const IssueDialog = lazy(() => import('./IssueDialog').then((m) => ({ default: m.IssueDialog })));

/** Код окна мог не загрузиться: сообщаем в самом окне, экран под ним остаётся */
function IssueWindow({ onClose }) {
  const inDialog = (notice) => <Dialog title="Сообщить о&nbsp;проблеме" onClose={onClose}>{notice}</Dialog>;
  return (
    <ErrorBoundary
      onLater={onClose} wrap={inDialog}
      fallback={inDialog(<p className={`${kit.note} ${kit.noteErr}`} role="alert">Окно не&nbsp;открылось. Обновите страницу</p>)}
    >
      <Suspense fallback={null}><IssueDialog onClose={onClose} /></Suspense>
    </ErrorBoundary>
  );
}

/**
 * Карточка человека внизу меню: пароль, тема, сообщение о проблеме, выход. Одна на все разделы.
 * `folded` — боковое меню свёрнуто: остаётся аватар, меню раскрывается той же ширины.
 */
export function ProfileMenu({ user, folded = false, className = '', labelClass = '' }) {
  const { mode, setMode } = useTheme();
  const { open, setOpen, rootRef } = useMenu();
  const [dialog, setDialog] = useState(null);
  const popup = useRef(null);
  const name = user?.name || user?.email || '';

  // Боковое меню обрезает всё, что за его краем, поэтому список привязан к окну, а не к нему
  useLayoutEffect(() => {
    if (!open) return;
    const card = rootRef.current.getBoundingClientRect();
    popup.current.style.left = `${card.left}px`;
    popup.current.style.bottom = `${window.innerHeight - card.top}px`;
    popup.current.style.minWidth = `${card.width}px`;
  }, [open, rootRef]);

  const start = (kind) => {
    setOpen(false);
    // Кнопка меню — источник: в неё вернётся фокус после окна
    rootRef.current.querySelector('[aria-haspopup]').focus();
    // Окно живёт в корне темы: само боковое меню на телефоне уезжает вместе со всем, что в нём
    setDialog({ kind, host: rootRef.current.closest(`.${ui.theme}`) ?? document.body });
  };
  const close = () => setDialog(null);

  return (
    <div ref={rootRef} className={styles.root}>
      {open && (
        <div ref={popup} className={styles.popup} role="menu" aria-label="Профиль">
          <button type="button" role="menuitem" className={shell.item} onClick={() => start('password')}>
            <Icon name="lock" />Сменить пароль
          </button>
          <div className={styles.theme} role="group" aria-label="Тема">
            <Icon name="swatch" /><span aria-hidden="true">Тема</span>
            <div className={styles.modes}>
              {THEMES.map((t) => (
                <button key={t.mode} type="button" role="menuitemradio" aria-checked={mode === t.mode} aria-label={t.label} title={t.label} onClick={() => setMode(t.mode)}>
                  <Icon name={t.icon} />
                </button>
              ))}
            </div>
          </div>
          <button type="button" role="menuitem" className={shell.item} onClick={() => start('issue')}>
            <Icon name="message" />Сообщить о&nbsp;проблеме
          </button>
          <div className={`${shell.sep} ${styles.sep}`} role="separator" />
          <button type="button" role="menuitem" className={shell.item} onClick={() => { setOpen(false); void askLogout(); }}>
            <Icon name="power" />Выйти
          </button>
        </div>
      )}
      <button
        type="button"
        className={`${shell.user} ${styles.card} ${className}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Профиль: ${name}`}
        title={folded ? name : undefined}
        onClick={() => setOpen(!open)}
      >
        <b aria-hidden="true">{name.charAt(0).toUpperCase()}</b>
        <span className={labelClass}>{name}<small>{roleCaption(user)}</small></span>
        {!folded && <Icon name={open ? 'chevronDown' : 'chevronUp'} />}
      </button>
      {dialog && createPortal(dialog.kind === 'password' ? <PasswordDialog onClose={close} /> : <IssueWindow onClose={close} />, dialog.host)}
    </div>
  );
}
