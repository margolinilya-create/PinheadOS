import { useEffect, useMemo, useState } from 'react';
import { Icon } from '../../ui/Icon';
import { Section } from '../../ui/kit';
import kit from '../../ui/kit.module.css';
import ui from '../../ui/theme.module.css';
import { useShallow } from 'zustand/react/shallow';
import { useStore } from '../../store/useStore';
import { zonesForSku } from '../../utils/skuRules';
import { pluralize } from '../../utils/i18n';
import { useSalesStore } from '../store/useSalesStore';
import { newSalesLabel, newSalesPrint } from '../model/factory';
import { textileOfItem } from '../model/garmentTextile';
import PrintLine from './PrintLine';
import LabelRow from '../screens/LabelRow';
import { rub, usePackagingOptions } from '../screens/labels';
import { hasPlacedLayout } from '../design/model/layoutMark';
import { bindBuffer, canLoadIntoBuffer, loadItemIntoBuffer } from './itemBuffer';
import { GarmentExtras, GarmentFabric, GarmentModel, GarmentSizes } from './GarmentPanel';
import { itemQty, readySteps, sectionChips } from './itemSummary';
import styles from './ItemTab.module.css';

const toMm = (v) => {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) && n > 0 ? n : null;
};

/** Позиция `key` из открытого заказа — свежая на каждую правку */
const itemByKey = (key) => useSalesStore.getState().current?.items.find((it) => it.key === key);

/**
 * Связь панелей визарда с позицией: при смене позиции — загрузка в буфер,
 * затем подписка; отписка — в cleanup (правка после ухода до позиции не дойдёт).
 * Загрузка идёт ДО подписки и ничего не пишет; для многоцветной позиции
 * загрузка только чистит буфер (поля позиции туда не попадают, экран
 * показывает плашку «Разнести по цветам»).
 */
function useItemBuffer(key, bufferable, readOnly) {
  const cat = useStore(useShallow((s) => ({
    skuCatalog: s.skuCatalog,
    fabricsCatalog: s.fabricsCatalog,
    zonesCatalog: s.zonesCatalog,
    suppliers: s.suppliers,
  })));
  useEffect(() => {
    const base = itemByKey(key);
    if (!base) return undefined;
    loadItemIntoBuffer(base, cat);
    if (!bufferable || readOnly) return undefined;
    return bindBuffer(() => itemByKey(key), cat, (next) => {
      useSalesStore.getState().edit((o) => ({
        ...o,
        items: o.items.map((it) => (it.key === next.key ? next : it)),
      }));
    });
  }, [key, bufferable, readOnly, cat]);
}

/** Поля «Кастома»: заполнено хоть одно — позиция открывается в нём */
const hasCustomFields = (it) => !!(
  it.trim_material || it.cutting_note || it.sewing_note || it.labels_note
  || it.packaging !== 'inherit' || it.packaging_note || it.sticker_place
  || it.packaging_width_mm || it.packaging_height_mm
);

const sectionId = (key) => `item-sec-${key}`;

/** Первый незаполненный обязательный раздел */
const firstTodo = (item) => readySteps(item).find((s) => !s.done)?.key ?? null;

/** Виды упаковки карточками-переключателями; стрелки двигают выбор, как у радиокнопок */
function PackOptions({ value, options, onChange }) {
  const all = [{ key: 'inherit', label: 'Как в\u00a0заказе' }, ...options];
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
          <b>{o.label}</b>
        </button>
      ))}
    </div>
  );
}

/**
 * Вкладка «Изделие» рабочего места (конструктор изделия, 10.12): одна карточка
 * с разделами-строками — свёрнутый показывает пометками, что внутри. Итог
 * позиции (`ItemAside`) рисует родитель; шаг «Готовности» просит раскрыть
 * раздел через `openRequest` (`{ key, n }`: новое `n` — новая просьба).
 * «Стандарт» — модель, ткань, размеры, нанесения, обработки, бирки; «Кастом»
 * добавляет поля ТЗ для кроя, пошива и упаковки. Режим — вид экрана, в заказ
 * не пишется. Все правки — по `item.key` (`onChange(patch)` родителя).
 *
 * Нанесение, стоящее на холсте вкладки «Дизайн» (веха 5а), — строка
 * `placed`: зона и мм только для чтения, ссылка «Изменить на холсте»
 * (`onOpenDesign`). ≤ 760 px холст только смотрят: у строки на холсте
 * «Открыть на холсте», у остальных ссылки нет (`designViewOnly`). Заказ только
 * для чтения — ссылки нет вовсе: строки закрыты `fieldset disabled`, кнопка
 * в нём была бы мёртвой, а вкладка «Дизайн» рядом. Признак — без zod (`layoutMark`): zod в оболочку Order не идёт.
 */
