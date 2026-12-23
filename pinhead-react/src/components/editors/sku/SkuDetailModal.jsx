import { useStore } from '../../../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { getAvailableZonesForSku } from '../../../utils/skuRules';
import { Dialog } from '../../../ui/Drawer';
import { Select } from '../../../ui/kit';
import kit from '../../../ui/kit.module.css';
import ui from '../../../ui/theme.module.css';
import PhotosSection from './skuDetail/PhotosSection';
import SizeChartSection from './skuDetail/SizeChartSection';
import PricingSection from './skuDetail/PricingSection';
import ColorsSection from './skuDetail/ColorsSection';
import FabricsSection from './skuDetail/FabricsSection';
import ZoneChecks from './ZoneChecks';
import m from './SkuModal.module.css';

const FITS = [['', '—'], ['classic', 'Classic'], ['regular', 'Regular'], ['free', 'Free'], ['oversize', 'Oversize']];

/**
 * Карточка модели каталога (`/sku` → фото в строке): фото, описания, табель мер,
 * зоны, себестоимость, правила модели, параметры. Правка применяется к каталогу
 * на экране сразу; в базу — «Сохранить каталог» (фото сохраняют каталог сами).
 *
 * Разрезана в вехе 8 (задача 3): было 629 строк одним файлом, секции —
 * в `skuDetail/`. Оболочка окна — `Dialog` из `ui`,
 * вид содержимого — `SkuModal.module.css`.
 */
export default function SkuDetailModal({ sku, skuIndex, onUpdate, onClose, onPersist }) {
  const { fabricsCatalog, trimCatalog, extrasCatalog, usdRate, categoryRules, zonesCatalog } = useStore(
    useShallow((s) => ({
      fabricsCatalog: s.fabricsCatalog, trimCatalog: s.trimCatalog, extrasCatalog: s.extrasCatalog,
      usdRate: s.usdRate, categoryRules: s.categoryRules, zonesCatalog: s.zonesCatalog,
    })),
  );
  const set = (field) => (e) => onUpdate(skuIndex, field, e.target.value);
  const setNum = (field) => (e) => onUpdate(skuIndex, field, Number(e.target.value) || 0);
  const overrides = sku.overrides || {};
  const clearColors = () => {
    const next = { ...overrides };
    delete next.allowedColors;
    onUpdate(skuIndex, 'overrides', Object.keys(next).length > 0 ? next : undefined);
  };
  const toggleZone = (id) => {
    const zones = sku.zones || [];
    onUpdate(skuIndex, 'zones', zones.includes(id) ? zones.filter((z) => z !== id) : [...zones, id]);
  };

  return (
    <Dialog
      title={`Модель: ${sku.name}`} onClose={onClose} wide bodyClass={m.body}
      foot={(close) => (
        <>
          <span className={m.note}>Изменения применены&nbsp;— сохраните каталог</span>
          <button type="button" className={ui.btn} onClick={close}>Готово</button>
        </>
      )}
    >
      <p className={m.code}>Артикул {sku.code}</p>

      <PhotosSection sku={sku} skuIndex={skuIndex} onUpdate={onUpdate} onPersist={onPersist} />

      <section className={m.section} aria-labelledby="sku-detail-desc">
        <h3 id="sku-detail-desc" className={m.sectionHead}>Описание</h3>
        <div className={kit.field}>
          <label htmlFor="sku-detail-short">Коротко — строка в списке моделей</label>
          <input id="sku-detail-short" type="text" className={kit.input} value={sku.shortDesc || ''} onChange={set('shortDesc')}
            placeholder="Например, плотная футболка свободного кроя" />
        </div>
        <div className={kit.field}>
          <label htmlFor="sku-detail-full">Полное описание</label>
          <textarea id="sku-detail-full" className={kit.input} rows={4} value={sku.description || ''} onChange={set('description')}
            placeholder="Крой, материал, особенности, уход" />
        </div>
      </section>

      <SizeChartSection sku={sku} skuIndex={skuIndex} onUpdate={onUpdate} />

      <section className={m.section} aria-labelledby="sku-detail-zones">
        <h3 id="sku-detail-zones" className={m.sectionHead}>Зоны нанесения</h3>
        <ZoneChecks zones={getAvailableZonesForSku(zonesCatalog, sku.category)} selected={sku.zones || []}
          onToggle={toggleZone} label="Зоны нанесения модели" />
      </section>

      <PricingSection sku={sku} skuIndex={skuIndex} onUpdate={onUpdate} categoryRules={categoryRules}
        fabricsCatalog={fabricsCatalog} trimCatalog={trimCatalog} usdRate={usdRate}>
        <ColorsSection
          sku={sku}
          onChange={(colors) => onUpdate(skuIndex, 'overrides', { ...overrides, allowedColors: colors })}
          onClear={clearColors}
        />
        <FabricsSection sku={sku} skuIndex={skuIndex} onUpdate={onUpdate}
          fabricsCatalog={fabricsCatalog} extrasCatalog={extrasCatalog} />
      </PricingSection>

      <section className={m.section} aria-labelledby="sku-detail-params">
        <h3 id="sku-detail-params" className={m.sectionHead}>Параметры</h3>
        <div className={m.grid}>
          <div className={kit.field}>
            <label htmlFor="sku-detail-name">Название</label>
            <input id="sku-detail-name" type="text" className={kit.input} value={sku.name} onChange={set('name')} />
          </div>
          <div className={kit.field}>
            <label htmlFor="sku-detail-fit">Fit</label>
            <Select id="sku-detail-fit" value={sku.fit || ''}
              onChange={(e) => onUpdate(skuIndex, 'fit', e.target.value || null)}>
              {FITS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </Select>
          </div>
          <div className={kit.field}>
            <label htmlFor="sku-detail-sewing">Пошив, ₽</label>
            <input id="sku-detail-sewing" className={kit.input} type="number" value={sku.sewingPrice} onChange={setNum('sewingPrice')} />
          </div>
          <div className={kit.field}>
            <label htmlFor="sku-detail-usage">Расход ткани, м</label>
            <input id="sku-detail-usage" className={kit.input} type="number" step="0.1" value={sku.mainFabricUsage}
              onChange={setNum('mainFabricUsage')} />
          </div>
        </div>
      </section>
    </Dialog>
  );
}
