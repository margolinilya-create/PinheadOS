import { useCallback, useEffect, useState } from 'react';
import { fetchStaffEvents } from '../../orderstudio/api/salesStaff';
import { toast } from '../../store/useToastStore';
import { Icon } from '../../ui/Icon';
import { PageSkeleton } from '../../ui/kit';
import ui from '../../ui/theme.module.css';
import { LoadError } from '../production/shared';
import { useVisiblePart } from '../../hooks/useVisiblePart';
import { Errors } from './Errors';
import { fetchErrors, fetchOldOrders } from './journalApi';
import { OldOrders } from './OldOrders';
import { SalesMarks } from './SalesMarks';
import styles from './Journal.module.css';

const PARTS = {
  errors: { load: fetchErrors, failed: 'Не удалось загрузить ошибки' },
  access: { load: fetchStaffEvents, failed: 'Не удалось загрузить отметки' },
  studio: { load: fetchOldOrders, failed: 'Не удалось загрузить старые заказы' },
};

/** «Журнал»: только просмотр. Прочитанное остаётся на экране, пока едет свежее и если оно не приехало */
export default function Journal({ part, nav, people, peopleFailed, reloadPeople, onOpen }) {
  // Нет ключа — грузится, null — не загрузилось
  const [rows, setRows] = useState({});
  const [busy, setBusy] = useState(false);
  const bar = useVisiblePart(part);
  const list = rows[part];

  const load = useCallback(() => PARTS[part].load().then((next) => {
    setRows((old) => ({ ...old, [part]: next ?? old[part] ?? null }));
    return Boolean(next);
  }), [part]);
  useEffect(() => { void load(); }, [load]);

  const refresh = async () => {
    if (busy) return;
    setBusy(true);
    const ok = await load();
    setBusy(false);
    if (ok) toast.success('Обновлено');
  };
  const retry = () => {
    setRows((old) => ({ ...old, [part]: undefined }));
    void load();
  };

  const content = () => {
    if (list === null) return <LoadError title={PARTS[part].failed} onRetry={retry} />;
    if (!list) return <PageSkeleton />;
    if (part === 'errors') return <Errors rows={list} />;
    if (part === 'studio') return <OldOrders orders={list} />;
    // Имена — из списка людей; ошибкам и старым заказам он не нужен
    if (peopleFailed) return <LoadError title="Список сотрудников не загрузился" onRetry={reloadPeople} />;
    if (!people) return <PageSkeleton />;
    return <SalesMarks events={list} people={people} onOpen={onOpen} />;
  };

  return (
    <>
      <div ref={bar} className={styles.bar}>
        {nav}
        <button type="button" className={`${ui.btn} ${ui.sm} ${styles.refresh}`} aria-label="Обновить" title="Обновить" aria-disabled={busy || undefined} onClick={refresh}>
          <Icon name="refresh" /><span>Обновить</span>
        </button>
      </div>
      {content()}
    </>
  );
}
