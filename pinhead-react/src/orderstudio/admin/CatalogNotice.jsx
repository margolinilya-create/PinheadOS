import kit from '../../ui/kit.module.css';
import ui from '../../ui/theme.module.css';
import { catalogConflictText, CATALOG_FALLBACK_TEXT } from './useCatalogEditor';
import styles from './admin.module.css';

/**
 * Состояние редактора справочника над вкладкой (`useCatalogEditor`): конфликт
 * записи и запасной путь — с кнопкой загрузки свежей версии. Остальные
 * состояния вкладка показывает сама (кнопка сохранения называет результат).
 *
 * `name` — имя справочника в тексте конфликта («Поставщики и палитры»).
 */
export default function CatalogNotice({ editor, name }) {
  if (editor.state === 'conflict') {
    return (
      <div className={`${kit.note} ${kit.noteWarn} ${styles.notice}`} role="alert">
        <p>{catalogConflictText(name)}</p>
        <button type="button" className={ui.btn} onClick={editor.reload}>Загрузить свежую версию</button>
      </div>
    );
  }
  if (editor.state === 'fallback') {
    return (
      <div className={`${kit.note} ${kit.noteWarn} ${styles.notice}`} role="status">
        <p>{CATALOG_FALLBACK_TEXT}</p>
        <button type="button" className={ui.btn} onClick={editor.reload}>Загрузить снова</button>
      </div>
    );
  }
  if (editor.state === 'loading') {
    return <p className={kit.muted} role="status">Загрузка справочника…</p>;
  }
  return null;
}
