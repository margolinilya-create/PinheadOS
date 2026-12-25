import { useId } from 'react';
import { useStore } from '../../store/useStore';
import { getPrices } from '../../utils/pricing';
import { EMB_DOP_LABELS, embDopOf } from '../../utils/printRules';
import { FLEX_MAX_COLORS, SCREEN_MAX_COLORS } from '../../utils/pricingCore';
import { METHOD_LABELS, METHOD_ORDER, SCREEN_EFFECTS, EMBROIDERY_EFFECTS, rub } from './labels';
import BufferedInput from './BufferedInput';
import PrintArt from './PrintArt';
import { formatPantone, parseIntIn, parsePantone } from './fieldParse';
import { offsetText } from '../model/printOffset';
import { isContracted, methodSizeIssue } from '../model/printMethods';
import { zoneIdByName } from '../catalog/tzRows';
import { Select } from '../../ui/kit';
import { Icon } from '../../ui/Icon';
import kit from '../../ui/kit.module.css';
import ui from '../../ui/theme.module.css';
import styles from './ItemRows.module.css';

const toInt = (v) => {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) && n > 0 ? n : null;
};

/**
 * Снятая зона справочника (`active: false`, веха 5б), выбранная в нанесении:
 * название сравнивается без регистра и пробелов по краям; нет — `null`
 */
function retiredZoneOf(zonesCatalog, zone) {
  const key = (zone || '').trim().toLowerCase();
  if (!key || !Array.isArray(zonesCatalog)) return null;
  return zonesCatalog.find((z) => z.active === false && (z.name || '').trim().toLowerCase() === key) ?? null;
}

/**
 * Нанесение позиции v4: техника, зона, группа размеров, мм, цвета, Pantone,
 * эффект, на крое / на готовом. Цена за штуку — из расчёта (`unitPrice`).
 *
 * Веха 5а (задача 6б):
 * - `placed` — нанесение стоит на холсте вкладки «Дизайн»: зона, мм и отступ
 *   только для чтения (их пишет холст), ссылка «Изменить на холсте»;
 *   иначе при `onOpenDesign` — «Поставить на изделие →»;
 * - `designViewOnly` — холст только для просмотра (≤ 760 px): у строки на
 *   холсте «Открыть на холсте», у остальных ссылки нет — действия не будет;
 * - `embedded` — строка под инспектором холста: техники, зоны, мм и кнопки
 *   удаления нет (они в инспекторе; удаление строки — только на «Изделии»).
 *
 * Файл макета у строки без холста — `PrintArt`; на холсте файлом управляет он сам.
 *
 * Веха 5б (задача 4): зона, снятая в справочнике, новым позициям
 * не предлагается (`zonesForSku`), но выбранная в этом нанесении остаётся —
 * в списке с пометкой «снята» и с подписью у поля (как снятый цвет вехи 4).
 */
