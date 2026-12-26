import { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useStore } from '../../store/useStore';
import SkuList from '../../components/steps/garment/SkuList';
import FabricGrid from '../../components/steps/garment/FabricGrid';
import ColorPicker from '../../components/steps/garment/ColorPicker';
import SizeTable from '../../components/steps/garment/SizeTable';
import ExtrasAccordion from '../../components/steps/garment/ExtrasAccordion';
import kit from '../../ui/kit.module.css';
import ui from '../../ui/theme.module.css';
import styles from './ItemTab.module.css';

/**
 * «Изделие» позиции на панелях визарда (решение владельца 17.10, п. 1),
 * разнесённое по разделам вкладки (конструктор изделия, 10.12): модель,
 * ткань с цветом, размеры, обработки. Панели читают и пишут буфер позиции
 * (`useStore`); в заказ правку переводит `bindBuffer` (`ItemTab`).
 *
 * Перетаскивание моделей выключено: оно пишет порядок в общий каталог моделей.
 */
export function GarmentModel({ readOnly }) {
  return <SkuList readOnly={readOnly} />;
}

/** Подсказки раздела — кнопкой в конце, как в прототипе */
function FabricTips() {
  const [open, setOpen] = useState(false);
  return (
    <div className={styles.tips}>
      <button type="button" className={`${ui.btn} ${ui.sm}`} aria-expanded={open} aria-controls={open ? 'fabric-tips' : undefined} onClick={() => setOpen(!open)}>Подсказки</button>
      {open && (
        <ul id="fabric-tips" className={kit.note}>
          <li>Плотность «Стандарт»: футболки, лонгсливы и&nbsp;поло&nbsp;— 180–215&nbsp;г/м², худи, свитшоты, штаны&nbsp;— 320–360&nbsp;г/м².</li>
          <li>Палитра&nbsp;— у&nbsp;поставщика ткани: у&nbsp;тканей Медас&nbsp;— Медастекс, у&nbsp;остальных&nbsp;— Коттонпром.</li>
        </ul>
      )}
    </div>
  );
}

/**
 * «Ткань клиента» — поле позиции, у визарда его нет: флажок пишет позицию
 * сам (`onClientFabric`), а выбор ткани прячется — её цена в заказ не входит.
 */
export function GarmentFabric({ clientFabric, onClientFabric, readOnly }) {
  return (
    <div className={styles.garment}>
      {!clientFabric && <FabricGrid readOnly={readOnly} />}
      <label className={kit.check}>
        <input
          type="checkbox"
          checked={clientFabric}
          disabled={readOnly}
          onChange={(e) => onClientFabric(e.target.checked)}
        />
        Ткань клиента (в&nbsp;цену не&nbsp;входит)
      </label>
      <ColorPicker readOnly={readOnly} />
      {!clientFabric && <FabricTips />}
    </div>
  );
}

/** `children` — шкала тиража под размерами */
export function GarmentSizes({ readOnly, children }) {
  return <SizeTable readOnly={readOnly}>{children}</SizeTable>;
}

export function GarmentExtras({ readOnly }) {
  const { sku, extras, extrasCatalog, toggleExtra } = useStore(useShallow((s) => ({
    sku: s.sku,
    extras: s.extras,
    extrasCatalog: s.extrasCatalog,
    toggleExtra: s.toggleExtra,
  })));
  if (!sku) return <p className={kit.muted}>Сначала выберите модель&nbsp;— обработки зависят от&nbsp;неё.</p>;
  return (
    <ExtrasAccordion
      sku={sku}
      extras={extras}
      extrasCatalog={extrasCatalog}
      toggleExtra={toggleExtra}
      readOnly={readOnly}
    />
  );
}
