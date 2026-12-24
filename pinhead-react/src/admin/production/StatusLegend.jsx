import {
  MATERIAL_STATUS_LABELS, ORDER_STATUS_LABELS, PACK_SHIP_STATUS_LABELS, PROCUREMENT_STATUS_LABELS,
  STAGE_STATUS_LABELS, SUBCONTRACT_PAYMENT_LABELS, SUBCONTRACT_PHASE_LABELS,
} from '../../erp/types';
import { STATUS_VARIANT } from '../../erp/utils/statusUi';
import { typograph } from '../../utils/typograph';
import kit from '../../ui/kit.module.css';
import ui from '../../ui/theme.module.css';
import styles from './Dictionaries.module.css';

// У оплаты подряда цвета нет намеренно: она не состояние работы
const GROUPS = [
  ['Этап производства', STAGE_STATUS_LABELS, STATUS_VARIANT.stage],
  ['Заказ', ORDER_STATUS_LABELS, STATUS_VARIANT.order],
  ['Материал', MATERIAL_STATUS_LABELS, STATUS_VARIANT.material],
  ['Упаковка и отгрузка', PACK_SHIP_STATUS_LABELS, STATUS_VARIANT.packShip],
  ['Задача закупки', PROCUREMENT_STATUS_LABELS, STATUS_VARIANT.procurement],
  ['Подряд: фаза', SUBCONTRACT_PHASE_LABELS, STATUS_VARIANT.subcontractPhase],
  ['Подряд: оплата', SUBCONTRACT_PAYMENT_LABELS, {}],
];

// «Готов к работе» обводкой: бирюзового в новой системе нет
const TINT = { ready: styles.ready, progress: ui.info, waiting: ui.warn, blocked: ui.err, done: ui.ok, skipped: styles.skipped };

/** Памятка: какие бывают статусы и каким цветом их видит цех */
export function StatusLegend() {
  return (
    <div className={`${kit.card} ${kit.block} ${styles.stats}`}>
      <h2>Статусы</h2>
      <p className={kit.muted}>Только просмотр: статусы и&nbsp;их&nbsp;цвета заданы в&nbsp;программе.</p>
      {GROUPS.map(([title, labels, variants]) => (
        <section key={title}>
          <h3>{typograph(title)}</h3>
          <div className={kit.chips}>
            {Object.entries(labels).map(([code, label]) => (
              <span key={code} className={`${ui.badge} ${TINT[variants[code]] ?? ''}`}>{label}</span>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
