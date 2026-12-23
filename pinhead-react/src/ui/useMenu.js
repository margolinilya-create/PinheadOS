import { useEffect, useRef, useState } from 'react';

/**
 * Меню по кнопке: стрелки ходят по пунктам, Escape, щелчок и уход фокуса мимо закрывают.
 * `rootRef` — обёртка кнопки и меню. Слушатель Escape родной: ловушка фокуса панели тоже
 * слушает `keydown` напрямую и закрыла бы вместе с меню всю панель.
 */
export function useMenu() {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!open || !root) return undefined;
    const trigger = root.querySelector('[aria-haspopup]');
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
        trigger?.focus();
        return;
      }
      const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      const items = [...root.querySelectorAll('[role^="menuitem"]')];
      const at = items.indexOf(document.activeElement);
      const next = at < 0 ? (step > 0 ? 0 : items.length - 1) : (at + step + items.length) % items.length;
      items[next]?.focus();
    };
    const onLeave = (e) => { if (e.relatedTarget && !root.contains(e.relatedTarget)) setOpen(false); };
    const onOutside = (e) => { if (!root.contains(e.target)) setOpen(false); };
    root.addEventListener('keydown', onKey);
    root.addEventListener('focusout', onLeave);
    document.addEventListener('pointerdown', onOutside);
    return () => {
      root.removeEventListener('keydown', onKey);
      root.removeEventListener('focusout', onLeave);
      document.removeEventListener('pointerdown', onOutside);
    };
  }, [open]);

  return { open, setOpen, rootRef };
}
