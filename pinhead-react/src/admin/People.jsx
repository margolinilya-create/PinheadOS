import { useState } from 'react';
import { ROLE_LABELS } from '../data/roles';
import { EMPLOYEE_ROLE_LABELS } from '../erp/types';
import { inviteUrl } from '../erp/utils/invite';
import { useErpStore } from '../erp/store/useErpStore';
import { confirm } from '../store/useConfirmStore';
import { toast } from '../store/useToastStore';
import { Icon } from '../ui/Icon';
import { Empty } from '../ui/kit';
import kit from '../ui/kit.module.css';
import ui from '../ui/theme.module.css';
import { accessLabel, dayLabel, filterPeople, inviteEnd, inviteName, isBlind, isWaiting, matches, peopleFilters, personFlag, roleLabel } from './accessModel';
import { copyText } from './copyText';
import styles from './Admin.module.css';

/** Вкладка «Люди»: кто работает, что видит и кого ещё ждём */
export function People({ people, departments, canLaunch, canEdit, onOpen, onDecline }) {
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState('all');
  const filters = peopleFilters(people);
  // Последнего отключённого вернули — фильтр исчез, показываем действующих
  const filter = filters.some((f) => f.id === picked) ? picked : 'all';
  const waiting = people.filter((p) => isWaiting(p) && matches(query, p.name, p.email));
  const list = filterPeople(people, filter, query);

  return (
    <>
      <div className={styles.bar}>
        <div className={styles.search}>
          <Icon name="search" />
          <input className={kit.input} type="search" placeholder="Имя или почта" aria-label="Найти сотрудника" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <div className={`${kit.groups} ${styles.filters}`} role="group" aria-label="Кого показать">
          {filters.map((f) => (
            <button key={f.id} type="button" className={kit.group} aria-pressed={f.id === filter} onClick={() => setPicked(f.id)}>
              {f.label} <small>{f.count}</small>
            </button>
          ))}
        </div>
      </div>

      {waiting.length > 0 && (
        <section className={`${kit.card} ${styles.box} ${styles.waiting}`} aria-labelledby="admin-waiting">
          <h2 id="admin-waiting">Ждут подтверждения</h2>
          {waiting.map((p) => (
            <div key={p.id} className={styles.waitRow}>
              <span className={styles.who}><b>{p.name}</b><small>{p.email}</small></span>
              {canEdit ? (
                <span className={styles.answers}>
                  <button type="button" className={ui.btn} aria-label={`Отклонить: ${p.name}`} onClick={() => onDecline(p)}>Отклонить</button>
                  <button type="button" className={`${ui.btn} ${ui.primary}`} aria-label={`Открыть доступ: ${p.name}`} onClick={() => onOpen(p.id)}>Открыть доступ</button>
                </span>
              ) : <span className={kit.muted}>Доступ открывает администратор</span>}
            </div>
          ))}
        </section>
      )}

      {list.length > 0 ? (
        <div className={`${kit.card} ${styles.list}`}>
          <div className={styles.cols} aria-hidden="true"><span>Сотрудник</span><span>Доступ</span><span>Цех и&nbsp;должность</span></div>
          <ul>
            {list.map((p) => (
              <li key={p.id}><PersonRow person={p} departments={departments} flag={personFlag(p, canLaunch)} onOpen={() => onOpen(p.id)} /></li>
            ))}
          </ul>
        </div>
      ) : !(waiting.length > 0 && query) && (
        <div className={kit.card}><Empty title="Никого не нашли" text="Измените поиск или выберите другой список." /></div>
      )}

      {filter === 'all' && <Invites query={query} />}
    </>
  );
}

function PersonRow({ person: p, departments, flag, onOpen }) {
  const place = departments.find((d) => d.id === p.dept)?.name;
  const job = p.er && p.er !== 'pending' ? EMPLOYEE_ROLE_LABELS[p.er] : '';
  return (
    <button type="button" className={`${styles.row} ${p.active ? '' : styles.off}`} onClick={onOpen}>
      <span className={styles.who}>
        <b>{p.name}{p.me && <span className={kit.muted}> это вы</span>}</b>
        {p.email && <small>{p.email}</small>}
      </span>
      <span className={`${styles.two} ${styles.access}`}>
        {!p.nologin && roleLabel(p)}
        {!p.nologin && p.active && !isBlind(p) && <small>{accessLabel(p)}</small>}
      </span>
      <span className={`${styles.two} ${styles.job}`}>{place || job}{place && job && <small>{job}</small>}</span>
      <span className={styles.flag}>{flag && <span className={`${ui.badge} ${flag.warn ? ui.warn : ''}`}>{flag.text}</span>}</span>
      <Icon name="chevronRight" />
    </button>
  );
}

function Invites({ query }) {
  const invites = useErpStore((s) => s.invites);
  const [showPast, setShowPast] = useState(false);
  const [now] = useState(() => Date.now());
  const found = invites.filter((i) => matches(query, inviteName(i), i.email));
  const live = found.filter((i) => !inviteEnd(i, now));
  const past = found.filter((i) => inviteEnd(i, now));
  if (!found.length) return null;

  const copy = (i) => copyText(
    inviteUrl(i.code),
    () => toast.success('Ссылка скопирована'),
    () => toast.error('Браузер не\u00a0дал скопировать. Создайте новую ссылку: там её можно выделить'),
  );
  const revoke = async (i) => {
    const ok = await confirm({
      title: 'Отозвать ссылку?',
      message: `${inviteName(i)}: по этой ссылке больше нельзя будет зарегистрироваться.`,
      confirmLabel: 'Отозвать',
      variant: 'danger',
    });
    if (ok && await useErpStore.getState().revokeInvite(i.code)) toast.success('Ссылка отозвана');
  };
  const row = (i) => {
    const end = inviteEnd(i, now);
    const name = inviteName(i);
    return (
      <div key={i.code} className={styles.invite}>
        <span className={styles.who}>
          <b>{name}</b>
          <small>{[ROLE_LABELS[i.profile_role] ?? i.profile_role, i.email !== name && i.email].filter(Boolean).join(', ')}</small>
        </span>
        <span className={styles.till}>{end || `Ссылка до\u00a0${dayLabel(i.expires_at)}`}</span>
        {!end && (
          <span className={styles.icons}>
            <button type="button" className={kit.iconBtn} aria-label={`Скопировать ссылку: ${name}`} title="Скопировать ссылку" onClick={() => copy(i)}><Icon name="copy" /></button>
            <button type="button" className={kit.iconBtn} aria-label={`Отозвать ссылку: ${name}`} title="Отозвать ссылку" onClick={() => revoke(i)}><Icon name="x" /></button>
          </span>
        )}
      </div>
    );
  };

  return (
    <section className={`${kit.card} ${styles.box}`} aria-labelledby="admin-invites">
      <h2 id="admin-invites">{live.length ? 'Ждут регистрации' : 'Приглашения'}</h2>
      {live.map(row)}
      {past.length > 0 && (
        <button type="button" className={styles.past} aria-expanded={showPast} onClick={() => setShowPast(!showPast)}>
          {showPast ? 'Скрыть прошлые' : `Показать прошлые, ${past.length}`}<Icon name={showPast ? 'chevronUp' : 'chevronDown'} />
        </button>
      )}
      {showPast && past.map(row)}
    </section>
  );
}
