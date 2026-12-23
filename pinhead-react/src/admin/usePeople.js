import { useEffect, useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useErpStore } from '../erp/store/useErpStore';
import { fetchSalesStaff } from '../orderstudio/api/salesStaff';
import { useAuthStore } from '../store/useAuthStore';
import { buildPeople } from './accessModel';

function loadErp() {
  const erp = useErpStore.getState();
  void erp.loadBootstrap();
  void erp.loadEmployees();
  void erp.loadPermissions();
  void erp.loadInvites();
}

/** Люди с отметками продаж, цеха и приглашения. `failed` — что-то не загрузилось, повтор — `reload` */
export function usePeople() {
  const meId = useAuthStore((s) => s.user?.id);
  const { employees, profiles, loaded, error, departments } = useErpStore(useShallow((s) => ({
    employees: s.employees, profiles: s.profilesList, loaded: s.employeesLoaded, error: s.employeesError, departments: s.departments,
  })));
  // undefined — грузится, null — не загрузилось
  const [staff, setStaff] = useState(undefined);

  // Отметки перечитываются после каждой записи: их пишет сервер, а новые профили заводит триггер
  const reloadStaff = async () => {
    const rows = await fetchSalesStaff();
    setStaff((old) => rows ?? old ?? null);
  };
  const reload = () => {
    loadErp();
    void reloadStaff();
  };
  useEffect(() => {
    loadErp();
    void fetchSalesStaff().then((rows) => setStaff(rows));
  }, []);

  const people = useMemo(
    () => (loaded && staff ? buildPeople({ profiles, employees, staff, meId }) : null),
    [profiles, employees, staff, meId, loaded],
  );
  return {
    people,
    departments,
    failed: !people && Boolean((error && !loaded) || staff === null),
    reload,
    reloadStaff,
    /** Удалённый исчезает сразу, не дожидаясь списка с сервера */
    forget: (id) => setStaff((rows) => rows?.filter((r) => r.id !== id)),
    mark: (id, patch) => setStaff((rows) => rows?.map((r) => (r.id === id ? { ...r, ...patch } : r))),
  };
}
