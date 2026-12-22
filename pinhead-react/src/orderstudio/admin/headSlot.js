import { createContext } from 'react';

/**
 * Место под сохранение в шапке «Справочников заказа»: узел шапки (`null` —
 * ещё не смонтирован). Вкладка, открытая без шапки, рисует кнопку у себя.
 */
export const HeadSlot = createContext(undefined);
