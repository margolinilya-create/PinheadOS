import { useEffect, useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useStore } from '../../store/useStore';
import { zonesForSku } from '../../utils/skuRules';
import { pluralize } from '../../utils/i18n';
import { useSalesStore } from '../store/useSalesStore';
import { newSalesLabel, newSalesPrint } from '../model/factory';
import { textileOfItem } from '../model/garmentTextile';
import PrintRow from '../screens/PrintRow';
import LabelRow from '../screens/LabelRow';
import { usePackagingOptions } from '../screens/labels';
import { hasPlacedLayout } from '../design/model/layoutMark';
import { bindBuffer, canLoadIntoBuffer, loadItemIntoBuffer } from './itemBuffer';
import { GarmentExtras, GarmentFabric, GarmentModel, GarmentSizes } from './GarmentPanel';
import ItemSection from './ItemSection';
import ItemAside from './ItemAside';
import { readySteps, sectionChips } from './itemSummary';
import sales from '../screens/Sales.module.css';
import styles from './Workplace.module.css';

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

/**
 * Вкладка «Изделие» рабочего места (конструктор изделия, 10.12): разделы
 * карточками — свёрнутый показывает пометками, что внутри; справа итог
 * позиции (`ItemAside`). «Стандарт» — модель, ткань, размеры, нанесения,
 * обработки, бирки; «Кастом» добавляет поля ТЗ для кроя, пошива и упаковки.
 * Режим — вид экрана, в заказ не пишется. Все правки — по `item.key`
 * (`onChange(patch)` родителя).
 *
 * Нанесение, стоящее на холсте вкладки «Дизайн» (веха 5а), — строка
 * `placed`: зона и мм только для чтения, ссылка «Изменить на холсте»
 * (`onOpenDesign`). ≤ 760 px холст только смотрят: у строки на холсте
 * «Открыть на холсте», у остальных ссылки нет (`designViewOnly`). Заказ только
 * для чтения — ссылки нет вовсе: строки закрыты `fieldset disabled`, кнопка
 * в нём была бы мёртвой, а вкладка «Дизайн» рядом. Признак — без zod (`layoutMark`): zod в оболочку Order не идёт.
 */
