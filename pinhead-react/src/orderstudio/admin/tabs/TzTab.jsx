import { useCatalogEditor } from '../useCatalogEditor';
import CatalogNotice from '../CatalogNotice';
import SaveBar from './SaveBar';
import { footerOf, withFooter, FOOTER_MAX, canEdit } from './rulesForm';
import kit from '../../../ui/kit.module.css';

const NAME = 'Подвал ТЗ';

/**
 * Вкладка «Подвал ТЗ» (веха 4, задача 5): текст под позициями технического
 * задания (`app_config.tzSettings.footerText`, `catalog_put`). По умолчанию —
 * «Допуск по размещению нанесения — до 2 см» (сид миграции G).
 */
export default function TzTab({ readOnly }) {
  const editor = useCatalogEditor('app_config', 'tzSettings');
  const editable = canEdit(editor, readOnly);
  const text = footerOf(editor.value);
  const over = text.length > FOOTER_MAX;

  return (
    <section className={`${kit.card} ${kit.block}`} aria-labelledby="tz-footer-head">
      <h2 id="tz-footer-head">Подвал ТЗ</h2>
      <CatalogNotice editor={editor} name={NAME} />
      {editor.state !== 'loading' && (
        <>
          <label className={kit.field}>
            Текст подвала
            <textarea
              className={kit.input}
              rows={4}
              value={text}
              maxLength={FOOTER_MAX}
              disabled={!editable}
              aria-describedby="tz-footer-hint"
              onChange={(e) => editor.setValue((prev) => withFooter(prev, e.target.value))}
            />
          </label>
          <p id="tz-footer-hint" className={kit.muted}>
            Печатается внизу каждой страницы ТЗ, в&nbsp;три строки; что&nbsp;не&nbsp;влезет, уйдёт на&nbsp;страницу «Продолжение». До {FOOTER_MAX.toLocaleString('ru-RU')} знаков, сейчас {text.length.toLocaleString('ru-RU')}.
          </p>
        </>
      )}
      <SaveBar
        editor={editor}
        label="Сохранить подвал ТЗ"
        done="Подвал ТЗ сохранён"
        invalid={over}
        readOnly={readOnly}
      />
    </section>
  );
}
