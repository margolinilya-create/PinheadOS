import { useState } from 'react';
import { toast } from '../../store/useToastStore';
import { Drawer } from '../../ui/Drawer';
import { Icon } from '../../ui/Icon';
import ui from '../../ui/theme.module.css';
import { pluralize } from '../../utils/i18n';
import { typograph } from '../../utils/typograph';
import { copyText } from '../copyText';
import { browserOf, errorText, screenOf, sourceLabel, whenOf } from './journalModel';
import styles from './Journal.module.css';

const FIRST = 5;

/** Все случаи одной ошибки; раскрытый — тот, что уйдёт разработчику */
export function ErrorPanel({ group, onClose }) {
  const { cases } = group;
  const [openId, setOpenId] = useState(cases[0].id);
  const [all, setAll] = useState(false);
  const last = whenOf(cases[0].created_at);
  const copy = () => copyText(
    errorText(cases.find((c) => c.id === openId) ?? cases[0]),
    () => toast.success('Скопировано'),
    () => toast.error('Не удалось скопировать. Выделите текст и скопируйте вручную'),
  );

  return (
    <Drawer
      narrow
      title={sourceLabel(group.source)}
      sub={`${cases.length}\u00a0${pluralize(cases.length, 'раз', 'раза', 'раз')}, последний: ${last[0].toLowerCase()}${last.slice(1)}`}
      onClose={onClose}
      foot={<button type="button" className={`${ui.btn} ${ui.primary} ${styles.copy}`} onClick={copy}><Icon name="copy" />Скопировать для&nbsp;разработчика</button>}
    >
      <p className={styles.message}>{typograph(group.message)}</p>
      <h3 className={styles.casesTitle}>Когда и&nbsp;у&nbsp;кого</h3>
      <ul className={styles.cases}>
        {(all ? cases : cases.slice(0, FIRST)).map((c) => {
          const open = c.id === openId;
          return (
            <li key={c.id}>
              <button type="button" className={styles.case} aria-expanded={open} onClick={() => setOpenId(open ? null : c.id)}>
                <span><b>{c.profile?.name || 'Без профиля'}</b><small>{whenOf(c.created_at)}</small></span>
                <Icon name={open ? 'chevronUp' : 'chevronDown'} />
              </button>
              {open && <Details item={c} />}
            </li>
          );
        })}
      </ul>
      {!all && cases.length > FIRST && <button type="button" className={`${ui.btn} ${ui.sm}`} onClick={() => setAll(true)}>Показать все: {cases.length}</button>}
    </Drawer>
  );
}

function Details({ item }) {
  const browser = item.user_agent && browserOf(item.user_agent);
  return (
    <dl className={styles.details}>
      {item.url && <div><dt>Экран</dt><dd>{screenOf(item.url)}</dd></div>}
      {item.user_agent && <div><dt>Браузер</dt><dd>{browser}<small>{item.user_agent}</small></dd></div>}
      {item.release && <div><dt>Сборка</dt><dd>{item.release}</dd></div>}
      {item.stack && <div><dt>Технический текст</dt><dd><pre>{item.stack}</pre></dd></div>}
    </dl>
  );
}
