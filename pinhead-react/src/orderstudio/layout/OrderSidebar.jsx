import { Link, useLocation } from 'react-router-dom';
import { canAnnotate } from '../../components/shared/annotationsAccess';
import { PRODUCTION_OPEN } from '../../config/sections';
import { ROLE_LABELS } from '../../data/roles';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { useTheme } from '../../hooks/useTheme';
import { useAuthStore } from '../../store/useAuthStore';
import { confirm } from '../../store/useConfirmStore';
import { Icon } from '../../ui/Icon';
import shell from '../../ui/Shell.module.css';
import { useNewOrder } from '../screens/useNewOrder';
import { useSalesStore } from '../store/useSalesStore';
import { switchToProduction } from '../switchToProduction';
import { LAUNCH_QUEUE_PATH, NEW_ORDER, canUseSales, navFor } from './orderNav';
import styles from './OrderLayout.module.css';

/** Роли руководства: их подпись главнее отметок продаж (`is_sales`/`is_ms`) */
const LEAD_ROLES = ['admin', 'director', 'rop'];

/**
 * Подпись роли: в разделе важна роль продаж; код роли человек не читает (обход, M-2).
 * Руководство с отметкой «Ведёт заказы» остаётся «РОП»/«Админ»/«Директор» — отметка
 * добавляет ему работу, а не меняет должность (раунд 1).
 */
function roleCaption(user) {
  if (!user) return '';
  if (user.is_super) return 'Супер-админ';
  if (LEAD_ROLES.includes(user.role)) return ROLE_LABELS[user.role];
  if (user.is_ms) return 'Менеджер сопровождения';
  if (user.is_sales) return 'Менеджер продаж';
  return ROLE_LABELS[user.role] ?? user.role ?? '';
}

/** Выход переспрашивает: промах пальцем стоил бы сессии и набранного в формах */
async function askLogout() {
  const ok = await confirm({
    title: 'Выйти из системы?',
    message: 'Несохранённые правки в открытых формах будут потеряны.',
    confirmLabel: 'Выйти',
  });
  if (ok) useAuthStore.getState().logout();
}

/**
 * Пункт-пресет (адрес с `?…`, «К запуску») активен, когда путь и все его
 * параметры совпали с адресом. NavLink сравнивает только путь — горели бы оба
 * пункта списка заказов сразу (и оба с `aria-current`), поэтому активность
 * считается здесь, а ссылка — обычный `Link`
 */
function presetMatches(to, loc) {
  const at = to.indexOf('?');
  if (at < 0 || loc.pathname !== to.slice(0, at)) return false;
  const here = new URLSearchParams(loc.search);
  return [...new URLSearchParams(to.slice(at))].every(([k, v]) => here.get(k) === v);
}

/**
 * Переход в другую оболочку грузит страницу заново, и правка последней секунды не успевает уйти:
 * сначала сохраняем. Не сохранилось — об уходе спросит браузер. Клик с клавишей (новая вкладка) не трогаем.
 */
