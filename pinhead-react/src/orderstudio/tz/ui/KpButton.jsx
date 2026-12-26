import { lazy, Suspense, useId, useState } from 'react';
import ErrorBoundary from '../../../components/shared/ErrorBoundary';
import { toast } from '../../../store/useToastStore';
import { Dialog } from '../../../ui/Drawer';
import kit from '../../../ui/kit.module.css';
import ui from '../../../ui/theme.module.css';

const KpDialog = lazy(() => import('./KpDialog'));

export const MSG_KP_EMPTY = 'Добавьте изделие: КП собирается по\u00a0изделиям заказа';
export const MSG_KP_CATALOGS = 'Справочники ещё не\u00a0загрузились. Повторите через пару секунд или обновите страницу';

/** «Скачать КП»: сначала окно с самим документом, скачивание — в нем */
export default function KpButton({ order, price, catalogs, today }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const empty = order.items.length === 0 || !price;
  const run = () => {
    if (empty) toast.warning(MSG_KP_EMPTY);
    // Без справочников обработки ушли бы клиенту кодами вместо названий
    else if (!catalogs) toast.warning(MSG_KP_CATALOGS);
    else setOpen(true);
  };
  return (
    <>
      <button
        type="button"
        className={ui.btn}
        aria-disabled={empty ? 'true' : undefined}
        aria-describedby={empty ? id : undefined}
        title={empty ? MSG_KP_EMPTY : undefined}
        onClick={run}
      >
        Скачать КП
      </button>
      {empty && <span id={id} className={kit.srOnly}>{MSG_KP_EMPTY}</span>}
      {open && !empty && catalogs && (
        <ErrorBoundary
          onLater={close}
          wrap={(notice) => <Dialog title="Коммерческое предложение" onClose={close}>{notice}</Dialog>}
          fallback={(
            <Dialog title="Коммерческое предложение" onClose={close}>
              <p className={`${kit.note} ${kit.noteErr}`} role="alert">Окно не&nbsp;открылось. Обновите страницу</p>
            </Dialog>
          )}
        >
          <Suspense fallback={null}>
            <KpDialog order={order} price={price} catalogs={catalogs} today={today} onClose={close} />
          </Suspense>
        </ErrorBoundary>
      )}
    </>
  );
}
