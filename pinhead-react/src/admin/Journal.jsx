import { lazy, useEffect, useState } from 'react';
import { ClientErrorsTab } from '../erp/screens/admin/ClientErrorsTab';
import SalesStaffJournal from '../orderstudio/admin/SalesStaffJournal';
import { fetchStaffEvents } from '../orderstudio/api/salesStaff';

const OldOrders = lazy(() => import('../components/auth/AdminPanel'));

/** «Журнал»: ошибки, кто менял доступ, заказы прежней версии. Экраны пока прежние */
export default function Journal({ part, people }) {
  if (part === 'errors') return <div><ClientErrorsTab /></div>;
  if (part === 'studio') return <div><OldOrders ordersOnly /></div>;
  return <AccessJournal people={people} />;
}

function AccessJournal({ people }) {
  const [events, setEvents] = useState(undefined);
  const load = () => { void fetchStaffEvents().then(setEvents); };
  useEffect(load, []);
  return <SalesStaffJournal open events={events} rows={people} onRetry={() => { setEvents(undefined); load(); }} />;
}
