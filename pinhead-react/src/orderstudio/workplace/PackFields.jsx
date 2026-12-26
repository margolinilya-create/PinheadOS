import { useStore } from '../../store/useStore';
import kit from '../../ui/kit.module.css';
import { getPrices } from '../../utils/pricing';
import { packPrice } from '../../utils/pricingCore';
import { typograph } from '../../utils/typograph';
import { PACK_PRINT_MULT, PACK_PRINT_NAME, patchSpec } from '../model/itemSpec';
import { itemPackaging } from '../model/packaging';
import { packagingLabel, priceNote, usePackagingOptions } from '../screens/labels';
import { useSalesStore } from '../store/useSalesStore';
import MoreFields from './MoreFields';
import { PackArt, PackPrint } from './SpecFields';

const toMm = (v) => {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) && n > 0 ? n : null;
};

/** Печать на пакете — свой вариант выбора: в заказе это ЗИП пакет с признаком `spec.pack_print` */
const PACK_PRINT = 'zip-print';

/** Виды упаковки карточками-переключателями; стрелки двигают выбор, как у радиокнопок */
function PackOptions({ value, options, onChange }) {
  const prices = useStore((s) => s.prices) ?? getPrices();
  const orderPack = useSalesStore((s) => s.current?.packaging ?? 'none');
  const note = (key) => {
    if (key === PACK_PRINT) return `${priceNote(packPrice(prices, 'zip') * PACK_PRINT_MULT)}, печать на\u00a0пакете`;
    const price = packPrice(prices, key);
    return key === 'other' && !price ? 'цена не\u00a0задана' : priceNote(price);
  };
  const all = [
    { key: 'inherit', label: 'Как в\u00a0заказе' },
    ...options.flatMap((o) => (o.key === 'zip' ? [o, { key: PACK_PRINT, label: PACK_PRINT_NAME }] : [o])),
  ];
  if (!all.some((o) => o.key === value)) all.push({ key: value, label: value });
  const onKeyDown = (e) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const i = (all.findIndex((o) => o.key === value) + step + all.length) % all.length;
    onChange(all[i].key);
    e.currentTarget.parentElement.children[i].focus();
  };
  return (
    <div className={kit.opts} role="radiogroup" aria-label="Упаковка">
      {all.map((o) => (
        <button key={o.key} type="button" role="radio" aria-checked={o.key === value} tabIndex={o.key === value ? 0 : -1} className={kit.opt} onClick={() => onChange(o.key)} onKeyDown={onKeyDown}>
          <span className={kit.radio} aria-hidden="true" />
          <span>
            <b>{typograph(o.label)}</b>
            <small>{typograph(o.key === 'inherit' ? `${packagingLabel(options, orderPack)}, ${note(orderPack)}` : note(o.key))}</small>
          </span>
        </button>
      ))}
    </div>
  );
}

/**
 * Упаковка изделия. Поля — только нужные выбранному виду: печать на пакете просит
 * размер и макет, «другая» — описание. Прочее — по раскрытию, а без упаковки
 * его нет вовсе, пока там пусто: уже заполненное не прячем.
 */
export default function PackFields({ item, readOnly, asked, issue, onChange }) {
  const options = usePackagingOptions();
  const orderPack = useSalesStore((s) => s.current?.packaging ?? 'none');
  const kind = itemPackaging(item, orderPack);
  const print = item.packaging === 'zip' && !!item.spec.pack_print;
  const custom = kind === 'other';
  const setPack = (key) => onChange({
    packaging: key === PACK_PRINT ? 'zip' : key,
    spec: patchSpec(item.spec, { pack_print: key === PACK_PRINT }),
  });

  const size = (
    <>
      <label className={kit.field}>Ширина, мм
        <input className={kit.input} type="number" min="1" value={item.packaging_width_mm ?? ''} onChange={(e) => onChange({ packaging_width_mm: toMm(e.target.value) })} />
      </label>
      <label className={kit.field}>Высота, мм
        <input className={kit.input} type="number" min="1" value={item.packaging_height_mm ?? ''} onChange={(e) => onChange({ packaging_height_mm: toMm(e.target.value) })} />
      </label>
    </>
  );
  const note = (
    <label className={`${kit.field} ${kit.wide}`}>Описание упаковки
      <input className={kit.input} value={item.packaging_note} onChange={(e) => onChange({ packaging_note: e.target.value })} />
    </label>
  );
  const filled = [
    !print && (item.packaging_width_mm || item.packaging_height_mm) && 'Размер',
    item.sticker_place.trim() && 'Место стикера',
    !custom && item.packaging_note.trim() && 'Описание',
  ].filter(Boolean);

  return (
    <fieldset className={kit.fieldset} disabled={readOnly}>
      <PackOptions value={print ? PACK_PRINT : item.packaging} options={options} onChange={setPack} />
      {(print || custom) && <div className={kit.fields}>{print ? size : note}</div>}
      {print && <PackPrint item={item} readOnly={readOnly} />}
      {item.packaging === 'other' && <PackArt item={item} readOnly={readOnly} />}
      {issue && !print && <p className={`${kit.note} ${kit.noteWarn}`}>{issue}</p>}
      {(kind !== 'none' || filled.length > 0) && (
        <MoreFields title={print ? 'Стикер и описание' : custom ? 'Размер и стикер' : 'Размер, стикер и описание'} asked={asked} filled={filled}>
          {!print && size}
          <label className={kit.field}>Место стикера
            <input className={kit.input} value={item.sticker_place} onChange={(e) => onChange({ sticker_place: e.target.value })} />
          </label>
          {!custom && note}
        </MoreFields>
      )}
    </fieldset>
  );
}
