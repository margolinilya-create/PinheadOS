import { useLayoutEffect, useRef } from 'react';

/**
 * Строки списка плавно меняются местами, фокус остаётся на нажатой стрелке.
 * Строке нужен `data-row={id}`; `remember()` зовут прямо перед сменой порядка.
 */
export function useSlide(order) {
  const listRef = useRef(null);
  const before = useRef(null);
  const rows = () => [...(listRef.current?.querySelectorAll('[data-row]') ?? [])];
  const remember = () => {
    before.current = {
      tops: new Map(rows().map((el) => [el.dataset.row, el.getBoundingClientRect().top])),
      focus: listRef.current?.contains(document.activeElement) ? document.activeElement : null,
    };
  };
  useLayoutEffect(() => {
    const was = before.current;
    before.current = null;
    if (!was) return;
    was.focus?.focus({ preventScroll: true });
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    for (const el of rows()) {
      const shift = (was.tops.get(el.dataset.row) ?? NaN) - el.getBoundingClientRect().top;
      if (shift) el.animate([{ transform: `translateY(${shift}px)` }, { transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.2, .8, .2, 1)' });
    }
  }, [order]);
  return { listRef, remember };
}
