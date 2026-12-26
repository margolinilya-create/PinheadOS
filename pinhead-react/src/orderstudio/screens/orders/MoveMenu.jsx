import { Link } from 'react-router-dom';
import { Icon } from '../../../ui/Icon';
import kit from '../../../ui/kit.module.css';
import { useMenu } from '../../../ui/useMenu';
import { STAGES } from '../salesListFilter';
import styles from './Orders.module.css';

const stageLabel = (key) => STAGES.find((s) => s.key === key).label;

/** «…» карточки: перенос заказа на другую стадию. Пункты — `orderMoves`, пустого меню нет */
export function MoveMenu({ number, moves, onRun }) {
  const { open, setOpen, rootRef } = useMenu();
  const pick = (run) => {
    setOpen(false);
    rootRef.current.querySelector('[aria-haspopup]').focus();
    onRun(run);
  };
  return (
    <div ref={rootRef} className={styles.move}>
      <button type="button" className={kit.iconBtn} aria-label={`Перенести ${number}`} title="Перенести" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon name="more" />
      </button>
      {open && (
        <div className={styles.moveMenu} role="menu" aria-label="Перенести в">
          <span className={styles.moveTitle} aria-hidden="true">Перенести в</span>
          {moves.map((m) => {
            const inner = <><span className={styles.dot} data-stage={m.to} /><span>{stageLabel(m.to)}<small>{m.note}</small></span></>;
            return m.path
              ? <Link key={m.to} role="menuitem" to={m.path}>{inner}</Link>
              : <button key={m.to} type="button" role="menuitem" onClick={() => pick(m.run)}>{inner}</button>;
          })}
        </div>
      )}
    </div>
  );
}
