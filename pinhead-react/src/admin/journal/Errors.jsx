import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Icon } from '../../ui/Icon';
import { Empty } from '../../ui/kit';
import kit from '../../ui/kit.module.css';
import { pluralize } from '../../utils/i18n';
import { typograph } from '../../utils/typograph';
import admin from '../Admin.module.css';
import { ErrorPanel } from './ErrorPanel';
import { ERRORS_LIMIT } from './journalApi';
import { groupErrors, SOURCE_LABELS, sourceLabel, whenOf } from './journalModel';
import styles from './Journal.module.css';

const peopleText = (n) => (n ? `у\u00a0${n}\u00a0${pluralize(n, 'человека', 'человек', 'человек')}` : 'без\u00a0профиля');

/** Ошибки интерфейса: одинаковые собраны, подробности — в панели */
export function Errors({ rows }) {
  const [params, setParams] = useSearchParams();
  const [openKey, setOpenKey] = useState(null);
  if (!rows.length) return <div className={kit.card}><Empty title="Ошибок нет" text="Сюда попадают сбои экранов и отказы базы: когда, у кого и на каком экране." /></div>;

  const groups = groupErrors(rows);
  const count = (source) => groups.filter((g) => g.source === source).length;
  const sources = [...new Set([...Object.keys(SOURCE_LABELS), ...groups.map((g) => g.source)])].filter(count);
  const picked = sources.includes(params.get('kind')) ? params.get('kind') : '';
  const pick = (kind) => setParams(kind ? { tab: 'errors', kind } : { tab: 'errors' }, { replace: true });
  const opened = groups.find((g) => g.key === openKey);

  return (
    <>
      <div className={`${kit.groups} ${admin.filters}`} role="group" aria-label="Вид ошибки">
        {[['', 'Все', groups.length], ...sources.map((s) => [s, sourceLabel(s), count(s)])].map(([key, label, n]) => (
          <button key={key} type="button" className={kit.group} aria-pressed={key === picked} onClick={() => pick(key)}>{label} <small>{n}</small></button>
        ))}
      </div>
      <div className={`${kit.card} ${admin.list}`}>
        <div className={styles.cols} aria-hidden="true"><span>Что случилось</span><span>Сколько</span><span>Последний раз</span><span /></div>
        <ul>
          {groups.filter((g) => !picked || g.source === picked).map((g) => (
            <li key={g.key}>
              <button type="button" className={styles.error} onClick={() => setOpenKey(g.key)}>
                <span className={styles.what}><b>{typograph(g.message)}</b><small>{sourceLabel(g.source)}</small></span>
                <span className={styles.count}><b>{g.cases.length}&nbsp;{pluralize(g.cases.length, 'раз', 'раза', 'раз')}</b> <small>{peopleText(g.people)}</small></span>
                <span className={styles.when}>{whenOf(g.cases[0].created_at)}</span>
                <Icon name="chevronRight" />
              </button>
            </li>
          ))}
        </ul>
      </div>
      <p className={`${kit.muted} ${admin.foot}`}>
        Считаем по&nbsp;последним записям, не&nbsp;больше&nbsp;{ERRORS_LIMIT}. Пока человек не&nbsp;перезагрузил страницу, повторы не&nbsp;записываются,
        а&nbsp;разных ошибок&nbsp;— не&nbsp;больше&nbsp;20.
      </p>
      {opened && <ErrorPanel key={opened.key} group={opened} onClose={() => setOpenKey(null)} />}
    </>
  );
}