export default function ItemTab({ item, price, readOnly, compact = false, onChange, onSplit, onOpenDesign, onOpenSummary }) {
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
  const addPrint = () => onChange({
    prints: [...item.prints, newSalesPrint({
      on: item.kind === 'sku' ? 'cut' : 'finished',
      textile: textileOfItem(item, { suppliers: suppliers ?? [], fabricsCatalog: fabricsCatalog ?? [] }),
    })],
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
  const section = (key, title, empty, extra = {}) => ({
    id: sectionId(key),
    title,
    empty,
    open: open.has(key),
    onToggle: toggle(key),
    ...extra,
  });
  const openSection = (key) => {
    setOpen((prev) => new Set(prev).add(key));
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    requestAnimationFrame(() => {
      const el = document.getElementById(sectionId(key));
      el?.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' });
      el?.querySelector('summary')?.focus({ preventScroll: true });
    });
  };

  return (
    <div className={styles.itemTab}>
      <div className={styles.itemCol}>
        <div className={styles.modeRow}>
          <div className={styles.mode} role="radiogroup" aria-label="Подробность">
            {[[false, 'Стандарт'], [true, 'Кастом']].map(([value, label]) => (
              <button
                key={label}
                type="button"
                role="radio"
                aria-checked={custom === value}
                className={styles.modeBtn}
                onClick={() => setCustom(value)}
              >
                {label}
              </button>
            ))}
          </div>
          <p className={styles.modeHint}>
            {custom
              ? 'Кастом: плюс поля ТЗ для кроя, пошива и упаковки.'
              : 'Стандарт: модель, ткань, размеры и нанесения — цена сразу.'}
          </p>
        </div>

        {!bufferable && (
          <div className={styles.splitNotice} role="note">
            <p className={styles.splitText}>
              В позиции {colors} {pluralize(colors, 'цвет', 'цвета', 'цветов')} — разнесите по цветам, чтобы править изделие
            </p>
            {!readOnly && (
              <button type="button" className="btn btn-primary" onClick={() => onSplit(item.key)}>
                Разнести по цветам
              </button>
            )}
          </div>
        )}

        {bufferable && (
          <>
            <ItemSection {...section('model', 'Модель', 'Не выбрана', {
              done: done.model,
              chips: [item.product_type, item.fit && `${item.fit[0].toUpperCase()}${item.fit.slice(1)} fit`].filter(Boolean),
            })}>
              <GarmentModel readOnly={readOnly} />
            </ItemSection>
            <ItemSection {...section('fabric', 'Ткань и цвет', 'Не выбраны', {
              done: done.fabric,
              chips: sectionChips('fabric', item, names),
            })}>
              <GarmentFabric clientFabric={item.client_fabric} onClientFabric={setClientFabric} readOnly={readOnly} />
            </ItemSection>
            <ItemSection {...section('sizes', 'Размеры и тираж', 'Тираж не задан', {
              done: done.sizes,
              chips: sectionChips('sizes', item, names),
            })}>
              <GarmentSizes readOnly={readOnly} />
            </ItemSection>
          </>
        )}

        {/* Строки v4 сами про «только чтение» не знают — их закрывает fieldset */}
        <fieldset className={styles.fieldset} disabled={readOnly}>
          <div className={styles.itemCol}>
            <ItemSection {...section('prints', 'Нанесения', 'Без нанесений', {
              done: item.prints.length > 0,
              chips: sectionChips('prints', item, names),
            })}>
              {item.prints.map((p, i) => (
                <PrintRow
                  key={p.key}
                  print={p}
                  index={i}
                  itemSizes={item.size_grid.sizes}
                  zones={zones}
                  unitPrice={price?.prints.find((x) => x.key === p.key)?.unit ?? null}
                  qty={price?.prints.find((x) => x.key === p.key)?.qty ?? 0}
                  onChange={(patch) => setPrint(i, patch)}
                  onRemove={() => onChange({ prints: item.prints.filter((_, j) => j !== i) })}
                  placed={hasPlacedLayout(p.layout, item.flat_id)}
                  onOpenDesign={readOnly ? undefined : onOpenDesign}
                  designViewOnly={compact}
                />
              ))}
              {!readOnly && (
                <button type="button" className={sales.add} onClick={addPrint}>
                  + Нанесение
                </button>
              )}
            </ItemSection>

            {bufferable && (
              <ItemSection {...section('extras', 'Обработки', 'Без обработок', {
                done: item.extras.length > 0,
                chips: sectionChips('extras', item, names),
              })}>
                <GarmentExtras readOnly={readOnly} />
              </ItemSection>
            )}

            <ItemSection {...section('labels', 'Бирки', 'Без бирок', {
              done: item.labels.length > 0,
              chips: sectionChips('labels', item, names),
            })}>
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
                <button type="button" className={sales.add} onClick={() => onChange({ labels: [...item.labels, newSalesLabel()] })}>
                  + Бирка
                </button>
              )}
            </ItemSection>

            {custom && (
              <ItemSection {...section('tz', 'Крой и пошив для ТЗ', 'Как в модели', {
                badge: 'кастом',
                chips: [item.trim_material, item.cutting_note && 'Заметки кроя', item.sewing_note && 'Заметки пошива'].filter(Boolean),
              })}>
                <div className={sales.grid2}>
                  <label className={sales.field}>Полотно для ТЗ
                    <input className={sales.input} value={item.main_fabric} onChange={(e) => onChange({ main_fabric: e.target.value })} placeholder="Кулирка, 100% хлопок, 180 г/м²" />
                  </label>
                  <label className={sales.field}>Цвет полотна / поставщик
                    <input className={sales.input} value={item.color_supplier} onChange={(e) => onChange({ color_supplier: e.target.value })} placeholder="Чёрный / Медас" />
                  </label>
                  <label className={sales.field}>Отделка
                    <input className={sales.input} value={item.trim_material} onChange={(e) => onChange({ trim_material: e.target.value })} placeholder="Рибана 1×1" />
                  </label>
                  <label className={sales.field}>Крой
                    <input className={sales.input} value={item.fit} onChange={(e) => onChange({ fit: e.target.value })} />
                  </label>
                </div>
                <label className={sales.field}>Заметки кроя
                  <textarea className={sales.textarea} value={item.cutting_note} onChange={(e) => onChange({ cutting_note: e.target.value })} />
                </label>
                <label className={sales.field}>Заметки пошива
                  <textarea className={sales.textarea} value={item.sewing_note} onChange={(e) => onChange({ sewing_note: e.target.value })} />
                </label>
                <label className={sales.field}>Бирки — общий комментарий
                  <input className={sales.input} value={item.labels_note} onChange={(e) => onChange({ labels_note: e.target.value })} />
                </label>
              </ItemSection>
            )}

            {custom && (
              <ItemSection {...section('pack', 'Упаковка позиции', 'Как в заказе', {
                badge: 'кастом',
                chips: item.packaging !== 'inherit' ? [packOptions.find((o) => o.key === item.packaging)?.label ?? item.packaging] : [],
              })}>
                <div className={sales.grid2}>
                  <label className={sales.field}>Упаковка
                    <select className={sales.select} value={item.packaging} onChange={(e) => onChange({ packaging: e.target.value })}>
                      <option value="inherit">Как в заказе</option>
                      {packOptions.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
                    </select>
                  </label>
                  <label className={sales.field}>Ширина, мм
                    <input className={sales.input} type="number" min="1" value={item.packaging_width_mm ?? ''} onChange={(e) => onChange({ packaging_width_mm: toMm(e.target.value) })} />
                  </label>
                  <label className={sales.field}>Высота, мм
                    <input className={sales.input} type="number" min="1" value={item.packaging_height_mm ?? ''} onChange={(e) => onChange({ packaging_height_mm: toMm(e.target.value) })} />
                  </label>
                  <label className={sales.field}>Место стикера
                    <input className={sales.input} value={item.sticker_place} onChange={(e) => onChange({ sticker_place: e.target.value })} />
                  </label>
                </div>
                <label className={sales.field}>Требования к упаковке
                  <input className={sales.input} value={item.packaging_note} onChange={(e) => onChange({ packaging_note: e.target.value })} />
                </label>
              </ItemSection>
            )}
          </div>
        </fieldset>
      </div>

      <ItemAside
        item={item}
        price={price}
        readOnly={readOnly}
        onChange={onChange}
        onOpenSection={openSection}
        onOpenDesign={onOpenDesign}
        onOpenSummary={onOpenSummary}
      />
    </div>
  );
}
