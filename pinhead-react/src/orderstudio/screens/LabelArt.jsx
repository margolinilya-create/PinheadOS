import { toast } from '../../store/useToastStore';
import { useSalesStore } from '../store/useSalesStore';
import FileDrop from './FileDrop';

/** Пока файл грузился, бирку могли поправить или убрать — пишем в её свежую версию, по ключу */
function setFirstPreview(orderId, labelKey, path) {
  const { current, edit } = useSalesStore.getState();
  const itemKey = current?.id === orderId ? current.items.find((it) => it.labels.some((l) => l.key === labelKey))?.key : undefined;
  if (!itemKey) {
    toast.error('Бирку убрали, пока файл загружался, — макет не добавлен');
    return;
  }
  const next = (l) => ({ ...l, preview_paths: [path, ...l.preview_paths.slice(1)].filter(Boolean) });
  edit((o) => ({
    ...o,
    items: o.items.map((it) => (it.key === itemKey ? { ...it, labels: it.labels.map((l) => (l.key === labelKey ? next(l) : l)) } : it)),
  }));
  // Заказ отправляется или закрыт — стор правку не принял
  if (useSalesStore.getState().current === current) toast.error('Макет бирки не сохранён: заказ отправляется или закрыт для правок');
}

/** Макет бирки: без него или отметки «Бланк» заказ не отправить в работу */
export default function LabelArt({ label, readOnly }) {
  return (
    <FileDrop
      title="Макет бирки"
      icon="tag"
      path={label.preview_paths[0] ?? ''}
      readOnly={readOnly}
      onStored={(path, orderId) => setFirstPreview(orderId, label.key, path)}
    />
  );
}
