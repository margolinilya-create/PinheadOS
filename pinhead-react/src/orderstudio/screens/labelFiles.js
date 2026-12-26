import { toast } from '../../store/useToastStore';
import { useSalesStore } from '../store/useSalesStore';

/**
 * Файл бирки → её свежая версия, по ключу: пока файл грузился, бирку могли поправить или убрать.
 * `what` — подписи отказов: «макет», «Макет бирки».
 */
export function patchLoadedLabel(orderId, labelKey, change, what) {
  const { current, edit } = useSalesStore.getState();
  const itemKey = current?.id === orderId ? current.items.find((it) => it.labels.some((l) => l.key === labelKey))?.key : undefined;
  if (!itemKey) {
    toast.error(`Бирку убрали, пока файл загружался, — ${what.lost}`);
    return;
  }
  edit((o) => ({
    ...o,
    items: o.items.map((it) => (it.key === itemKey ? { ...it, labels: it.labels.map((l) => (l.key === labelKey ? change(l) : l)) } : it)),
  }));
  // Заказ отправляется или закрыт — стор правку не принял
  if (useSalesStore.getState().current === current) toast.error(`${what.denied}: заказ отправляется или закрыт для правок`);
}