export default function PrintRow({
  print, index, itemSizes, zones, unitPrice, qty, onChange, onRemove, placed = false, embedded = false, onOpenDesign, designViewOnly = false, readOnly = false,
}) {
  const id = useId();
  const zonesCatalog = useStore((s) => s.zonesCatalog);
  const retired = retiredZoneOf(zonesCatalog, print.zone);
  const m = print.method;
  const prices = useStore((s) => s.prices) ?? getPrices();
  const needsColors = m === 'silkscreen' || m === 'heat_transfer';
  // Потолок — тот же, что у формулы: больше цветов в ТЗ, чем в цене, не уходит
  const maxColors = m === 'heat_transfer' ? FLEX_MAX_COLORS : SCREEN_MAX_COLORS;
  const needsTextile = m === 'silkscreen' || m === 'dtg';
  const effects = m === 'silkscreen' ? SCREEN_EFFECTS : m === 'embroidery' ? EMBROIDERY_EFFECTS : null;
  // Пределы техники (B3) — подсказка у полей Ш×В; живой регион есть всегда, чтобы читалка его заметила
  const sizeIssue = methodSizeIssue(m, print.width_mm, print.height_mm, isContracted(print));
  const sizeHint = sizeIssue ? sizeIssue.text[0].toUpperCase() + sizeIssue.text.slice(1) : '';
  const sizeRef = sizeIssue ? `${id}-size` : undefined;

  const toggleSize = (s) => onChange({
    sizes: print.sizes.includes(s) ? print.sizes.filter((x) => x !== s) : [...print.sizes, s],
  });

  return (
    <div className={styles.row}>
      <div className={styles.head}>
        <span className={styles.title}>{[`Нанесение ${index + 1}`, METHOD_LABELS[m]].filter(Boolean).join(', ')}</span>
        <span className={styles.tools}>
          <span className={kit.muted}>{unitPrice != null ? `${rub(unitPrice)} × ${qty.toLocaleString('ru-RU')} шт.` : ''}</span>
          {onOpenDesign && (placed || !designViewOnly) && (
            <button type="button" className={`${ui.btn} ${ui.sm}`} onClick={onOpenDesign}>
              {designViewOnly ? 'Открыть на холсте' : placed ? 'Изменить на холсте' : 'Поставить на изделие →'}
            </button>
          )}
          {!embedded && onRemove && (
            <button type="button" className={`${kit.iconBtn} ${kit.danger}`} aria-label="Удалить" title="Удалить" onClick={onRemove}><Icon name="trash" /></button>
          )}
        </span>
      </div>
      {placed && !embedded && (
        <p className={kit.muted}>
          Зона, размер и&nbsp;отступ заданы на&nbsp;холсте{offsetText(print) ? `: отступ ${offsetText(print)}` : ''}.
        </p>
      )}
      <div className={kit.fields}>
        {!embedded && (
          <>
            <label className={kit.field} htmlFor={`${id}-method`}>Техника
              <Select id={`${id}-method`} value={m} onChange={(e) => onChange({ method: e.target.value, special: '' })}>
                {METHOD_ORDER.map((k) => <option key={k} value={k}>{METHOD_LABELS[k]}</option>)}
              </Select>
            </label>
            <label className={kit.field}>Зона
              <input
                className={kit.input}
                list={`${id}-zones`}
                value={print.zone}
                readOnly={placed}
                onChange={(e) => onChange({ zone: e.target.value, zone_id: zoneIdByName(e.target.value, zonesCatalog) })}
                placeholder="Грудь, спина, рукав…"
                aria-describedby={retired ? `${id}-retired` : undefined}
              />
              <datalist id={`${id}-zones`}>
                {zones.map((z) => <option key={z} value={z} />)}
                {retired && !zones.includes(retired.name) && <option value={retired.name} label={`${retired.name} (снята)`} />}
              </datalist>
            </label>
            <label className={kit.field}>Ширина, мм
              <input className={kit.input} type="number" min="1" value={print.width_mm ?? ''} readOnly={placed} aria-describedby={sizeRef} onChange={(e) => onChange({ width_mm: toInt(e.target.value) })} />
            </label>
            <label className={kit.field}>Высота, мм
              <input className={kit.input} type="number" min="1" value={print.height_mm ?? ''} readOnly={placed} aria-describedby={sizeRef} onChange={(e) => onChange({ height_mm: toInt(e.target.value) })} />
            </label>
          </>
        )}
        {needsColors && (
          <label className={kit.field}>Цветов
            <BufferedInput className={kit.input} inputMode="numeric" value={print.colors} format={String} parse={parseIntIn(1, maxColors)} onCommit={(colors) => onChange({ colors })} />
          </label>
        )}
        {needsTextile && (
          <label className={kit.field} htmlFor={`${id}-textile`}>Изделие
            <Select id={`${id}-textile`} value={print.textile} onChange={(e) => onChange({ textile: e.target.value })}>
              <option value="white">Белое / светлое</option>
              <option value="color">Цветное (подложка)</option>
            </Select>
          </label>
        )}
        {/* Заполнение в прайсе одно на всех — в нанесении его не спрашиваем */}
        {m === 'embroidery' && !prices.embFill && (
          <label className={kit.field}>Заполнение, %
            <BufferedInput className={kit.input} inputMode="numeric" value={Math.round(print.fill * 100)} format={String} parse={parseIntIn(10, 100)} onCommit={(pct) => onChange({ fill: pct / 100 })} />
          </label>
        )}
        {effects && (
          <label className={kit.field} htmlFor={`${id}-special`}>Эффект
            <Select id={`${id}-special`} value={print.special} onChange={(e) => onChange({ special: e.target.value })}>
              {effects.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}
            </Select>
          </label>
        )}
        {m === 'embroidery' && (
          <label className={kit.field} htmlFor={`${id}-dop`}>Доп
            <Select
              id={`${id}-dop`}
              value={embDopOf(print.effects)}
              onChange={(e) => onChange({ effects: [...print.effects.filter((f) => !(f in EMB_DOP_LABELS)), e.target.value].filter(Boolean) })}
            >
              <option value="">Нет</option>
              {Object.entries(EMB_DOP_LABELS).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
            </Select>
          </label>
        )}
        <label className={kit.field}>Pantone (через запятую)
          <BufferedInput
            className={kit.input}
            value={print.pantone}
            format={formatPantone}
            parse={parsePantone}
            onCommit={(pantone) => onChange({ pantone })}
            placeholder="186 C, Black C"
          />
        </label>
        <label className={kit.field} htmlFor={`${id}-on`}>Где наносим
          <Select id={`${id}-on`} value={print.on} onChange={(e) => onChange({ on: e.target.value })}>
            <option value="finished">На готовом изделии</option>
            <option value="cut">На крое</option>
          </Select>
        </label>
        <label className={kit.field}>Отступ / привязка
          <input className={kit.input} value={print.offset_note} onChange={(e) => onChange({ offset_note: e.target.value })} placeholder="8 см от горловины" />
        </label>
        <label className={kit.field}>Ссылка на макет
          <input className={kit.input} value={print.artwork_url} onChange={(e) => onChange({ artwork_url: e.target.value })} placeholder="https://…" />
        </label>
      </div>
      {!placed && !embedded && <PrintArt print={print} readOnly={readOnly} />}
      <p id={`${id}-size`} role="status" data-size-hint className={`${kit.muted}`}>{sizeHint}</p>
      {retired && !embedded && (
        <p id={`${id}-retired`} className={kit.muted}>
          Зона «{retired.name}» снята&nbsp;— новым изделиям не&nbsp;предлагается, в&nbsp;этом заказе остаётся
        </p>
      )}
      {itemSizes.length > 0 && (
        <div className={styles.sizes}>
          <span className={kit.muted}>Размеры нанесения:</span>
          {itemSizes.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={print.sizes.includes(s)}
              className={kit.group}
              onClick={() => toggleSize(s)}
            >
              {s}
            </button>
          ))}
          <span className={kit.muted}>{print.sizes.length === 0 ? 'все размеры' : ''}</span>
        </div>
      )}
      <label className={kit.field}>Комментарий
        <input className={kit.input} value={print.comment} onChange={(e) => onChange({ comment: e.target.value })} />
      </label>
    </div>
  );
}