export default function ItemTab({ item, price, readOnly, compact = false, onChange, onSplit, onOpenDesign, openRequest = null }) {
  const bufferable = canLoadIntoBuffer(item);
  const packOptions = usePackagingOptions();
  useItemBuffer(item.key, bufferable, readOnly);
  const [custom, setCustom] = useState(() => hasCustomFields(item));
  // Разделы идут по порядку: заполнили обязательный — сам раскрывается следующий, открытые не закрываются
  const todo = firstTodo(item);
  const [open, setOpen] = useState(() => new Set(todo ? [todo] : []));
  const [seenTodo, setSeenTodo] = useState(todo);
  if (todo !== seenTodo) {
    setSeenTodo(todo);
    if (todo) setOpen((prev) => new Set(prev).add(todo));
  }
  const [seenRequest, setSeenRequest] = useState(null);
  if (openRequest && openRequest.n !== seenRequest) {
    setSeenRequest(openRequest.n);
    setOpen((prev) => new Set(prev).add(openRequest.key));
  }
  useEffect(() => {
    if (!openRequest) return undefined;
    const frame = requestAnimationFrame(() => {
      const el = document.getElementById(sectionId(openRequest.key));
      const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      el?.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' });
      el?.querySelector('summary')?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- просьбу различает только `n`
  }, [openRequest?.n]);
  // Раскрытые строки нанесений (правка строки)
  const [openPrints, setOpenPrints] = useState(() => new Set());

  const { skuCatalog, zonesCatalog, extrasCatalog, suppliers, fabricsCatalog } = useStore(useShallow((s) => ({
    skuCatalog: s.skuCatalog,
    zonesCatalog: s.zonesCatalog,
    extrasCatalog: s.extrasCatalog,
    suppliers: s.suppliers,
    fabricsCatalog: s.fabricsCatalog,
  })));
  const sku = skuCatalog.find((s) => s.code === item.sku_code);
  // Зоны модели (категория, капюшон, карман); без модели — все
  const zones = useMemo(() => {
    const list = sku ? zonesForSku(zonesCatalog ?? [], sku, item.extras, extrasCatalog) : (zonesCatalog ?? []);
    return list.map((z) => z.name).filter(Boolean);
  }, [zonesCatalog, sku, item.extras, extrasCatalog]);

  const setClientFabric = (checked) => {
    onChange({ client_fabric: checked });
    // Буфер знает признак: garmentPatch не перепишет ткань позиции клиента
    useStore.setState({ clientFabric: checked });
  };
  // Подложка нового нанесения — по цвету изделия: на чёрном не «белое» (обход, H-2)
  const addPrint = () => {
    const print = newSalesPrint({
      on: item.kind === 'sku' ? 'cut' : 'finished',
      textile: textileOfItem(item, { suppliers: suppliers ?? [], fabricsCatalog: fabricsCatalog ?? [] }),
    });
    setOpenPrints((prev) => new Set(prev).add(print.key));
    onChange({ prints: [...item.prints, print] });
  };
  const togglePrint = (key) => setOpenPrints((prev) => {
    const next = new Set(prev);
    if (!next.delete(key)) next.add(key);
    return next;
  });
  const setPrint = (i, patch) => onChange({ prints: item.prints.map((p, j) => (j === i ? { ...p, ...patch } : p)) });
  const setLabel = (i, patch) => onChange({ labels: item.labels.map((l, j) => (j === i ? { ...l, ...patch } : l)) });
  const colors = item.size_grid.rows.length;

  const done = Object.fromEntries(readySteps(item).map((s) => [s.key, s.done]));
  const names = { extras: (code) => extrasCatalog?.find((e) => e.code === code)?.name ?? code };
  const toggle = (key) => (isOpen) => setOpen((prev) => {
    const next = new Set(prev);
    if (isOpen) next.add(key); else next.delete(key);
    return next;
  });
  // Обязательные (модель, ткань, тираж) просят заполнить, остальные — по желанию
  const section = (key, icon, title, empty, filled) => ({
    id: sectionId(key),
    icon,
    title,
    empty,
    state: filled ? 'done' : (key in done ? 'todo' : 'later'),
    open: open.has(key),
    onToggle: toggle(key),
  });
  const customTitle = (title) => <>{title} <span className={`${ui.badge} ${ui.info} ${styles.tag}`}>кастом</span></>;
  // Сумма за штуку — только когда каждое нанесение идёт на весь тираж, иначе складывать нечего
  const itemTotal = itemQty(item);
  const printPrices = item.prints.map((p) => price?.prints.find((x) => x.key === p.key));
  const printSum = printPrices.every((x) => x?.unit != null && x.qty === itemTotal)
    ? printPrices.reduce((sum, x) => sum + x.unit, 0)
    : 0;

  return (
    <div className={styles.itemTab}>
      <div className={styles.modeRow}>
        <div className={kit.seg} role="radiogroup" aria-label="Подробность">
          {[[false, 'Стандарт'], [true, 'Кастом']].map(([value, label]) => (
            <button key={label} type="button" role="radio" aria-checked={custom === value} onClick={() => setCustom(value)}>
              {label}
            </button>
          ))}
        </div>
        <p className={kit.muted}>
          {custom
            ? 'Кастом: плюс поля ТЗ для\u00a0кроя, пошива и\u00a0упаковки.'
            : 'Стандарт: модель, ткань, размеры и\u00a0нанесения — цена сразу.'}
        </p>
      </div>

      {!bufferable && (
        <div className={`${kit.note} ${kit.noteWarn} ${styles.splitNotice}`} role="note">
          <p className={styles.splitText}>
            В&nbsp;позиции {colors} {pluralize(colors, 'цвет', 'цвета', 'цветов')} — разнесите по&nbsp;цветам, чтобы править изделие
          </p>
          {!readOnly && (
            <button type="button" className={`${ui.btn} ${ui.primary}`} onClick={() => onSplit(item.key)}>
              Разнести по цветам
            </button>
          )}
        </div>
      )}

      <div className={`${kit.card} ${kit.sections}`}>
        {bufferable && (
          <>
            <Section
              {...section('model', 'shirt', 'Модель', 'Не\u00a0выбрана', done.model)}
              chips={[item.product_type, item.kind === 'sku' && item.sku_code, item.fit && `${item.fit[0].toUpperCase()}${item.fit.slice(1)} fit`].filter(Boolean)}
            >
              <GarmentModel readOnly={readOnly} />
            </Section>
            <Section {...section('fabric', 'swatch', 'Ткань и\u00a0цвет', 'Не\u00a0выбраны', done.fabric)} chips={sectionChips('fabric', item, names)}>
              <GarmentFabric clientFabric={item.client_fabric} onClientFabric={setClientFabric} readOnly={readOnly} />
            </Section>
            <Section {...section('sizes', 'ruler', 'Размеры и\u00a0тираж', 'Тираж не\u00a0задан', done.sizes)} chips={sectionChips('sizes', item, names)}>
              <GarmentSizes readOnly={readOnly} />
            </Section>
          </>
        )}

        <Section {...section('prints', 'printer', 'Нанесения', 'Без нанесений', item.prints.length > 0)} chips={sectionChips('prints', item, names)}>
          {item.prints.length === 0 && (
            <p className={styles.emptyPrints}>
              <b>Нанесений пока нет</b>
              <span>Бланк без принта&nbsp;— тоже нормальный заказ.</span>
            </p>
          )}
          {item.prints.length > 0 && (
            <div className={styles.lines}>
              {item.prints.map((p, i) => (
                <PrintLine
                  key={p.key}
                  print={p}
                  index={i}
                  open={openPrints.has(p.key)}
                  onToggle={() => togglePrint(p.key)}
                  readOnly={readOnly}
                  itemSizes={item.size_grid.sizes}
                  zones={zones}
                  unitPrice={printPrices[i]?.unit ?? null}
                  qty={printPrices[i]?.qty ?? 0}
                  onChange={(patch) => setPrint(i, patch)}
                  onRemove={() => onChange({ prints: item.prints.filter((_, j) => j !== i) })}
                  placed={hasPlacedLayout(p.layout, item.flat_id)}
                  onOpenDesign={readOnly || !onOpenDesign ? undefined : () => onOpenDesign(p.key)}
                  designViewOnly={compact}
                />
              ))}
              <p className={styles.linesTotal}>
                {printSum > 0 && <><b>+{rub(printSum)} за&nbsp;штуку</b> за&nbsp;</>}
                {item.prints.length}&nbsp;{pluralize(item.prints.length, 'нанесение', 'нанесения', 'нанесений')}
              </p>
            </div>
          )}
          {!readOnly && (
            <div className={styles.actions}>
              <button type="button" className={`${ui.btn} ${ui.sm}`} onClick={addPrint}>
                + Нанесение
              </button>
              {onOpenDesign && (
                <button type="button" className={`${ui.btn} ${ui.sm}`} onClick={() => onOpenDesign()}>
                  <Icon name="pencil" />Открыть редактор
                </button>
              )}
            </div>
          )}
        </Section>

        {bufferable && (
          <Section {...section('extras', 'sparkles', 'Обработки', 'Без обработок', item.extras.length > 0)} chips={sectionChips('extras', item, names)}>
            <GarmentExtras readOnly={readOnly} />
          </Section>
        )}

        {/* Строки v4 сами про «только чтение» не знают — их закрывает fieldset */}
        <Section {...section('labels', 'tag', 'Бирки', 'Без бирок', item.labels.length > 0)} chips={sectionChips('labels', item, names)}>
          <fieldset className={kit.fieldset} disabled={readOnly}>
            {item.labels.length === 0 && readOnly && <p className={kit.muted}>Без бирок.</p>}
            {item.labels.map((l, i) => (
              <LabelRow
                key={l.key}
                label={l}
                index={i}
                onChange={(patch) => setLabel(i, patch)}
                onRemove={() => onChange({ labels: item.labels.filter((_, j) => j !== i) })}
              />
            ))}
            {!readOnly && (
              <button type="button" className={`${ui.btn} ${ui.sm} ${styles.add}`} onClick={() => onChange({ labels: [...item.labels, newSalesLabel()] })}>
                + Бирка
              </button>
            )}
          </fieldset>
        </Section>

        {custom && (
          <Section
            {...section('tz', 'cut', customTitle('Крой и\u00a0пошив для\u00a0ТЗ'), 'Как в\u00a0модели', !!(item.trim_material || item.cutting_note || item.sewing_note))}
            chips={[item.trim_material, item.cutting_note && 'Заметки кроя', item.sewing_note && 'Заметки пошива'].filter(Boolean)}
          >
            <fieldset className={kit.fieldset} disabled={readOnly}>
              <div className={kit.fields}>
                <label className={kit.field}>Полотно для ТЗ
                  <input className={kit.input} value={item.main_fabric} onChange={(e) => onChange({ main_fabric: e.target.value })} placeholder="Кулирка, 100% хлопок, 180 г/м²" />
                </label>
                <label className={kit.field}>Цвет полотна / поставщик
                  <input className={kit.input} value={item.color_supplier} onChange={(e) => onChange({ color_supplier: e.target.value })} placeholder="Чёрный / Медас" />
                </label>
                <label className={kit.field}>Отделка
                  <input className={kit.input} value={item.trim_material} onChange={(e) => onChange({ trim_material: e.target.value })} placeholder="Рибана 1×1" />
                </label>
                <label className={kit.field}>Крой
                  <input className={kit.input} value={item.fit} onChange={(e) => onChange({ fit: e.target.value })} />
                </label>
                <label className={`${kit.field} ${kit.wide}`}>Заметки кроя
                  <textarea className={kit.input} value={item.cutting_note} onChange={(e) => onChange({ cutting_note: e.target.value })} />
                </label>
                <label className={`${kit.field} ${kit.wide}`}>Заметки пошива
                  <textarea className={kit.input} value={item.sewing_note} onChange={(e) => onChange({ sewing_note: e.target.value })} />
                </label>
                <label className={`${kit.field} ${kit.wide}`}>Бирки — общий комментарий
                  <input className={kit.input} value={item.labels_note} onChange={(e) => onChange({ labels_note: e.target.value })} />
                </label>
              </div>
            </fieldset>
          </Section>
        )}

        {custom && (
          <Section
            {...section('pack', 'box', customTitle('Упаковка позиции'), 'Как в\u00a0заказе', item.packaging !== 'inherit')}
            chips={item.packaging !== 'inherit' ? [packOptions.find((o) => o.key === item.packaging)?.label ?? item.packaging] : []}
          >
            <fieldset className={kit.fieldset} disabled={readOnly}>
              <PackOptions value={item.packaging} options={packOptions} onChange={(packaging) => onChange({ packaging })} />
              <div className={kit.fields}>
                <label className={kit.field}>Ширина, мм
                  <input className={kit.input} type="number" min="1" value={item.packaging_width_mm ?? ''} onChange={(e) => onChange({ packaging_width_mm: toMm(e.target.value) })} />
                </label>
                <label className={kit.field}>Высота, мм
                  <input className={kit.input} type="number" min="1" value={item.packaging_height_mm ?? ''} onChange={(e) => onChange({ packaging_height_mm: toMm(e.target.value) })} />
                </label>
                <label className={kit.field}>Место стикера
                  <input className={kit.input} value={item.sticker_place} onChange={(e) => onChange({ sticker_place: e.target.value })} />
                </label>
                <label className={kit.field}>Требования к&nbsp;упаковке
                  <input className={kit.input} value={item.packaging_note} onChange={(e) => onChange({ packaging_note: e.target.value })} />
                </label>
              </div>
            </fieldset>
          </Section>
        )}
      </div>
    </div>
  );
}
