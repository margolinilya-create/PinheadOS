import { useStore } from '../../../store/useStore';
import { getAvailableZonesForSku } from '../../../utils/skuRules';
import { Dialog } from '../../../ui/Drawer';
import ui from '../../../ui/theme.module.css';
import ZoneChecks from './ZoneChecks';
import m from './SkuModal.module.css';

/** Зоны нанесения модели — правка применяется сразу, «Готово» закрывает */
export default function ZonesModal({ skuItem, skuIndex, updateSku, onClose }) {
  const zonesCatalog = useStore((s) => s.zonesCatalog);
  const availableZones = getAvailableZonesForSku(zonesCatalog, skuItem?.category || '');
  const toggle = (id) => {
    const zones = skuItem.zones || [];
    updateSku(skuIndex, 'zones', zones.includes(id) ? zones.filter(x => x !== id) : [...zones, id]);
  };

  return (
    <Dialog title="Зоны нанесения" onClose={onClose} bodyClass={m.body}
      foot={(close) => <button type="button" className={`${ui.btn} ${ui.primary}`} onClick={close}>Готово</button>}>
      <p className={m.hint}>{skuItem?.name}</p>
      <ZoneChecks zones={availableZones} selected={skuItem?.zones || []} onToggle={toggle} label="Зоны нанесения модели" />
    </Dialog>
  );
}
