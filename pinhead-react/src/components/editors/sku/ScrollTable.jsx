import { ScrollBox } from '../../../ui/ScrollBox';
import t from './skuTable.module.css';

/**
 * Прокручиваемая таблица вкладки каталога: область с подписью (достижима
 * с клавиатуры, когда есть что прокручивать — `ScrollBox`), а закрытый
 * на телефоне набор полей — ВНУТРИ области. Снаружи закрытый `<fieldset>`
 * сделал бы недостижимой и саму область (axe `scrollable-region-focusable`).
 */
export default function ScrollTable({ label, readOnly = false, children }) {
  return (
    <ScrollBox label={label}>
      <fieldset className={t.fieldset} disabled={readOnly}>
        {children}
      </fieldset>
    </ScrollBox>
  );
}
