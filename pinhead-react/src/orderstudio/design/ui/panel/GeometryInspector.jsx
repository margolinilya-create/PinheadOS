import { useEffect, useId, useRef, useState } from 'react';
import { Icon } from '../../../../ui/Icon';
import kit from '../../../../ui/kit.module.css';
import { Seg } from '../../../../ui/kit';
import { SUB_METHODS } from './subMethods';
import { rub } from '../../../screens/labels';
import { METHOD_LABELS, METHOD_ORDER, allowedMethods, isContracted, printMethodProfile } from '../../../model/printMethods';
import { offsetText } from '../../../model/printOffset';
import { printQuality } from '../../catalog/dpi';
import MmField from './MmField';
import { techFacts, techLimit, techNotes } from './techFacts';
import Step from './Step';
import {
  horizontalOffset, presetsFor, resized, rotated, sideField, verticalField, whereOf,
  withHorizontalOffset, withPreset,
} from './panelOps';
import ui from '../../../../ui/theme.module.css';
import a11y from '../../../ui/a11y.module.css';
import styles from '../DesignTab.module.css';

/** Подпись качества макета на текущем размере (перенос DM `DpiBadge`) */
function qualityText(pl, profile) {
  const { quality, dpi } = printQuality(pl.asset, pl.width_mm, profile);
  const d = Math.round(dpi ?? 0);
  if (quality === 'vector') return { text: 'Вектор — без потери качества' };
  if (quality === 'good') return { text: `${d} DPI — отличное качество` };
  if (quality === 'mid') return { text: `${d} DPI — приемлемо, лучше от ${profile.dpi?.good ?? 300}`, level: 'warn' };
  if (quality === 'low') return { text: `${d} DPI — печать будет размытой`, level: 'serious' };
  if (quality === 'embroidery' && profile.detail) {
    return { text: `Вышивка: линии от ${profile.detail.minLineMm} мм, текст от ${profile.detail.minTextMm} мм` };
  }
  return null;
}

/** Шаг кнопок «−» и «+»: мм размера, мм отступа, градусы */
const STEP_SIZE = 10;
const STEP_OFFSET = 5;
const STEP_TURN = 5;

const PLACES_OF_WORK = [{ value: false, label: 'У нас' }, { value: true, label: 'На подряде' }];

const frame = ({ maxW, maxH }) => `${maxW}\u00a0×\u00a0${maxH}\u00a0мм`;

/** Как снять предел размера подрядом; уже снят (видно в условиях техники) или своего предела нет — ничего */
function limitNote(print) {
  const { size, ownLimit } = printMethodProfile(print.method);
  if (!size || !ownLimit) return null;
  return isContracted(print)
    ? null
    : `Укажите подрядчика или срок\u00a0— тогда предел ${frame(size)} снимется.`;
}

/**
 * «Где делаем» (вышивка и DTG): у модели нет признака подряда — он виден по
 * заполненным полям; пустые поля после «На подряде» держит локальный выбор
 */
function WhereMade({ print, readOnly, onContract }) {
  const [opened, setOpened] = useState(null);
  const id = useId();
  const sub = isContracted(print) || opened === print.key;
  const limit = limitNote(print);
  const edit = (patch) => {
    setOpened(print.key);
    onContract(patch);
  };
  return (
    <>
      <div className={styles.whereMade}>
        <span className={kit.label} aria-hidden="true">Где делаем</span>
        <Seg
          label="Где делаем"
          value={sub}
          options={PLACES_OF_WORK}
          disabled={readOnly}
          onChange={(next) => {
            setOpened(next ? print.key : null);
            if (!next) onContract({ contractor: '', contractor_days: null });
          }}
        />
      </div>
      {sub && (
        <div className={kit.fields}>
          <label className={kit.field} htmlFor={`${id}-who`}>
            Подрядчик
            <input id={`${id}-who`} className={kit.input} type="text" value={print.contractor} readOnly={readOnly} autoComplete="off"
              onChange={(e) => edit({ contractor: e.target.value })} />
          </label>
          <label className={kit.field} htmlFor={`${id}-days`}>
            Срок, дней
            <input id={`${id}-days`} className={kit.input} type="text" inputMode="numeric" value={print.contractor_days ?? ''} readOnly={readOnly} autoComplete="off"
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, '').slice(0, 3);
                edit({ contractor_days: digits ? Number(digits) : null });
              }} />
          </label>
        </div>
      )}
      {sub && limit && <p className={styles.muted} role="status">{limit}</p>}
    </>
  );
}

