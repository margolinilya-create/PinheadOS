import { lazy, Suspense } from 'react';
import ErrorBoundary from '../../components/shared/ErrorBoundary';
import { Dialog } from '../../ui/Drawer';
import kit from '../../ui/kit.module.css';
import { closeNewOrder, useNewOrderDialog } from './newOrder';

const NewOrderDialog = lazy(() => import('./NewOrderDialog'));

/** Место окна «Новый заказ» в оболочке раздела: открывают его и список, и меню */
export function NewOrderHost() {
  const open = useNewOrderDialog((s) => s.open);
  if (!open) return null;
  return (
    <ErrorBoundary
      onLater={closeNewOrder}
      wrap={(notice) => <Dialog title="Новый заказ" onClose={closeNewOrder}>{notice}</Dialog>}
      fallback={(
        <Dialog title="Новый заказ" onClose={closeNewOrder}>
          <p className={`${kit.note} ${kit.noteErr}`} role="alert">Окно не&nbsp;открылось. Обновите страницу</p>
        </Dialog>
      )}
    >
      <Suspense fallback={null}><NewOrderDialog onClose={closeNewOrder} /></Suspense>
    </ErrorBoundary>
  );
}
