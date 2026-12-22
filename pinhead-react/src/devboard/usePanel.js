import { useCallback, useEffect, useRef } from 'react';
import { growIn, shrinkOut } from '../ui/growFrom';

/** Открытие и закрытие панели. `closing` — ref: панель уже сжимается, прикладывать к ней поздно */
export function usePanel(opener, onClose) {
  const ref = useRef(null);
  const closing = useRef(false);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    // Иначе фокус встал бы на первую кнопку, а в готовой задаче клавиатура телефона закрыла бы текст
    (dialog.querySelector('[data-first]') ?? dialog).focus();
    growIn(dialog, opener);
    return () => {
      // Повторное открытие в StrictMode измерило бы панель в движении
      dialog.getAnimations().forEach((animation) => animation.cancel());
      dialog.close();
    };
  }, [opener]);
  const leave = useCallback(async () => {
    if (closing.current) return;
    closing.current = true;
    await shrinkOut(ref.current, opener);
    // Закрываем до размонтирования: тогда браузер сам вернёт фокус на карточку или кнопку
    ref.current?.close();
    onClose();
  }, [opener, onClose]);
  return { ref, closing, leave };
}
