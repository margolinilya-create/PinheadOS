import { handlePossibleUpdate } from '../../../lib/appUpdate';
import { typograph } from '../../../utils/typograph';
import { kpDocument, kpFileName } from '../kp/kpDocument';
import PdfDialog from './PdfDialog';

export const MSG_KP_FAILED = 'КП не\u00a0собралось. Обновите страницу и\u00a0повторите';

/** Отказ, понятный человеку (знаки вне шрифта), — его текстом; прочее — общий */
const errorText = (e) => {
  console.error('КП', e);
  handlePossibleUpdate(e);
  return e?.kp ? `КП не\u00a0собрано: ${e.message}` : MSG_KP_FAILED;
};

/** КП перед скачиванием: тот самый PDF, который уйдет клиенту. Движок грузится при открытии, в заказ ничего не пишется */
export default function KpDialog({ order, price, catalogs, today, onClose }) {
  const build = async () => {
    const [pdf, mock] = await Promise.all([import('../pdf/kpPdf'), import('../kp/kpMockups')]);
    return pdf.buildKpPdf(kpDocument(order, price, today, catalogs.extrasCatalog, catalogs.labelLibrary), { mockup: mock.kpMockupLoader(order, catalogs) });
  };
  return (
    <PdfDialog
      title="Коммерческое предложение"
      sub={typograph([order.customer.trim(), order.number].filter(Boolean).join(', '))}
      docKey="kp"
      build={build}
      errorText={errorText}
      busyText="Собираем КП…"
      fileName={kpFileName(order.number)}
      onClose={onClose}
    />
  );
}
