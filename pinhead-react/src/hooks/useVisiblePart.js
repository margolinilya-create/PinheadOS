import { useEffect, useRef } from 'react';

/** Ряд вкладок или частей на телефоне прокручивается вбок: выбранная должна быть видна */
export function useVisiblePart(part) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current?.querySelector(':is([aria-pressed="true"], [aria-selected="true"])')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [part]);
  return ref;
}
