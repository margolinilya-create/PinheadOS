import { useStore } from '../../store/useStore';
import { toast } from '../../store/useToastStore';
import { Icon } from '../../ui/Icon';
import { Seg } from '../../ui/kit';
import kit from '../../ui/kit.module.css';
import { GROMMET_COLORS, ITEM_CUSTOMS, ZIP_GAP, patchSpec, zipArea } from '../model/itemSpec';
import { useSalesStore } from '../store/useSalesStore';
import FileDrop from '../screens/FileDrop';
import { useArtworkThumb } from '../screens/useArtworkThumb';
import styles from './ItemTab.module.css';

const MODES = [{ value: 'base', label: 'База' }, { value: 'custom', label: 'Кастом' }];

/** Файл особых условий: пишется в свежую версию изделия по ключу */
function SpecFile({ item, field, title, icon, readOnly }) {
  const onStored = (path, orderId) => {
    const { current, edit } = useSalesStore.getState();
    if (current?.id !== orderId || !current.items.some((it) => it.key === item.key)) {
      toast.error('Изделие убрали, пока файл загружался, — файл не добавлен');
      return;
    }
    edit((o) => ({ ...o, items: o.items.map((it) => (it.key === item.key ? { ...it, spec: patchSpec(it.spec, { [field]: path }) } : it)) }));
    if (useSalesStore.getState().current === current) toast.error('Файл не сохранён: заказ отправляется или закрыт для правок');
  };
  return <FileDrop title={title} icon={icon} path={item.spec[field] ?? ''} readOnly={readOnly} onStored={onStored} />;
}

/** «База / Кастом» над списком моделей: у кастома модель — основа для расчёта, а вид задаёт превью клиента */
export function ModelMode({ item, readOnly, onSpec }) {
  const custom = item.spec.mode === 'custom';
  return (
    <div className={styles.spec}>
      <Seg label="Как делаем изделие" value={custom ? 'custom' : 'base'} options={MODES} disabled={readOnly} onChange={(v) => onSpec({ mode: v === 'custom' ? v : null })} />
      {custom && (
        <>
          <p className={kit.note}>Кастом: изделие делаем по&nbsp;вашему превью. Ниже&nbsp;— вид изделия и&nbsp;модель как основа: от&nbsp;неё ткань, размерная сетка, места нанесения и&nbsp;цена.</p>
          <SpecFile item={item} field="custom_pic" title="Превью изделия" icon="shirt" readOnly={readOnly} />
        </>
      )}
    </div>
  );
}

/** Шнур и люверсы: видов в справочнике нет — описание, фото и цвет */
export function HardwareFields({ item, readOnly, onSpec }) {
  const extrasCatalog = useStore((s) => s.extrasCatalog);
  const picked = (kind) => (extrasCatalog ?? []).find((e) => e.kind === kind && item.extras.includes(e.code));
  const lace = picked('lace');
  const grommet = picked('grommet');
  if (!lace && !grommet) return null;
  const color = item.spec.grommet ?? 'black';
  return (
    <fieldset className={`${kit.fieldset} ${styles.spec} ${styles.sub}`} disabled={readOnly}>
      {lace && (
        <>
          <label className={kit.field}>Описание шнура
            <textarea className={kit.input} rows={2} value={item.spec.lace_note ?? ''} placeholder="Форма, ширина, длина, цвет, наконечники" onChange={(e) => onSpec({ lace_note: e.target.value })} />
            <span className={kit.hint}>Видов шнура в&nbsp;справочнике нет: опишите словами и&nbsp;приложите фото с&nbsp;сайта поставщика или&nbsp;с&nbsp;телефона.</span>
          </label>
          <SpecFile item={item} field="lace_img" title="Фото шнура" readOnly={readOnly} />
        </>
      )}
      {grommet && (
        <>
          <p className={kit.label}>{grommet.name}: только круглые, цвет</p>
          <Seg label="Цвет люверсов на выбор" value={color} options={GROMMET_COLORS.map((c) => ({ value: c.id, label: c.name }))} disabled={readOnly} onChange={(v) => onSpec({ grommet: v, grommet_other: null })} />
          {color === 'other' && (
            <label className={kit.field}>Цвет люверсов
              <input className={kit.input} value={item.spec.grommet_other ?? ''} placeholder="Например, под цвет изделия" onChange={(e) => onSpec({ grommet_other: e.target.value })} />
              <span className={kit.hint}>Люверсы заказывают с&nbsp;покраской в&nbsp;нужный цвет.</span>
            </label>
          )}
        </>
      )}
    </fieldset>
  );
}

