import { useContext } from 'react';
import { createPortal } from 'react-dom';
import { HeadSlot } from './headSlot';

/** Переносит кнопку сохранения вкладки в шапку страницы */
export default function InHead({ children }) {
  const slot = useContext(HeadSlot);
  if (slot === undefined) return children;
  return slot && createPortal(children, slot);
}
