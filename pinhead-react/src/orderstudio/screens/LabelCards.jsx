import { useRef } from 'react';
import { useStore } from '../../store/useStore';
import { typograph } from '../../utils/typograph';
import {
  RETIRED_MARK, isManualLabel, isUnpricedLabel, joinLabelVariant, labelVariantName, labelVariantOptions, libraryLabelPrice, parseLabelVariant, shownVariantId, takesManyVariants, variantTakesMaterial,
} from '../catalog/labels';
import { newSalesLabel } from '../model/factory';
import BufferedInput from './BufferedInput';
import { formatMoney, parseMoney } from './fieldParse';
import { priceNote } from './labels';
import LabelArt from './LabelArt';
import LabelFields from './LabelFields';
import LabelRow from './LabelRow';
import { Icon } from '../../ui/Icon';
import kit from '../../ui/kit.module.css';
import ui from '../../ui/theme.module.css';
import styles from './ItemRows.module.css';

/** Цена под названием бирки; своей цены у вида нет — так и сказано */
function cardNote(lib, label) {
  if (isManualLabel(lib, label)) return 'цена вручную';
  if (isUnpricedLabel(lib, label)) return 'цена не\u00a0задана';
  return priceNote(libraryLabelPrice(lib, label));
}

/** Своя цена кастомной бирки или предупреждение, что цены вида ещё нет */
function LabelPrice({ lib, label, brandPrice, onBrandPrice }) {
  if (isManualLabel(lib, label)) {
    return (
      <label className={kit.field}>Цена бирки, ₽ за&nbsp;штуку
        <BufferedInput className={kit.input} inputMode="decimal" value={brandPrice} format={formatMoney} parse={parseMoney} onCommit={onBrandPrice} />
        <span className={kit.hint}>{brandPrice ? <>Войдёт в&nbsp;цену позиции.</> : <>Укажите цену: без&nbsp;неё бирка не&nbsp;войдёт в&nbsp;цену позиции.</>}</span>
      </label>
    );
  }
  return isUnpricedLabel(lib, label)
    ? <p className={kit.hint}>Цена этого вида ещё не&nbsp;задана: в&nbsp;цену позиции бирка пока не&nbsp;входит.</p>
    : null;
}

/**
 * Бирки позиции карточками по библиотеке: нажали — добавили, нажали ещё раз — убрали.
 * У брендовой бирки вариантов бывает несколько сразу: у каждого своя карточка и свои поля.
 * Вторая бирка того же вида (у брендовой — того же варианта) и вид, которого
 * в библиотеке нет, — строкой ниже.
 */
export default function LabelCards({ labels, readOnly, onChange, brandPrice = null, onBrandPrice }) {
  const lib = useStore((s) => s.labelLibrary);
  // Убрали по ошибке — повторное нажатие вернёт бирку вместе с полями и макетом
  const removed = useRef(new Map());
  const variantOf = (kind, label) => shownVariantId(kind, parseLabelVariant(label.variant_id).variant);
  /** Бирки вида, у которых есть карточка: одна на вид, у брендовой — одна на вариант */
  const cardLabels = (kind) => {
    const own = labels.filter((l) => l.label_type === kind.type);
    if (!takesManyVariants(kind)) return own.slice(0, 1);
    return own.filter((l, i) => own.findIndex((x) => variantOf(kind, x) === variantOf(kind, l)) === i);
  };
  // Брендовая — первой: порядок прототипа
  const kinds = (lib?.kinds ?? [])
    .filter((k) => cardLabels(k).length > 0 || (k.active && !readOnly))
    .sort((a, b) => (b.type === 'brand') - (a.type === 'brand'));
  const carded = new Set(kinds.flatMap(cardLabels));
  const rows = labels.filter((l) => !carded.has(l));
  const patch = (key, next) => onChange(labels.map((l) => (l.key === key ? { ...l, ...next } : l)));
  const remove = (label) => onChange(labels.filter((l) => l !== label));

  /** «Бирка 2»; у брендовых — ещё и вариант: их под карточками несколько */
  const cardTitle = (kind, label) => {
    const variant = takesManyVariants(kind) ? labelVariantName(lib, label) : '';
    return [`Бирка ${labels.indexOf(label) + 1}`, variant.toLowerCase()].filter(Boolean).join(', ');
  };

  const pick = (kind, variant) => {
    const many = takesManyVariants(kind);
    const memo = many ? `${kind.type}:${variant}` : kind.type;
    const chosen = cardLabels(kind);
    const same = chosen.find((l) => variantOf(kind, l) === variant);
    if (same) {
      removed.current.set(memo, same);
      remove(same);
      return;
    }
    const cur = many ? undefined : chosen[0];
    const base = cur ?? removed.current.get(memo);
    const material = variantTakesMaterial(kind, variant) ? parseLabelVariant(base?.variant_id).material : '';
    const variant_id = joinLabelVariant(variant, material);
    if (cur) patch(cur.key, { variant_id });
    else onChange([...labels, newSalesLabel({ ...base, label_type: kind.type, variant_id })]);
  };

  const card = (kind, variant, name, on) => {
    const label = on ? cardLabels(kind).find((l) => variantOf(kind, l) === variant) : { label_type: kind.type, variant_id: variant };
    const single = variant && !takesManyVariants(kind);
    return (
      <button key={variant} type="button" className={kit.opt} aria-pressed={on} onClick={() => pick(kind, variant)}>
        {single ? <span className={kit.radio} aria-hidden="true" /> : <span className={kit.box} aria-hidden="true">{on && <Icon name="check" />}</span>}
        <span>
          <b>{typograph(name)}</b>
          <small>{cardNote(lib, label)}</small>
        </span>
      </button>
    );
  };

  if (readOnly && labels.length === 0) return <p className={kit.muted}>Без&nbsp;бирок.</p>;
  return (
    <fieldset className={styles.kinds} disabled={readOnly}>
      {kinds.map((kind) => {
        const chosen = cardLabels(kind);
        const shown = chosen.map((l) => variantOf(kind, l));
        const name = kind.active ? kind.name : `${kind.name} (${RETIRED_MARK})`;
        return (
          <div key={kind.type} className={styles.kind}>
            {kind.variants.length === 0 ? card(kind, '', name, chosen.length > 0) : (
              <>
                <p className={kit.label}>{name}</p>
                <div className={kit.opts} role="group" aria-label={kind.name}>
                  {labelVariantOptions(kind, shown)
                    .filter((o) => !readOnly || shown.includes(o.value))
                    .map((o) => card(kind, o.value, o.label, shown.includes(o.value)))}
                </div>
              </>
            )}
            {chosen.map((cur) => (
              <div key={cur.key} className={styles.details} role="group" aria-label={cardTitle(kind, cur)}>
                <p className={kit.label}>{typograph(cardTitle(kind, cur))}</p>
                <LabelPrice lib={lib} label={cur} brandPrice={brandPrice} onBrandPrice={onBrandPrice} />
                {!cur.blank && <LabelArt label={cur} readOnly={readOnly} />}
                <div className={kit.fields}>
                  <LabelFields label={cur} lib={lib} kind={kind} readOnly={readOnly} onChange={(next) => patch(cur.key, next)} />
                </div>
              </div>
            ))}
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
