import { toast } from '../../../store/useToastStore';
import ui from '../../../ui/theme.module.css';
import InHead from '../headSave';
import { SAVABLE } from './rulesForm';
import styles from '../admin.module.css';

/**
 * Сохранение вкладки справочника (в шапке страницы): кнопка, называющая
 * результат («Сохранить упаковку»), и строка состояния. Закрыта без правок,
 * с ошибкой в полях и пока справочник не прочитан из базы (запасной путь,
 * конфликт). Когда правки нет вовсе — на телефоне, — её нет.
 */
export default function SaveBar({ editor, label, done, invalid = false, readOnly = false }) {
  if (readOnly) return null;
  const disabled = invalid || !editor.dirty || !SAVABLE.includes(editor.state);
  const save = async () => {
    if (await editor.save()) toast.success(done);
  };
  let status = '';
  if (editor.state === 'saving') status = 'Сохраняю…';
  else if (invalid) status = 'Исправьте поля, отмеченные ниже';
  else if (editor.dirty && SAVABLE.includes(editor.state)) status = 'Есть несохранённые правки';
  return (
    <InHead>
      <div className={`${styles.row} ${styles.end}`} data-unsaved={editor.dirty ? '' : undefined}>
        {status && <span className={styles.status} role="status">{status}</span>}
        <button type="button" className={`${ui.btn} ${ui.primary}`} onClick={save} disabled={disabled}>{label}</button>
      </div>
    </InHead>
  );
}
