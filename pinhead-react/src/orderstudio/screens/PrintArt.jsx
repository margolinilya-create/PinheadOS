import { toast } from '../../store/useToastStore';
import { useSalesStore } from '../store/useSalesStore';
import FileDrop from './FileDrop';

/**
 * Пишем в свежую версию нанесения по ключу: пока файл грузился, его могли убрать.
 * Раскладка другого силуэта хранит размеры прежнего файла, поэтому уходит вместе с ним.
 */
function setArtwork(orderId, printKey, path) {
  const { current, edit } = useSalesStore.getState();
  if (current?.id !== orderId || !current.items.some((it) => it.prints.some((p) => p.key === printKey))) {
    toast.error('Нанесение убрали, пока файл загружался, — макет не добавлен');
    return;
  }
  edit((o) => ({
    ...o,
    items: o.items.map((it) => (it.prints.some((p) => p.key === printKey)
      ? { ...it, prints: it.prints.map((p) => (p.key === printKey ? { ...p, artwork_path: path, layout: null } : p)) }
      : it)),
  }));
  if (useSalesStore.getState().current === current) toast.error('Файл макета не сохранён: заказ отправляется или закрыт для правок');
}

/** Файл нанесения, которое задают строкой: рукав, капюшон, штанина. Без файла заказ не отправить в работу */
export default function PrintArt({ print, readOnly }) {
  return (
    <FileDrop
      title="Файл макета"
      kind="logo"
      icon="printer"
      path={print.artwork_path}
      readOnly={readOnly}
      onStored={(path, orderId) => setArtwork(orderId, print.key, path)}
    />
  );
}
