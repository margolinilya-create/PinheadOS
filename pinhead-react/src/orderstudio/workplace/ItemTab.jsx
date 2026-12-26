import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '../../ui/Icon';
import { Section } from '../../ui/kit';
import kit from '../../ui/kit.module.css';
import ui from '../../ui/theme.module.css';
import { useShallow } from 'zustand/react/shallow';
import { useStore } from '../../store/useStore';
import { zonesForSku } from '../../utils/skuRules';
import { pluralize } from '../../utils/i18n';
import { typograph } from '../../utils/typograph';
import { fabricDisplayName } from '../../utils/displayNames';
import { useSalesStore } from '../store/useSalesStore';
import { labelTitle } from '../catalog/labels';
import { newSalesPrint } from '../model/factory';
import { PACK_PRINT_NAME, customName, customsAllowed, packProblem, patchSpec } from '../model/itemSpec';
import { sectionId } from '../model/itemHref';
import { leadDaysOf } from '../model/printMethods';
import { textileOfItem } from '../model/garmentTextile';
import PrintLine from './PrintLine';
import LabelCards from '../screens/LabelCards';
import { rub, usePackagingOptions } from '../screens/labels';
import { hasPlacedLayout } from '../design/model/layoutMark';
import { bindBuffer, canLoadIntoBuffer, loadItemIntoBuffer } from './itemBuffer';
import { GarmentExtras, GarmentFabric, GarmentModel, GarmentSizes } from './GarmentPanel';
import PackFields from './PackFields';
import { CustomsFields, HardwareFields, ModelMode } from './SpecFields';
import TzFields from './TzFields';
import { itemQty, readySteps, sectionChips } from './itemSummary';
import QtyScale from './QtyScale';
import ItemPriceDetails from './ItemPriceDetails';
import styles from './ItemTab.module.css';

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

/** Замечание цены о малом тираже — у своей техники */
const LOW_QTY_ISSUE = { silkscreen: 'screen_low_qty', embroidery: 'emb_low_qty' };

/** Первый незаполненный обязательный раздел */
const firstTodo = (item) => readySteps(item).find((s) => !s.done)?.key ?? null;

/**
 * Вкладка «Изделие» рабочего места (конструктор изделия, 10.12): одна карточка
 * с разделами-строками — свёрнутый показывает пометками, что внутри. Итог
 * заказа рисует родитель. `section` — раздел, который просит раскрыть ссылка
 * чек-листа или цены; показывает его тоже родитель.
 * Все правки — по `item.key` (`onChange(patch)` родителя).
 *
 * Нажатие на нанесение сразу открывает редактор на нём, поля строки — отдельной
 * стрелкой (`PrintLine`). Нанесение, стоящее на холсте (веха 5а), — строка `placed`:
 * зона и мм только для чтения. ≤ 760 px холст только смотрят (`designViewOnly`).
 * Признак — без zod (`layoutMark`): zod в оболочку Order не идёт.
 */
