import { historyText } from './flatEditorView';
import kit from '../../../ui/kit.module.css';
import styles from './FlatEditor.module.css';

/** Вкладка «История»: прежние версии геометрии, только чтение (К1) */
export default function FlatHistory({ flat }) {
  const list = [...(flat.history ?? [])].sort((a, b) => b.version - a.version);
  return (
    <section className={`${kit.card} ${kit.block}`} aria-labelledby="flat-history-head" id="flat-history" tabIndex={-1}>
      <h3 id="flat-history-head">История версий</h3>
      <p className={kit.muted}>{`Текущая — версия ${flat.version}. Прежние версии не меняются: по ним рисуются старые заказы`}</p>
      {list.length === 0 ? (
        <p className={kit.muted}>Прежних версий нет</p>
      ) : (
        <ul className={styles.history}>
          {list.map((e) => <li key={e.version}>{historyText(e)}</li>)}
        </ul>
      )}
    </section>
  );
}
