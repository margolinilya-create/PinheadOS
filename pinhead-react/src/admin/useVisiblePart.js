import { useEffect, useRef } from 'react';

/** На телефоне кнопки частей прокручиваются вбок: выбранная должна быть видна */
export function useVisiblePart(part) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [part]);
  return ref;
}