export default function ItemTab({ item, price, readOnly, compact = false, onChange, onSplit, onOpenDesign, section: asked = null }) {
  const bufferable = canLoadIntoBuffer(item);
  const packOptions = usePackagingOptions();
  useItemBuffer(item.key, bufferable, readOnly);
  // Разделы идут по порядку: заполнили обязательный — сам раскрывается следующий, открытые не закрываются.
  // Кроме первого выбора модели: каталог сворачивается, и ткань сразу под рукой (прототип)
  const todo = firstTodo(item);
  const [open, setOpen] = useState(() => new Set(todo ? [todo] : []));
  const [seenTodo, setSeenTodo] = useState(todo);
  if (todo !== seenTodo) {
    setSeenTodo(todo);
    if (todo) setOpen((prev) => new Set([...prev].filter((k) => k !== 'model' || seenTodo !== 'model')).add(todo));
  }
  const lastTodo = useRef(todo);
  useEffect(() => {
    const from = lastTodo.current;
    lastTodo.current = todo;
    if (from !== 'model' || !todo) return;
    const next = document.getElementById(sectionId(todo));
    next?.querySelector('summary')?.focus({ preventScroll: true });
    next?.scrollIntoView?.({ block: 'start' });
  }, [todo]);
  const [seenAsked, setSeenAsked] = useState(null);
  if (asked !== seenAsked) {
    setSeenAsked(asked);
    if (asked) setOpen((prev) => new Set(prev).add(asked));
  }
  // Раскрытые строки нанесений (правка строки)
  const [openPrints, setOpenPrints] = useState(() => new Set());

  const { skuCatalog, zonesCatalog, extrasCatalog, suppliers, fabricsCatalog, labelLibrary } = useStore(useShallow((s) => ({
    skuCatalog: s.skuCatalog,
    zonesCatalog: s.zonesCatalog,
    extrasCatalog: s.extrasCatalog,
    suppliers: s.suppliers,
    fabricsCatalog: s.fabricsCatalog,
    labelLibrary: s.labelLibrary,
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
  const setSpec = (patch) => onChange({ spec: patchSpec(item.spec, patch) });
  const packPrint = item.packaging === 'zip' && !!item.spec.pack_print;
  const packIssue = packProblem(item, item.packaging);
  const setPrint = (i, patch) => onChange({ prints: item.prints.map((p, j) => (j === i ? { ...p, ...patch } : p)) });
  const colors = item.size_grid.rows.length;

  const done = Object.fromEntries(readySteps(item).map((s) => [s.key, s.done]));
  const names = {
    fabric: (code) => fabricDisplayName(code, fabricsCatalog),
    extras: (code) => extrasCatalog?.find((e) => e.code === code)?.name ?? code,
    label: (l) => typograph(labelTitle(labelLibrary, l)),
  };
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
  // Сумма за штуку — только когда каждое нанесение идёт на весь тираж, иначе складывать нечего
  const itemTotal = itemQty(item);
  const printPrices = item.prints.map((p) => price?.prints.find((x) => x.key === p.key));
  const printSum = printPrices.every((x) => x?.unit != null && x.qty === itemTotal)
    ? printPrices.reduce((sum, x) => sum + x.unit, 0)
    : 0;
  const leadDays = leadDaysOf(item.prints.map((p) => p.method));

  return (
    <div className={styles.itemTab}>
      {!bufferable && (
        <div className={`${kit.note} ${kit.noteWarn} ${styles.splitNotice}`} role="note">
          <p className={styles.splitText}>
            В&nbsp;изделии {colors} {pluralize(colors, 'цвет', 'цвета', 'цветов')} — разнесите по&nbsp;цветам, чтобы править изделие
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
              chips={[item.spec.mode === 'custom' && 'Кастом', item.product_type, item.kind === 'sku' && item.sku_code].filter(Boolean)}
            >
              <ModelMode item={item} readOnly={readOnly} onSpec={setSpec} />
              <GarmentModel readOnly={readOnly} />
            </Section>
            <Section {...section('fabric', 'swatch', 'Ткань и\u00a0цвет', 'Не\u00a0выбраны', done.fabric)} chips={sectionChips('fabric', item, names)}>
              <GarmentFabric clientFabric={item.client_fabric} onClientFabric={setClientFabric} readOnly={readOnly} />
            </Section>
            <Section {...section('sizes', 'ruler', 'Размеры и\u00a0тираж', 'Тираж не\u00a0задан', done.sizes)} chips={sectionChips('sizes', item, names)}>
              <GarmentSizes readOnly={readOnly}>
                <QtyScale item={item} unit={price?.unit ?? 0} />
                {price?.unit > 0 && <ItemPriceDetails price={price} />}
              </GarmentSizes>
            </Section>
          </>
        )}

        <Section {...section('prints', 'printer', 'Нанесения', 'Без нанесений', item.prints.length > 0)} chips={sectionChips('prints', item, names)}>
          {item.prints.length === 0 && (
            <div className={styles.emptyPrints}>
              <p>
                <b>Нанесений пока нет</b>
                <span>Бланк без&nbsp;принта&nbsp;— тоже нормальный заказ.{onOpenDesign && !compact && !readOnly && <> Места, макеты и&nbsp;технику выберете в&nbsp;редакторе.</>}</span>
              </p>
              {!readOnly && (
                <button type="button" className={`${ui.btn} ${ui.primary}`} onClick={onOpenDesign && !compact ? () => onOpenDesign() : addPrint}>
                  <Icon name="plus" />Добавить нанесение
                </button>
              )}
              {readOnly && onOpenDesign && (
                <button type="button" className={`${ui.btn} ${ui.sm}`} onClick={() => onOpenDesign()}><Icon name="eye" />Посмотреть нанесения</button>
              )}
            </div>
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
                  lowQty={!!price?.issues.includes(LOW_QTY_ISSUE[p.method])}
                  onChange={(patch) => setPrint(i, patch)}
                  onRemove={() => onChange({ prints: item.prints.filter((_, j) => j !== i) })}
                  placed={hasPlacedLayout(p.layout, item.flat_id)}
                  onOpenDesign={onOpenDesign && (() => onOpenDesign(p.key))}
                  designViewOnly={compact}
                />
              ))}
              <div className={styles.linesFoot}><p className={styles.linesTotal}>
                {printSum > 0 && <><b>+{rub(printSum)} за&nbsp;штуку</b> за&nbsp;</>}
                {item.prints.length}&nbsp;{pluralize(item.prints.length, 'нанесение', 'нанесения', 'нанесений')}
                {leadDays != null && <small>Срок по&nbsp;технике до&nbsp;{leadDays}&nbsp;раб.&nbsp;дн.</small>}
              </p>
              {onOpenDesign && (
                <button type="button" className={`${ui.btn} ${ui.sm}`} onClick={() => onOpenDesign()}>
                  {readOnly || compact ? <><Icon name="eye" />Посмотреть нанесения</> : <><Icon name="pencil" />Открыть редактор</>}
                </button>
              )}</div>
            </div>
          )}
          {/* Место, которого нет на чертеже, или изделие без чертежа: поля без холста */}
          {!readOnly && (item.prints.length > 0 || !compact) && (
            <button type="button" className={styles.offCanvas} onClick={addPrint}>
              {compact ? 'Ещё нанесение' : 'Нанесение без холста'}
            </button>
          )}
        </Section>

        {bufferable && (
          <Section {...section('extras', 'sparkles', 'Обработки', 'Без обработок', item.extras.length > 0)} chips={sectionChips('extras', item, names)}>
            <GarmentExtras readOnly={readOnly} />
            <HardwareFields item={item} readOnly={readOnly} onSpec={setSpec} />
          </Section>
        )}

        {bufferable && customsAllowed(sku?.category) && (
          <Section
            {...section('customs', 'paintbrush', 'Дополнительная кастомизация', 'Без кастомизации', !!item.spec.customs)}
            chips={(item.spec.customs ?? []).map(customName)}
          >
            <CustomsFields item={item} readOnly={readOnly} onSpec={setSpec} />
          </Section>
        )}

        <Section {...section('labels', 'tag', 'Бирки', 'Без бирок', item.labels.length > 0)} chips={sectionChips('labels', item, names)}>
          <LabelCards labels={item.labels} readOnly={readOnly} onChange={(labels) => onChange({ labels })} brandPrice={item.spec.brand_price ?? null} onBrandPrice={(v) => setSpec({ brand_price: v })} />
        </Section>

        <Section
          {...section('tz', 'cut', 'Крой и\u00a0пошив для\u00a0ТЗ', 'Как в\u00a0модели', !!(item.trim_material || item.cutting_note || item.sewing_note || item.client_pattern || item.model_description || item.labels_note || item.tz_comment))}
          chips={[item.client_pattern, item.trim_material, item.model_description && 'Описание модели', item.tz_comment && 'Особенности', item.cutting_note && 'Заметки кроя', item.sewing_note && 'Заметки пошива', item.labels_note && 'Комментарий к\u00a0биркам'].filter(Boolean)}
        >
          <TzFields item={item} readOnly={readOnly} asked={asked === 'tz'} onChange={onChange} />
        </Section>

        <Section
          {...section('pack', 'box', 'Упаковка изделия', 'Как в\u00a0заказе', item.packaging !== 'inherit')}
          {...(packIssue && { state: 'todo' })}
          chips={item.packaging !== 'inherit' ? [packPrint ? PACK_PRINT_NAME : packOptions.find((o) => o.key === item.packaging)?.label ?? item.packaging] : []}
        >
          <PackFields item={item} readOnly={readOnly} asked={asked === 'pack'} issue={packIssue} onChange={onChange} />
        </Section>
      </div>
    </div>
  );
}
