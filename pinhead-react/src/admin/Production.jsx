import { AnalyticsTab } from '../erp/screens/admin/AnalyticsTab';
import { BypassTab } from '../erp/screens/admin/BypassTab';
import { CapacityTab } from '../erp/screens/admin/CapacityTab';
import { DictionariesTab } from '../erp/screens/admin/DictionariesTab';
import { LegacySubcontractTab } from '../erp/screens/admin/LegacySubcontractTab';
import { SkuCatalogTab } from '../erp/screens/admin/SkuCatalogTab';
import kit from '../ui/kit.module.css';
import styles from './Admin.module.css';

const SCREENS = {
  capacity: CapacityTab,
  dicts: DictionariesTab,
  bypass: BypassTab,
  analytics: AnalyticsTab,
  sku: SkuCatalogTab,
  legacy: LegacySubcontractTab,
};

/** Настройки «Производства»: пока прежние экраны, их черёд в переделке следующий */
export default function Production({ part, departments }) {
  const Screen = SCREENS[part];
  return (
    <>
      <p className={`${kit.note} ${styles.closed}`}>Раздел «Производство» пока закрыт. Эти настройки начнут работать, когда он&nbsp;откроется.</p>
      <div>{part === 'depts' ? departments : <Screen />}</div>
    </>
  );
}
