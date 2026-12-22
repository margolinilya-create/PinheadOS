import { useEffect, useState } from 'react';
import kit from '../../../ui/kit.module.css';
import { lastReturn } from '../../api/salesEvents';
import { dayMonth } from '../../payment/paymentText';
import { isFreshReturn } from './tzUiText';

/**
 * Кто, когда и почему вернул заказ в черновик. Журнал читается, только если
 * черновик уже отправляли (`sent_at`): у нового возврата быть не может.
 */
export default function ReturnBanner({ order }) {
  const key = order.status === 'draft' && order.sent_at && order.id ? `${order.id}|${order.sent_at}` : '';
  const [loaded, setLoaded] = useState({ key: '', note: null });

  useEffect(() => {
    if (!key) return undefined;
    let alive = true;
    lastReturn(order.id).then((note) => { if (alive) setLoaded({ key, note }); });
    return () => { alive = false; };
  }, [key, order.id]);

  const note = loaded.key === key ? loaded.note : null;
  if (!key || !isFreshReturn(note, order.sent_at)) return null;
  return (
    <p role="status" className={`${kit.note} ${kit.noteWarn}`}>
      Заказ вернул(а) {note.actorName} {dayMonth(note.at)}: «{note.reason}». Исправьте и&nbsp;отправьте снова
    </p>
  );
}
