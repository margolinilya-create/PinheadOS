import { useId, useState } from 'react';
import { handlePossibleUpdate } from '../../../lib/appUpdate';
import { toast } from '../../../store/useToastStore';
import kit from '../../../ui/kit.module.css';
import ui from '../../../ui/theme.module.css';
import { saveBlob } from '../../../utils/saveBlob';

export const MSG_KP_EMPTY = 'Добавьте изделие: КП собирается по\u00a0изделиям заказа';
export const MSG_KP_CATALOGS = 'Справочники ещё не\u00a0загрузились. Повторите через пару секунд или обновите страницу';
export const MSG_KP_FAILED = 'КП не\u00a0собралось. Обновите страницу и\u00a0повторите';

/**
 * «Скачать КП»: PDF для клиента с мокапами, нанесениями, ценами и сроком.
 * Движок грузится по клику, в заказ ничего не пишется.
 */
export default function KpButton({ order, price, catalogs, today }) {
  const id = useId();
  const [busy, setBusy] = useState(false);
  const empty = order.items.length === 0 || !price;
  const run = async () => {
    if (empty) {
      toast.warning(MSG_KP_EMPTY);
      return;
    }
    // Без справочников обработки ушли бы клиенту кодами вместо названий
    if (!catalogs) {
      toast.warning(MSG_KP_CATALOGS);
      return;
    }
    setBusy(true);
    try {
      const [doc, pdf, mock] = await Promise.all([import('../kp/kpDocument'), import('../pdf/kpPdf'), import('../kp/kpMockups')]);
      const blob = await pdf.buildKpPdf(doc.kpDocument(order, price, today, catalogs.extrasCatalog, catalogs.labelLibrary), { mockup: mock.kpMockupLoader(order, catalogs) });
      saveBlob(blob, doc.kpFileName(order.number));
    } catch (e) {
      console.error('Скачать КП', e);
      // Отказ, понятный человеку (знаки вне шрифта), — его текстом; прочее — общий
      if (!handlePossibleUpdate(e)) toast.error(e?.kp ? `КП не\u00a0собрано: ${e.message}` : MSG_KP_FAILED);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <button
        type="button"
        className={ui.btn}
        aria-disabled={empty ? 'true' : undefined}
        aria-describedby={empty ? id : undefined}
        title={empty ? MSG_KP_EMPTY : undefined}
        disabled={busy}
        onClick={run}
      >
        {busy ? 'Собираю КП…' : 'Скачать КП'}
      </button>
      {empty && <span id={id} className={kit.srOnly}>{MSG_KP_EMPTY}</span>}
    </>
  );
}