async function leaveShell(e, to) {
  const { saveState, flush } = useSalesStore.getState();
  if (!['dirty', 'saving'].includes(saveState) || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  await flush();
  window.location.assign(to);
}

/**
 * Меню раздела: разделы, «Производство», тема, замечания, профиль и выход. Любой переход закрывает
 * его на телефоне; на компьютере сворачивается до значков — подписи тогда в подсказках.
 */
export function OrderSidebar({ user, open, onClose, folded, onFold, notes, onNotes }) {
  // Ловушка фокуса только пока меню открыто поверх страницы
  const trapRef = useFocusTrap(open, onClose);
  const { start: startNewOrder, busy } = useNewOrder();
  const { theme, toggleTheme } = useTheme();
  const loc = useLocation();
  const total = useSalesStore((s) => s.list.length);
  const waiting = useSalesStore((s) => s.list.filter((o) => o.status === 'ready_to_launch').length);
  const counts = { '/sales': total, [LAUNCH_QUEUE_PATH]: waiting };
  const groups = navFor(user);
  const preset = groups.flatMap((g) => g.items).find((i) => i.to?.includes('?') && presetMatches(i.to, loc));
  // Как NavLink без `end`: путь пункта или вложенный; пресет перекрывает обычный пункт
  const isActive = (n) => (n.to?.includes('?')
    ? n === preset
    : !preset && (loc.pathname === n.to || loc.pathname.startsWith(`${n.to}/`)));
  const name = user?.name || user?.email || '';
  const tip = (label) => (folded ? label : undefined);
  const foldLabel = folded ? 'Развернуть меню' : 'Свернуть меню';

  return (
    <aside ref={trapRef} id="order-menu" className={`${shell.side} ${styles.side} ${open ? shell.open : ''}`} aria-label="Меню">
      <div className={`${shell.sideHead} ${styles.head}`}>
        <Link to="/" onClick={onClose} className={shell.brand} aria-label="На главную">
          <span className={`${shell.logo} ${styles.logo}`} />
        </Link>
        <button type="button" className={styles.fold} aria-label={foldLabel} title={foldLabel} aria-expanded={!folded} onClick={onFold}>
          <Icon name="sidebar" />
        </button>
        <button type="button" className={`${shell.iconBtn} ${shell.close}`} aria-label="Закрыть меню" onClick={onClose}>
          <Icon name="x" />
        </button>
      </div>

      <nav aria-label="Разделы">
        {groups.map((g, i) => (
          <div key={g.title} className={styles.nav}>
            {i > 0 && (
              <>
                <div className={shell.sep} />
                <div className={`${styles.navLabel} ${styles.label}`}>{g.title}</div>
              </>
            )}
            {g.items.map((n) => (n.action === NEW_ORDER ? (
              /* «Новый заказ» — действие: свой пустой черновик либо новый заказ */
              <button key={n.action} type="button" className={`${shell.item} ${styles.item}`} title={tip(n.label)} disabled={busy} onClick={() => { onClose(); startNewOrder(); }}>
                <Icon name={n.icon} /><span className={styles.label}>{n.label}</span>
              </button>
            ) : (
              <Link key={n.to} to={n.to} reloadDocument={n.reload} onClick={(e) => { onClose(); if (n.reload) void leaveShell(e, n.to); }} aria-current={isActive(n) ? 'page' : undefined} className={`${shell.item} ${styles.item}`} title={tip(n.label)}>
                <Icon name={n.icon} /><span className={styles.label}>{n.label}</span>
                {counts[n.to] > 0 && <span className={styles.count} aria-hidden="true">{counts[n.to]}</span>}
              </Link>
            )))}
          </div>
        ))}
      </nav>

      <div className={shell.sep} />
      {/* Помнит ли выбор, решает `switchToProduction`: admin/director — да, продавец/МС/rop — один заход */}
      {PRODUCTION_OPEN && canUseSales(user) && (
        <button type="button" className={`${shell.item} ${styles.item}`} title="Перейти в раздел Производство" aria-label="Перейти в раздел Производство" onClick={() => switchToProduction('/', user)}>
          <Icon name="factory" /><span className={styles.label}>Производство</span>
        </button>
      )}
      <button type="button" role="switch" aria-checked={theme === 'dark'} className={`${shell.item} ${styles.item}`} title={tip('Тёмная тема')} onClick={toggleTheme}>
        <Icon name="moon" /><span className={styles.label}>Тёмная тема</span><span className={`${shell.track} ${styles.track}`} />
      </button>
      {canAnnotate(user?.role) && (
        <button type="button" role="switch" aria-checked={notes} className={`${shell.item} ${styles.item}`} title={tip('Замечания')} onClick={onNotes}>
          <Icon name="comment" /><span className={styles.label}>Замечания</span><span className={`${shell.track} ${styles.track}`} />
        </button>
      )}

      <div className={`${shell.user} ${styles.user}`}>
        <b aria-hidden="true" title={tip(name)}>{name.charAt(0).toUpperCase()}</b>
        <span className={styles.label}>{name}<small>{roleCaption(user)}</small></span>
        <button type="button" className={`${shell.iconBtn} ${styles.exit}`} aria-label="Выйти" title="Выйти" onClick={askLogout}>
          <Icon name="power" />
        </button>
      </div>
    </aside>
  );
}
