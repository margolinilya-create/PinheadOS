import FileDrop from './FileDrop';
import { patchLoadedLabel } from './labelFiles';

const TEXTS = { lost: 'макет не добавлен', denied: 'Макет бирки не сохранён' };

/** Макет бирки: без него или отметки «Бланк» заказ не отправить в работу */
export default function LabelArt({ label, readOnly }) {
  const store = (path, orderId) => patchLoadedLabel(
    orderId, label.key, (l) => ({ ...l, preview_paths: [path, ...l.preview_paths.slice(1)].filter(Boolean) }), TEXTS,
  );
  return <FileDrop title="Макет бирки" icon="tag" path={label.preview_paths[0] ?? ''} readOnly={readOnly} onStored={store} />;
}
