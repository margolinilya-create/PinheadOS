import { useStore } from '../../store/useStore';
import {
  findLabelKind, joinLabelVariant, labelKindOptions, labelVariantOptions, parseLabelVariant, shownVariantId, variantTakesMaterial,
} from '../catalog/labels';
import { salesLabelPrice } from '../pricing/priceOrder';
import { rub } from './labels';
import LabelArt from './LabelArt';
import LabelFields from './LabelFields';
import { Select } from '../../ui/kit';
import { Icon } from '../../ui/Icon';
import kit from '../../ui/kit.module.css';
import styles from './ItemRows.module.css';

/**
 * Бирка позиции v4 по библиотеке бирок (`app_config.labelLibrary`, веха 4):
 * вид, вариант и материал — из библиотеки, флажок «Бланк», схема притачивания.
 * Основная бирка хранит `вариант:материал` в `variant_id`, схема — id схемы
 * в `attach_scheme`. Снятое с продажи, уже стоящее в бирке, показывается
 * как есть с пометкой и не стирается; строка сама ничего не пишет при показе.
 */
export default function LabelRow({ label, index, readOnly, onChange, onRemove }) {
  const lib = useStore((s) => s.labelLibrary);
  const kind = findLabelKind(lib, label.label_type);
  const { variant, material } = parseLabelVariant(label.variant_id);
  const shownVariant = shownVariantId(kind, variant);
  const hasVariants = (kind?.variants.length ?? 0) > 0;
  const price = salesLabelPrice(label, lib);

  return (
    <div className={styles.row}>
      <div className={styles.head}>
        <span className={styles.title}>Бирка {index + 1}{hasVariants ? `, ${rub(price)}/шт` : ''}</span>
        <button type="button" className={`${kit.iconBtn} ${kit.danger}`} aria-label="Удалить" title="Удалить" onClick={onRemove}><Icon name="trash" /></button>
      </div>
      {!label.blank && <LabelArt label={label} readOnly={readOnly} />}
      <div className={kit.fields}>
        <label className={kit.field}>Тип
          <Select value={label.label_type} onChange={(e) => onChange({ label_type: e.target.value, variant_id: '' })}>
            <option value="">—</option>
            {labelKindOptions(lib, label.label_type).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </Select>
        </label>
        {hasVariants && (
          <label className={kit.field}>Вариант
            <Select value={shownVariant} onChange={(e) => onChange({ variant_id: joinLabelVariant(e.target.value, variantTakesMaterial(kind, e.target.value) ? material : '') })}>
              {labelVariantOptions(kind, shownVariant).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </Select>
          </label>
        )}
        <LabelFields label={label} lib={lib} kind={kind} readOnly={readOnly} onChange={onChange} />
      </div>
    </div>
  );
}
