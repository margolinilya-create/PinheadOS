import { useShallow } from 'zustand/react/shallow';
import { SUBCONTRACT_PHASE_LABELS } from '../../erp/types';
import { useErpStore } from '../../erp/store/useErpStore';
import { subcontractPhase } from '../../erp/utils/subcontractPhase';
import { typograph } from '../../utils/typograph';
import { Icon } from '../../ui/Icon';
import kit from '../../ui/kit.module.css';
import ui from '../../ui/theme.module.css';
import styles from './LegacySubcontract.module.css';

/**
 * Операции подряда без этапа маршрута: после возврата следующий этап сам не откроется.
 * Вкладка есть, только пока такие записи есть (`hasLegacySubcontracts` в `Admin.jsx`).
 */
export function LegacySubcontract() {
  const rows = useErpStore(useShallow((s) => s.subcontracting.filter((op) => !op.stage_id)));

  return (
    <div className={`${kit.card} ${kit.block}`}>
      <p className={kit.muted}>
        Это старые заказы у&nbsp;подрядчиков. Когда работа вернётся, следующий этап сам не&nbsp;откроется: задайте заказу
        маршрут в&nbsp;прежнем «Производстве», на&nbsp;вкладке «Позиции».
      </p>
      <ul className={styles.list}>
        {rows.map((op) => {
          const name = [op.order?.bitrix_id && `№\u00a0${op.order.bitrix_id}`, op.order?.title ?? 'Заказ не\u00a0указан'].filter(Boolean).join(' ');
          return (
            <li key={op.id} className={styles.row}>
              <div className={styles.what}>
                <b>{typograph(name)}</b>
                <span>{typograph([op.operation, op.contractor].filter(Boolean).join(', '))}</span>
              </div>
              <span className={ui.badge}>{SUBCONTRACT_PHASE_LABELS[subcontractPhase(op)]}</span>
              {/* Обычная ссылка: прежнее «Производство» выбирается только при загрузке страницы */}
              {op.order_id && (
                <a className={`${ui.btn} ${ui.sm}`} href={`/orders/${op.order_id}?studio=0`} aria-label={`Открыть в\u00a0прежнем «Производстве»: ${name}`}>
                  Открыть в&nbsp;прежнем «Производстве»<Icon name="arrowRight" />
                </a>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
