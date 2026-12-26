import { useEffect, useRef } from 'react';
import { Icon } from '../../../../ui/Icon';
import ui from '../../../../ui/theme.module.css';
import { useMenu } from '../../../../ui/useMenu';
import { CANVAS_LABELS } from './canvasChange';
import { HANDLE_SIZE, nextFlip, recentred, resizedBy, rotatedBy, snapAngle, widthBy } from './handles';
import styles from './EditorCanvas.module.css';

/** Нажатие с дрожью руки — нажатие, а не поворот, px */
const CLICK_PX = 4;
const KEY_STEP_MM = 10;
const GROW = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 };

/** Стрелка в обе стороны по диагонали. Не в общем `ui/Icon`: он входит и в сборку производства, а она заморожена */
function ResizeIcon() {
  return (
    <svg className={ui.icon} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 5 19 19M5 10V5h5M14 19h5v-5" />
    </svg>
  );
}

/**
 * Кнопки вокруг выбранного макета — настоящие кнопки поверх холста, а не фигуры konva: у них есть имя,
 * подсказка, фокус и область нажатия 44 px на пальце. Где стоят — `handles.handleSpots`.
 *
 * Поворот и размер тянут: пока тянут, геометрия идет в `onLive` (в заказ не пишется), отпустили — одна
 * правка `onCommit`. С клавиатуры и простым нажатием поворот — на 90°, размер — стрелками по 10 мм.
 * `centred` — размер меняется вокруг середины (рукав на переде), а не от левого верхнего угла.
 * `copyMenu(print, close)` — пункты «Копия на другое место»: их считает панель, холст о видах не знает.
 */
export function PrintHandles({ spots, placement: pl, geometry, coarse, toMm, onLive, onCommit, onRefocus, copyMenu, size, centred = false }) {
  const layer = useRef(null);
  const drag = useRef(null);
  /** За жестом браузер присылает `click` — это не нажатие «на 90°» */
  const dragged = useRef(false);
  const { open, setOpen, rootRef } = useMenu();
  const key = pl.print_key;
  const { hit, r } = HANDLE_SIZE[coarse ? 'coarse' : 'fine'];

  // Кнопка под курсором не мешает приближать: колесо уходит холсту. Слушатель родной — у React он пассивный
  useEffect(() => {
    const el = layer.current;
    const onWheel = (e) => {
      if (e.target.closest('[role="menu"]')) return;
      e.preventDefault();
      el.parentElement.querySelector('canvas')?.dispatchEvent(new WheelEvent('wheel', e));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);
  // Выбор сняли посреди жеста — недотянутое не остается на холсте
  useEffect(() => () => onLive(null), [key, onLive]);

  const place = (next, label = CANVAS_LABELS.transform, coalesceKey) => onCommit({ kind: 'place', key, label, geometry: next, coalesceKey });
  const quarter = () => place({ ...geometry, rotation_deg: snapAngle(geometry.rotation_deg + 90, false) });

  // Вокруг середины угол уходит вдвое медленнее руки — сдвиг удваивается
  const resized = (g, dx, dy) => (centred ? recentred(g, resizedBy(g, 2 * dx, 2 * dy)) : resizedBy(g, dx, dy));

  const start = (mode) => (e) => {
    if (e.button > 0 || drag.current) return;
    const from = toMm(e.clientX, e.clientY);
    if (!from) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    drag.current = { mode, id: e.pointerId, from, base: geometry, x: e.clientX, y: e.clientY, next: null };
  };
  const move = (e) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    if (!d.next && Math.hypot(e.clientX - d.x, e.clientY - d.y) < CLICK_PX) return;
    const at = toMm(e.clientX, e.clientY);
    if (!at) return;
    d.next = d.mode === 'resize'
      ? resized(d.base, at.x_mm - d.from.x_mm, at.y_mm - d.from.y_mm)
      : rotatedBy(d.base, { x: d.from.x_mm, y: d.from.y_mm }, { x: at.x_mm, y: at.y_mm }, e.shiftKey);
    onLive({ key, geometry: d.next });
  };
  const end = (e) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    drag.current = null;
    onLive(null);
    if (!d.next) return;
    dragged.current = true;
    setTimeout(() => { dragged.current = false; }, 0);
    if (e.type === 'pointerup') place(d.next);
    onRefocus();
  };
  const gesture = (mode) => ({ onPointerDown: start(mode), onPointerMove: move, onPointerUp: end, onPointerCancel: end });
  const onSizeKey = (e) => {
    const dir = GROW[e.key];
    if (!dir || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    e.stopPropagation();
    const next = widthBy(geometry, dir * KEY_STEP_MM);
    place(centred ? recentred(geometry, next) : next, CANVAS_LABELS.transform, `size:${key}`);
  };

  const flip = nextFlip(geometry);
  const flipped = geometry.flip_h || geometry.flip_v;
  const at = (id) => ({ left: spots.at[id].x, top: spots.at[id].y, '--hit': `${hit}px`, '--dot': `${2 * r}px` });
  const menuAt = `${spots.at.copy.x > size.width / 2 ? styles.menuLeft : ''} ${spots.at.copy.y > size.height / 2 ? styles.menuUp : ''}`;

  return (
    <div ref={layer} className={styles.handles} role="group" aria-label="Действия с макетом">
      <button type="button" className={`${styles.handle} ${styles.rotate}`} style={at('rotate')}
        aria-label="Повернуть" title="Повернуть: тяните или нажмите, чтобы повернуть на 90°" onClick={() => { if (!dragged.current) quarter(); }} {...gesture('rotate')}>
        <span><Icon name="rotateCw" /></span>
      </button>
      <div ref={rootRef} className={styles.handleBox} style={at('copy')}>
        <button type="button" className={styles.handle}
          aria-label="Копия на другое место" title="Копия на другое место" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
          <span><Icon name="copy" /></span>
        </button>
        {open && (
          <div className={`${styles.copyMenu} ${menuAt}`} role="menu" aria-label="Копия на другое место">
            {copyMenu(key, () => { setOpen(false); onRefocus(); })}
          </div>
        )}
      </div>
      <button type="button" className={`${styles.handle} ${styles.danger}`} style={at('trash')}
        aria-label="Удалить нанесение" title="Удалить нанесение" onClick={() => onCommit({ kind: 'remove', key, label: CANVAS_LABELS.remove })}>
        <span><Icon name="trash" /></span>
      </button>
      <button type="button" className={`${styles.handle} ${flipped ? styles.on : ''}`} style={at('flip')}
        aria-label={flip.name} title={flip.name}
        onClick={() => place({ ...geometry, flip_h: flip.flip_h, flip_v: flip.flip_v }, CANVAS_LABELS.flip)}>
        <span><Icon name="flipH" /></span>
      </button>
      <button type="button" className={`${styles.handle} ${styles.resize}`} style={at('resize')}
        aria-label="Изменить размер" title="Изменить размер: тяните или стрелками по 10 мм" onKeyDown={onSizeKey} {...gesture('resize')}>
        <span><ResizeIcon /></span>
      </button>
    </div>
  );
}
