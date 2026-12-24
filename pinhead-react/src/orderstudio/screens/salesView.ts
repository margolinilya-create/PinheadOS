import { storageGetRaw, storageSetRaw } from '../../lib/storage';

const VIEW_KEY = 'pinhead_sales_view';

export type SalesView = 'board' | 'list';

/** Доска или список: выбор помнит устройство. Отдельно от экрана — скелет спрашивает его до загрузки кода */
export const readSalesView = (): SalesView => (storageGetRaw(VIEW_KEY) === 'list' ? 'list' : 'board');
export const saveSalesView = (view: SalesView): void => { storageSetRaw(VIEW_KEY, view); };
