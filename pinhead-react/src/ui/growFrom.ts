interface Spring { stiffness: number; damping: number }

/** Пружины окон — те же, что в прототипе: закрытие чуть спокойнее открытия */
const GROW: Spring = { stiffness: 380, damping: 34 };
const SHRINK: Spring = { stiffness: 300, damping: 32 };
const STEPS = 40;

/** Недодемпфированная пружина массой 1 как кривая Web Animations */
function springTiming({ stiffness, damping }: Spring): { duration: number; easing: string } {
  const decay = damping / 2;
  const frequency = Math.sqrt(stiffness - decay * decay);
  const seconds = 7 / decay;
  const points = Array.from({ length: STEPS + 1 }, (_, i) => {
    const t = (i / STEPS) * seconds;
    const rest = Math.exp(-decay * t) * (Math.cos(frequency * t) + (decay / frequency) * Math.sin(frequency * t));
    return i === STEPS ? 1 : Number((1 - rest).toFixed(4));
  });
  return { duration: seconds * 1000, easing: `linear(${points.join(',')})` };
}

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Панель и окно на телефоне — лист снизу: он выезжает из-за края, а не из кнопки */
const isSheet = (box: HTMLElement) => 'sheet' in box.dataset && matchMedia('(max-width: 760px)').matches;

/** Панель у правого края выезжает из-за него: 48 px прячут и отступ от края, и тень */
const BEHIND_RIGHT = 'translate(calc(100% + 48px), 0)';

/** Откуда окно появляется: панель — из-за края экрана, окно по центру — из кнопки; кнопки на экране нет — окно чуть меньше и ниже своего места */
function atOpener(box: HTMLElement, opener: Element | null): string {
  if (isSheet(box)) return 'translate(0, 100%)';
  if ('side' in box.dataset) return BEHIND_RIGHT;
  const b = opener?.isConnected ? opener.getBoundingClientRect() : null;
  if (!b?.width || b.bottom < 0 || b.top > innerHeight) return 'translate(0, 12px) scale(.97)';
  const d = box.getBoundingClientRect();
  const x = b.left + b.width / 2 - (d.left + d.width / 2);
  const y = b.top + b.height / 2 - (d.top + d.height / 2);
  return `translate(${x}px, ${y}px) scale(${Math.max(b.width / d.width, b.height / d.height)})`;
}

/** Окно вырастает из кнопки, которой его открыли; панель выезжает из-за края */
export function growIn(box: HTMLElement, opener: Element | null): void {
  if (reducedMotion()) return;
  // Повторный запуск эффекта (StrictMode) застал бы окно сжатым и принял бы это место за своё
  box.getAnimations().forEach((a) => a.cancel());
  box.animate({ transform: [atOpener(box, opener), 'none'] }, springTiming(GROW));
  box.animate({ opacity: [0, 1] }, { duration: 120 });
  box.animate({ opacity: [0, 1] }, { duration: 200, pseudoElement: '::backdrop' });
}

/** …и уходит туда же. Готово, когда окно погасло: хвост пружины не ждём */
export async function shrinkOut(box: HTMLElement, opener: Element | null): Promise<void> {
  if (reducedMotion()) return;
  // Закрыли, пока окно росло: сжатие начинается с того места, где оно сейчас
  const from = getComputedStyle(box).transform;
  const to = atOpener(box, opener);
  box.getAnimations().forEach((a) => a.cancel());
  box.animate({ transform: [from, to] }, { ...springTiming(SHRINK), fill: 'forwards' });
  box.animate({ opacity: 0 }, { duration: 300, fill: 'forwards', pseudoElement: '::backdrop' });
  await box.animate({ opacity: 0 }, { duration: 220, delay: 80, fill: 'forwards' }).finished;
}
