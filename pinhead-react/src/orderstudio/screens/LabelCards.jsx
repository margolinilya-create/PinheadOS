import { useRef } from 'react';
import { useStore } from '../../store/useStore';
import { typograph } from '../../utils/typograph';
import {
  RETIRED_MARK, joinLabelVariant, labelVariantOptions, libraryLabelPrice, parseLabelVariant, shownVariantId, variantTakesMaterial,
} from '../catalog/labels';
import { newSalesLabel } from '../model/factory';
import { priceNote } from './labels';
import LabelArt from './LabelArt';
import LabelFields from './LabelFields';
import LabelRow from './LabelRow';
import { Icon } from '../../ui/Icon';
import kit from '../../ui/kit.module.css';
import ui from '../../ui/theme.module.css';
import styles from './ItemRows.module.css';

/**
 * Бирки позиции карточками по библиотеке: нажали — добавили, нажали ещё раз — убрали.
 * Вторая бирка того же вида и вид, которого в библиотеке нет, — строкой ниже.
 */
export default function LabelCards({ labels, readOnly, onChange }) {
  const lib = useStore((s) => s.labelLibrary);
  // Убрали по ошибке — повторное нажатие вернёт бирку вместе с полями и макетом
  const removed = useRef(new Map());
  const cardLabel = (type) => labels.find((l) => l.label_type === type);
  // Брендовая — первой: порядок прототипа
  const kinds = (lib?.kinds ?? [])
    .filter((k) => cardLabel(k.type) || (k.active && !readOnly))
    .sort((a, b) => (b.type === 'brand') - (a.type === 'brand'));
  const rows = labels.filter((l) => !kinds.some((k) => cardLabel(k.type) === l));
  const patch = (key, next) => onChange(labels.map((l) => (l.key === key ? { ...l, ...next } : l)));
  const remove = (label) => onChange(labels.filter((l) => l !== label));

  const pick = (kind, variant) => {
    const cur = cardLabel(kind.type);
    if (cur && shownVariantId(kind, parseLabelVariant(cur.variant_id).variant) === variant) {
      removed.current.set(kind.type, cur);
      remove(cur);
      return;
    }
    const base = cur ?? removed.current.get(kind.type);
    const material = variantTakesMaterial(kind, variant) ? parseLabelVariant(base?.variant_id).material : '';
    const variant_id = joinLabelVariant(variant, material);
    if (cur) patch(cur.key, { variant_id });
    else onChange([...labels, newSalesLabel({ ...base, label_type: kind.type, variant_id })]);
  };

  const card = (kind, variant, name, on) => (
    <button key={variant} type="button" className={kit.opt} aria-pressed={on} onClick={() => pick(kind, variant)}>
      {variant ? <span className={kit.radio} aria-hidden="true" /> : <span className={kit.box} aria-hidden="true">{on && <Icon name="check" />}</span>}
      <span>
        <b>{typograph(name)}</b>
        <small>{priceNote(libraryLabelPrice(lib, { label_type: kind.type, variant_id: on ? cardLabel(kind.type).variant_id : variant }))}</small>
      </span>
    </button>
  );

  if (readOnly && labels.length === 0) return <p className={kit.muted}>Без&nbsp;бирок.</p>;
  return (
    <fieldset className={styles.kinds} disabled={readOnly}>
      {kinds.map((kind) => {
        const cur = cardLabel(kind.type);
        const shown = cur ? shownVariantId(kind, parseLabelVariant(cur.variant_id).variant) : '';
        const name = kind.active ? kind.name : `${kind.name} (${RETIRED_MARK})`;
        return (
          <div key={kind.type} className={styles.kind}>
            {kind.variants.length === 0 ? card(kind, '', name, !!cur) : (
              <>
                <p className={kit.label}>{name}</p>
                <div className={kit.opts} role="group" aria-label={kind.name}>
                  {labelVariantOptions(kind, shown)
                    .filter((o) => !readOnly || o.value === shown)
                    .map((o) => card(kind, o.value, o.label, o.value === shown))}
                </div>
              </>
            )}
            {cur && (
              <div className={styles.details}>
                <p className={kit.label}>Бирка {labels.indexOf(cur) + 1}</p>
                {!cur.blank && <LabelArt label={cur} readOnly={readOnly} />}
                <div className={kit.fields}>
                  <LabelFields label={cur} lib={lib} kind={kind} onChange={(next) => patch(cur.key, next)} />
                </div>
              </div>
            )}
          </div>
        );
      })}
      {rows.map((l) => (
        <LabelRow key={l.key} label={l} index={labels.indexOf(l)} readOnly={readOnly} onChange={(next) => patch(l.key, next)} onRemove={() => remove(l)} />
      ))}
      {!readOnly && (
        <button type="button" className={`${ui.btn} ${ui.sm} ${styles.more}`} onClick={() => onChange([...labels, newSalesLabel()])}>
          + Ещё бирка
        </button>
      )}
    </fieldset>
  );
}