/**
 * Инспектор выбранного нанесения (перенос DM `PlacementInspector`, геометрия) —
 * шаги «Техника» и «Расположение»: техника списком (у выбранной — условия, у остальных — чем не
 * подходят), предупреждения, «Где делаем», поля техники (`fields`), пресеты,
 * Ш × В со связью пропорцией (замок), отступы от опоры и от центра, поворот,
 * отражение, качество макета. Правка — `onGeometry(geometry, label, key?)`
 * и `onMethod(method)`; запись и история — у вкладки.
 */
export default function GeometryInspector({
  entry, ctx, rules, readOnly, autoFocus, onFocused, onGeometry, onMethod, onContract, prices = {}, qty = 0, catalogPrices = null, presets = null, copy = null, fields = null, extra = null, studio = false,
}) {
  const widthRef = useRef(null);
  const [locked, setLocked] = useState(true);
  useEffect(() => {
    if (!autoFocus || !widthRef.current) return;
    widthRef.current.closest('details').open = true;
    widthRef.current.focus();
    widthRef.current.select?.();
    onFocused?.();
  }, [autoFocus, onFocused]);

  const { print, index, pl } = entry;
  const where = whereOf(pl, ctx);
  if (!where) return null;
  const { view, area } = where;
  const allowed = allowedMethods(area, rules);
  const profile = printMethodProfile(print.method);
  const quality = print.artwork_path ? qualityText(pl, profile) : null;
  const notes = techNotes(print, qty, catalogPrices);
  const geo = (g, label, key) => onGeometry(g, label, key);
  const off = !readOnly;
  const vertical = verticalField(view, area, pl, ctx);
  const side = sideField(view, area, pl, ctx);

  return (
    <section className={styles.steps} aria-label={`Нанесение ${index + 1}: размер и место`}>
      <Step n={2} title="Техника" done={allowed.includes(print.method)}>
        <fieldset className={styles.techs} disabled={readOnly}>
          <legend className={a11y.srOnly}>Техника</legend>
          {METHOD_ORDER.map((m) => (
            <label key={m} className={styles.tech}>
              <input type="radio" name={`tech-${print.key}`} value={m} checked={print.method === m} onChange={() => onMethod(m)} />
              <span className={styles.techName}>
                <b>{METHOD_LABELS[m]}</b>
                {!allowed.includes(m) && <span className={styles.techOff}>не для этой зоны</span>}
                {print.method === m
                  ? techFacts(print, catalogPrices).map((f) => <span key={f} className={styles.techOff}>{f}</span>)
                  : allowed.includes(m) && techLimit(m, print, qty, catalogPrices) && <span className={styles.techOff}>{techLimit(m, print, qty, catalogPrices)}</span>}
              </span>
              {(allowed.includes(m) || print.method === m) && prices[m] != null && <small>+{rub(prices[m])}</small>}
            </label>
          ))}
        </fieldset>
        {notes.map((note) => (
          <p key={note.id} className={`${styles.notice} ${styles.warn}`}>
            {note.text}
            {note.fitWidth && off && (
              <button type="button" className={`${ui.btn} ${ui.sm}`} onClick={() => geo(resized(pl, { width: note.fitWidth }, true), 'Размер')}>
                Уменьшить до{'\u00a0'}{note.fitWidth}{'\u00a0'}мм
              </button>
            )}
          </p>
        ))}
        {SUB_METHODS.includes(print.method) && <WhereMade print={print} readOnly={readOnly} onContract={onContract} />}
        {!allowed.includes(print.method) && (
          <p className={`${styles.notice} ${styles.warn}`}>Техника «{profile.label}» не&nbsp;для&nbsp;зоны «{area.name}»&nbsp;— проверьте с{'\u00a0'}производством.</p>
        )}
        {fields}
        {extra}
      </Step>

      <Step n={3} title="Расположение" done={Boolean(print.artwork_path) && !pl.asset.size_estimated && quality?.level !== 'serious'}>
        <p className={styles.where}>Нанесение {index + 1}, {area.name}</p>
        {presets}
        {/* Без «Дизайна» 2.0 пресеты здесь: с ним — «Стандарты Pinhead» (одна точка входа) */}
        {off && !studio && (
          <div className={kit.groups} role="group" aria-label="Положение одной кнопкой">
            {presetsFor(view, area).map((p) => (
              <button key={p.key} type="button" className={kit.group} onClick={() => geo(withPreset(view, area, pl, p.key), p.label)}>
                {p.label}
              </button>
            ))}
          </div>
        )}

        {pl.asset.size_estimated && <p className={`${styles.notice} ${styles.warn}`}>Размер файла оценочный&nbsp;— проверьте Ш{'\u00a0'}×{'\u00a0'}В.</p>}
        {quality && (
          <p className={`${styles.muted}${quality.level === 'serious' ? ` ${styles.serious}` : quality.level ? ` ${styles.warnText}` : ''}`}>
            {quality.text}
          </p>
        )}
        <details className={styles.exact}>
          <summary>
            <span><b>Точные размеры</b><small>{Math.round(pl.width_mm)} × {Math.round(pl.height_mm)}{'\u00a0'}мм{Math.round(pl.rotation_deg) ? `, поворот ${Math.round(pl.rotation_deg)}°` : ''}{offsetText(print) ? `, ${offsetText(print)}` : ''}</small></span>
            <Icon name="chevronDown" />
          </summary>
          <div className={styles.foldBody}>
            <div className={styles.grid2}>
              <MmField ref={widthRef} label="Ширина, мм" step={STEP_SIZE} value={pl.width_mm} min={1} readOnly={readOnly}
                onCommit={(v) => geo(resized(pl, { width: v }, locked), 'Размер', `size:${print.key}`)} />
              <MmField label="Высота, мм" step={STEP_SIZE} value={pl.height_mm} min={1} readOnly={readOnly}
                onCommit={(v) => geo(resized(pl, { height: v }, locked), 'Размер', `size:${print.key}`)} />
              <MmField label={vertical.label} step={STEP_OFFSET} value={vertical.value} readOnly={readOnly}
                onCommit={(v) => geo(vertical.place(v), 'Отступ', `off:${print.key}`)} />
              {side && (
                <MmField label={side.label} step={STEP_OFFSET} value={side.value} readOnly={readOnly}
                  onCommit={(v) => geo(side.place(v), 'Отступ', `off:${print.key}`)} />
              )}
              <MmField label="От центра, мм (+ вправо)" step={STEP_OFFSET} value={horizontalOffset(view, area, pl)} readOnly={readOnly}
                onCommit={(v) => geo(withHorizontalOffset(view, area, pl, v), 'Отступ', `off:${print.key}`)} />
              <MmField label="Поворот, °" step={STEP_TURN} value={pl.rotation_deg} digits={1} readOnly={readOnly}
                onCommit={(v) => geo(rotated({ ...pl, rotation_deg: 0 }, v), 'Поворот', `rot:${print.key}`)} />
            </div>

            {off && (
              <div className={styles.tools}>
                <button type="button" className={kit.iconBtn} aria-pressed={locked} onClick={() => setLocked((x) => !x)}
                  aria-label={locked ? 'Пропорции связаны — развязать' : 'Пропорции свободны — связать'}>
                  <Icon name={locked ? 'lock' : 'unlock'} />
                </button>
                <button type="button" className={kit.iconBtn} onClick={() => geo(rotated(pl, -90), 'Поворот')} aria-label="Повернуть на 90° против часовой">
                  <Icon name="rotateCcw" />
                </button>
                <button type="button" className={kit.iconBtn} onClick={() => geo(rotated(pl, 90), 'Поворот')} aria-label="Повернуть на 90° по часовой">
                  <Icon name="rotateCw" />
                </button>
                <button type="button" className={kit.iconBtn} aria-pressed={pl.flip_h} onClick={() => geo({ ...pl, flip_h: !pl.flip_h }, 'Отражение')} aria-label="Отразить по горизонтали">
                  <Icon name="flipH" />
                </button>
                <button type="button" className={kit.iconBtn} aria-pressed={pl.flip_v} onClick={() => geo({ ...pl, flip_v: !pl.flip_v }, 'Отражение')} aria-label="Отразить по вертикали">
                  <Icon name="flipV" />
                </button>
              </div>
            )}
          </div>
        </details>
        {copy}
      </Step>
    </section>
  );
}