/** Варка, напыление, дистресс: цен на них нет, в цену изделия не входят */
export function CustomsFields({ item, readOnly, onSpec }) {
  const picked = item.spec.customs ?? [];
  return (
    <fieldset className={`${kit.fieldset} ${styles.spec}`} disabled={readOnly}>
      <div className={kit.opts}>
        {ITEM_CUSTOMS.map((c) => {
          const on = picked.includes(c.id);
          return (
            <button key={c.id} type="button" className={kit.opt} aria-pressed={on} onClick={() => onSpec({ customs: on ? picked.filter((x) => x !== c.id) : [...picked, c.id] })}>
              <span className={kit.box} aria-hidden="true">{on && <Icon name="check" />}</span>
              <span><b>{c.name}</b><small>цена не&nbsp;задана</small></span>
            </button>
          );
        })}
      </div>
      {picked.length > 0 && (
        <label className={kit.field}>Как сделать
          <textarea className={kit.input} rows={2} value={item.spec.looks_note ?? ''} placeholder="Цвет и степень варки, места напыления и дистресса" onChange={(e) => onSpec({ looks_note: e.target.value })} />
          <span className={kit.hint}>Цены на&nbsp;эти работы пока нет: в&nbsp;цену позиции не&nbsp;входят, уточните у&nbsp;технолога.</span>
        </label>
      )}
    </fieldset>
  );
}

/** Без размера пакет рисуем в условной пропорции */
const ZIP_SAMPLE = { w: 200, h: 260 };

/** Пакет в масштабе: клапан сверху, пунктир — поле печати с отступами, в нём макет: вписан целиком */
function ZipScheme({ width, height, area, art, sample = false }) {
  const thumb = useArtworkThumb(art);
  const font = Math.max(width, height) / 22;
  const middle = ZIP_GAP.flap + area.h / 2;
  const text = (x, y, value, turn) => (
    <text className={styles.zipSize} x={x} y={y} dy={font * 0.35} fontSize={font} textAnchor="middle" transform={turn ? `rotate(${turn} ${x} ${y})` : undefined}>{value}</text>
  );
  return (
    <svg className={styles.zip} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={sample ? 'Шаблон пакета: поле печати с отступами' : `Пакет ${width} × ${height} мм, поле печати ${area.w} × ${area.h} мм`}>
      <rect className={styles.zipBag} x="0" y="0" width={width} height={height} />
      <line className={styles.zipFlap} x1="0" x2={width} y1={ZIP_GAP.flap / 2} y2={ZIP_GAP.flap / 2} />
      <rect className={styles.zipArea} x={ZIP_GAP.side} y={ZIP_GAP.flap} width={area.w} height={area.h} />
      {thumb && <image href={thumb} x={ZIP_GAP.side} y={ZIP_GAP.flap} width={area.w} height={area.h} preserveAspectRatio="xMidYMid meet" />}
      {text(width / 2, ZIP_GAP.flap * 0.75, `${ZIP_GAP.flap / 10}\u00a0см от\u00a0клапана`)}
      {text(ZIP_GAP.side / 2, middle, `${ZIP_GAP.side / 10}\u00a0см`, -90)}
      {text(width - ZIP_GAP.side / 2, middle, `${ZIP_GAP.side / 10}\u00a0см`, 90)}
      {text(width / 2, height - ZIP_GAP.bottom / 2, `${ZIP_GAP.bottom / 10}\u00a0см`)}
    </svg>
  );
}

/** Тубус, коробка и другая кастомная упаковка: макет по желанию, описание обязательно */
export function PackArt({ item, readOnly }) {
  return <SpecFile item={item} field="pack_art" title="Макет упаковки" icon="box" readOnly={readOnly} />;
}

/** Печать на ЗИП пакете: поле печати по размеру и макет */
export function PackPrint({ item, readOnly }) {
  const width = item.packaging_width_mm;
  const height = item.packaging_height_mm;
  const area = zipArea(width, height);
  const fits = area && area.w > 0 && area.h > 0;
  return (
    <div className={styles.spec}>
      {fits && <ZipScheme width={width} height={height} area={area} art={item.spec.pack_art ?? ''} />}
      {!area && <ZipScheme width={ZIP_SAMPLE.w} height={ZIP_SAMPLE.h} area={zipArea(ZIP_SAMPLE.w, ZIP_SAMPLE.h)} art="" sample />}
      <p className={fits || !area ? kit.hint : `${kit.note} ${kit.noteWarn}`} role="status">
        {!area && <>Укажите размер пакета: посчитаем, какой макет поместится.</>}
        {area && !fits && <>Пакет меньше отступов: поле печати пустое. Проверьте размер.</>}
        {fits && <>Макет&nbsp;— до&nbsp;{area.w}&nbsp;×&nbsp;{area.h}&nbsp;мм. Печать шелкографией, отступы не&nbsp;нарушать: по&nbsp;2&nbsp;см с&nbsp;боков и&nbsp;снизу, 5&nbsp;см от&nbsp;клапана.</>}
      </p>
      <SpecFile item={item} field="pack_art" title="Макет на пакет" icon="box" readOnly={readOnly} />
    </div>
  );
}
