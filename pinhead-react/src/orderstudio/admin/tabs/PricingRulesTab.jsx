import { useCatalogEditor } from '../useCatalogEditor';
import CatalogNotice from '../CatalogNotice';
import SaveBar from './SaveBar';
import {
  marginOf, marginError, prepOf, prepError, withPrep, parseNumberInput, canEdit,
} from './rulesForm';
import { SALES_PRINT_METHODS } from '../../model/types';
import { METHOD_LABELS } from '../../screens/labels';
import kit from '../../../ui/kit.module.css';
import styles from '../admin.module.css';
import rules from './RulesTabs.module.css';

const NAME = 'Правила цены';

/**
 * Вкладка «Правила цены» (веха 4, задача 5): порог маржи (`minMarginPct`,
 * процент; пусто — не предупреждать) и подготовка по технике нанесения
 * (`prepFees`, ₽ на заказ; пусто — 0). Пишутся ключи прайса через
 * `prices_patch`; расчёт заказа читает их в `rulesFromPrices`.
 */
export default function PricingRulesTab({ readOnly }) {
  const editor = useCatalogEditor('app_config', 'prices');
  const editable = canEdit(editor, readOnly);
  const margin = marginOf(editor.value);
  const prep = prepOf(editor.value);
  const mErr = marginError(margin);
  const pErr = Object.fromEntries(SALES_PRINT_METHODS.map((m) => [m, prepError(prep[m])]));
  const invalid = mErr !== '' || Object.values(pErr).some(Boolean);

  const setMargin = (raw) => {
    const v = parseNumberInput(raw);
    editor.setValue((prev) => ({ ...prev, minMarginPct: v === '' ? null : v }));
  };
  const setPrep = (m, raw) => {
    const v = parseNumberInput(raw);
    editor.setValue((prev) => ({ ...prev, prepFees: withPrep(prev, m, v) }));
  };

  return (
    <section className={styles.stack} aria-labelledby="pricing-rules-head">
      <h2 id="pricing-rules-head" className={kit.srOnly}>Правила цены</h2>
      <CatalogNotice editor={editor} name={NAME} />
      {editor.state !== 'loading' && (
        <fieldset className={kit.fieldset} disabled={!editable}>
          <legend className={kit.srOnly}>Правила цены</legend>
          <div className={`${kit.card} ${kit.block}`}>
            <h3>Маржа</h3>
            <label className={`${kit.field} ${rules.marginField}`}>
              Предупреждать, если маржа ниже, %
              <input
                className={kit.input}
                type="number"
                min="0"
                max="100"
                step="0.1"
                inputMode="decimal"
                value={margin}
                placeholder="не предупреждать"
                aria-invalid={mErr ? 'true' : undefined}
                aria-describedby={mErr ? 'margin-error margin-hint' : 'margin-hint'}
                onChange={(e) => setMargin(e.target.value)}
              />
            </label>
            <p id="margin-hint" className={kit.muted}>
              Пусто&nbsp;— не&nbsp;предупреждать. Порог сравнивается с&nbsp;маржой заказа после скидки.
            </p>
            {mErr && <p id="margin-error" className={styles.error}>{mErr}</p>}
          </div>

          <div className={`${kit.card} ${kit.block}`}>
            <h3>Подготовка, ₽ на&nbsp;заказ</h3>
            <p className={`${kit.muted} ${styles.intro}`}>
              Формы, программа вышивки и&nbsp;прочая подготовка&nbsp;— одна сумма на&nbsp;заказ за&nbsp;каждую
              технику нанесения, которая в&nbsp;нём есть. Пусто&nbsp;— 0&nbsp;₽.
            </p>
            <div className={kit.fields}>
              {SALES_PRINT_METHODS.map((m) => (
                <div key={m}>
                  <label className={kit.field}>
                    {METHOD_LABELS[m]}
                    <input
                      className={kit.input}
                      type="number"
                      min="0"
                      step="1"
                      inputMode="decimal"
                      value={prep[m] ?? ''}
                      placeholder="0"
                      aria-invalid={pErr[m] ? 'true' : undefined}
                      aria-describedby={pErr[m] ? `prep-${m}-error` : undefined}
                      onChange={(e) => setPrep(m, e.target.value)}
                    />
                  </label>
                  {pErr[m] && <p id={`prep-${m}-error`} className={styles.error}>{pErr[m]}</p>}
                </div>
              ))}
          </div>
          </div>
        </fieldset>
      )}
      <SaveBar
        editor={editor}
        label="Сохранить правила цены"
        done="Правила цены сохранены"
        invalid={invalid}
        readOnly={readOnly}
      />
    </section>
  );
}
