import { lazy, Suspense, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useErpAccess } from '../erp/store/useErpAccess';
import { useErpStore } from '../erp/store/useErpStore';
import { hasLegacySubcontracts } from '../erp/utils/outsourcing';
import { onTabKeys } from '../orderstudio/admin/tabKeys';
import { Icon } from '../ui/Icon';
import { Empty, PageHead, PageSkeleton } from '../ui/kit';
import kit from '../ui/kit.module.css';
import ui from '../ui/theme.module.css';
import { AddPanel } from './AddPanel';
import { resolveTab, visibleSections } from './adminTabs';
import { People } from './People';
import { PersonPanel } from './PersonPanel';
import { Rights } from './Rights';
import { launchCheck } from './rightsModel';
import { closeAccess } from './savePerson';
import { usePeople } from './usePeople';
import styles from './Admin.module.css';

const Production = lazy(() => import('./production/Production'));
const Journal = lazy(() => import('./Journal'));

/** «Сотрудники и доступ» (`/admin`): люди, права должностей, настройки производства и журнал. Вкладка — в адресе */
export default function Admin() {
  const [params, setParams] = useSearchParams();
  const access = useErpAccess();
  const hasLegacy = useErpStore((s) => hasLegacySubcontracts(s.subcontracting));
  const matrix = useErpStore((s) => s.permissionMatrix);
  const booted = useErpStore((s) => s.bootstrapLoaded);
  const { people, departments, failed, reload, reloadStaff, forget, mark } = usePeople();
  // Открытая панель: id человека, 'new' — добавление
  const [panel, setPanel] = useState(null);

  const sections = visibleSections(access.can, hasLegacy);
  // Вкладка подряда появляется вместе с данными: по прямой ссылке ждём их, а не показываем «Людей»
  if (params.get('tab') === 'legacy' && !booted) return <PageSkeleton />;
  const current = resolveTab(sections, params.get('tab'));
  if (!current) return <div className={kit.card}><Empty title="Нет доступа" text="Права на эти настройки выдаёт администратор." /></div>;
  const { section, part } = current;
  const open = (id) => setParams({ tab: id }, { replace: true });
  const person = people?.find((p) => p.id === panel);
  const canLaunch = launchCheck(matrix);
  const canEdit = access.isAdmin;

  const nav = section.parts.length > 1 && (
    <div className={`${kit.groups} ${styles.filters}`} role="group" aria-label={section.label}>
      {section.parts.map((p) => <button key={p.id} type="button" className={kit.group} aria-pressed={p.id === part.id} onClick={() => open(p.id)}>{p.label}</button>)}
    </div>
  );

  const content = () => {
    if (section.id === 'production') return <Production part={part.id} nav={nav} />;
    if (part.id === 'errors' || part.id === 'studio') return <Journal part={part.id} />;
    if (failed) {
      return (
        <div className={kit.card}>
          <Empty alert title="Список сотрудников не загрузился" text="Проверьте связь и попробуйте ещё раз."><button type="button" className={ui.btn} onClick={reload}>Загрузить снова</button></Empty>
        </div>
      );
    }
    if (!people) return <PageSkeleton />;
    if (part.id === 'access') return <Journal part={part.id} people={people} />;
    if (section.id === 'rights') return <Rights people={people} canEdit={canEdit} onOpen={setPanel} />;
    return <People people={people} departments={departments} canLaunch={canLaunch} canEdit={canEdit} onOpen={setPanel} onDecline={closeAccess} />;
  };

  return (
    <>
      <PageHead title={<>Сотрудники и&nbsp;доступ</>}>
        {section.id === 'people' && people && (
          <button type="button" className={`${ui.btn} ${ui.primary} ${styles.add}`} onClick={() => setPanel('new')}><Icon name="plus" />Добавить сотрудника</button>
        )}
        <div className={styles.tabRow}>
          <div className={`${kit.seg} ${styles.tabs}`} role="tablist" aria-label="Разделы" onKeyDown={onTabKeys}>
            {sections.map((s) => (
              <button
                key={s.id} type="button" role="tab" id={`admin-tab-${s.id}`} aria-controls="admin-panel"
                aria-selected={s.id === section.id} tabIndex={s.id === section.id ? 0 : -1} onClick={() => open(s.parts[0].id)}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
      </PageHead>
      <div id="admin-panel" role="tabpanel" aria-labelledby={`admin-tab-${section.id}`} className={styles.panel}>
        {section.id !== 'production' && nav}
        <Suspense fallback={<PageSkeleton />}>{content()}</Suspense>
      </div>
      {panel === 'new' && people && (
        <AddPanel people={people} departments={departments} canLaunch={canLaunch} canEdit={canEdit} reloadStaff={reloadStaff} onClose={() => setPanel(null)} />
      )}
      {person && (
        <PersonPanel key={person.id} person={person} departments={departments} canLaunch={canLaunch} canEdit={canEdit} mark={mark} onDeleted={forget} onClose={() => setPanel(null)} />
      )}
    </>
  );
}
