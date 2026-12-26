import { useRef } from 'react';
import styles from './TaskPanel.module.css';

/** Панель выезжает от правого края, на телефоне — лист снизу. Escape и нажатие мимо спрашивают `onDismiss` */
export function Panel({ panel, label, onDismiss, dismissOutside = false, children }) {
  const { ref, closing } = panel;
  const pressedOutside = useRef(false);
  const isOutside = (e) => {
    const box = ref.current.getBoundingClientRect();
    return e.target === ref.current && (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom);
  };
  const onEscape = (e) => { e.preventDefault(); onDismiss(); };
  // Файл, брошенный мимо поля, браузер открыл бы вместо доски
  const ignoreFile = (e) => { if (e.dataTransfer.types.includes('Files')) e.preventDefault(); };
  return (
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- Escape и нажатие мимо; для клавиатуры есть кнопка «Закрыть»
    <dialog
      ref={ref} className={styles.panel} aria-label={label} tabIndex={-1} data-sheet="" data-side=""
      // `cancel` всплывает и от поля файла: отказ от выбора скриншота панель не закрывает
      onKeyDown={(e) => { if (e.key === 'Escape') onEscape(e); }} onCancel={(e) => { if (e.target === e.currentTarget) onEscape(e); }}
      // Второй Escape подряд браузер исполняет сам, не спрашивая: возвращаем панель
      onClose={() => { if (!closing.current && !ref.current?.open) ref.current?.showModal(); }}
      // Выделение текста, законченное за краем панели, её не закрывает
      onPointerDown={(e) => { pressedOutside.current = isOutside(e); }}
      onClick={(e) => { if (dismissOutside && pressedOutside.current && isOutside(e)) onDismiss(); }}
      onDragOver={ignoreFile} onDrop={ignoreFile}
    >
      {children}
    </dialog>
  );
}
