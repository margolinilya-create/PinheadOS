import {
  attachSchemeOptions, joinLabelVariant, labelMaterialOptions, parseLabelVariant, shownMaterialKey, shownVariantId, variantTakesMaterial,
} from '../catalog/labels';
import { Select } from '../../ui/kit';
import kit from '../../ui/kit.module.css';
import styles from './ItemRows.module.css';

/** Поля бирки после выбора вида и варианта: материал, схема, место, размер, комментарий, «Бланк» */
export default function LabelFields({ label, lib, kind, onChange }) {
  const { variant, material } = parseLabelVariant(label.variant_id);
  const shownVariant = shownVariantId(kind, variant);
  const shownMaterial = shownMaterialKey(kind, material);
  return (
    <>
      {variantTakesMaterial(kind, shownVariant) && (
        <label className={kit.field}>Материал
          <Select value={shownMaterial} onChange={(e) => onChange({ variant_id: joinLabelVariant(shownVariant, e.target.value) })}>
            {!shownMaterial && <option value="">Не выбран</option>}
            {labelMaterialOptions(kind, shownMaterial).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </Select>
        </label>
      )}
      <label className={kit.field}>Схема притачивания
        <Select value={label.attach_scheme} onChange={(e) => onChange({ attach_scheme: e.target.value })}>
          <option value="">—</option>
          {attachSchemeOptions(lib, label.attach_scheme).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </Select>
      </label>
      <label className={kit.field}>Где
        <input className={kit.input} value={label.place} onChange={(e) => onChange({ place: e.target.value })} placeholder="Левый боковой шов" />
      </label>
      <label className={kit.field}>Размер
        <input className={kit.input} value={label.size} onChange={(e) => onChange({ size: e.target.value })} placeholder="30×60 мм" />
      </label>
      <label className={`${kit.check} ${styles.check}`}>
        <input type="checkbox" checked={!!label.blank} onChange={(e) => onChange({ blank: e.target.checked })} />
        Бланк — без печати
      </label>
      <label className={`${kit.field} ${kit.wide}`}>Комментарий
        <textarea className={kit.input} rows={2} value={label.comment} onChange={(e) => onChange({ comment: e.target.value })} />
      </label>
    </>
  );
}
