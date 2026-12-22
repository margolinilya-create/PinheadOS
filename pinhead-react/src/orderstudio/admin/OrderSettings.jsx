import { lazy, Suspense, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
/*
 * БЮДЖЕТ ОБОЛОЧКИ ERP (замер 17.10): если в этом ленивом чанке нет `ErpStates`,
 * Rollup выносит `erp.module.css` из CSS-чанка `ErpStates` в отдельный — CSS
 * оболочки ERP +404 Б gzip, бюджет 16000 не проходит. `EmptyState` держит его
 * запасной панелью неизвестной вкладки. Убирая её, сверять `npm run bundle:budget`.
 */
import { EmptyState } from '../../erp/components/ErpStates';
import { useAuthStore } from '../../store/useAuthStore';
import { confirm } from '../../store/useConfirmStore';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { catalogHasUnsaved, CATALOG_LEAVE_TEXT } from '../leaveGuard';
import { ORDER_SETTINGS_TABS, tabFromSearch } from './orderSettingsTabs';
import { PageHead } from '../../ui/kit';
import kit from '../../ui/kit.module.css';
import { HeadSlot } from './headSlot';
import { onTabKeys } from './tabKeys';
import styles from './admin.module.css';
import SuppliersTab from './tabs/SuppliersTab';
import LabelsTab from './tabs/LabelsTab';
import PackagingTab from './tabs/PackagingTab';
import PricingRulesTab from './tabs/PricingRulesTab';
import TzTab from './tabs/TzTab';

/**
 * «Флэты и зоны» (веха 5а) — лениво: схема справочника флэтов (zod) нужна только
 * этой вкладке и холсту; сид флэтов вкладка грузит ещё одним `import()` по кнопке
 */
const FlatsTab = lazy(() => import('./tabs/FlatsTab'));

/** Панель каждой вкладки реестра (`orderSettingsTabs.ts`); вкладка — `({ readOnly }) => JSX` */
const PANELS = {
  suppliers: SuppliersTab,
  labels: LabelsTab,
  packaging: PackagingTab,
  pricing: PricingRulesTab,
  tz: TzTab,
  flats: FlatsTab,
};

/** Адрес режимов «Флэтов и зон»: флэт, вид, «Зоны нанесения» — снимаются при смене вкладки */
const FLATS_PARAMS = ['flat', 'view', 'part'];

/** Телефон: справочники только для просмотра, правка — с компьютера */
const COMPACT = '(max-width: 760px)';

/** Каталог моделей и общий прайс (`/sku`) открыты только admin и director */
const SKU_ROLES = ['admin', 'director'];

/**
 * Справочники заказа (`/order-settings`): поставщики и палитры, бирки,
 * упаковка, правила цены, подвал ТЗ, флэты и зоны (веха 5а; флэты пишут только
 * admin и director, rop видит их для просмотра). Правят admin, director, rop — права
 * на сервере (`catalog_put`, `prices_patch`), экран только передаёт правку.
 * Вкладка — в адресе; смена вкладки и уход со страницы с несохранённым
 * справочником переспрашивают (`leaveGuard`).
 */
export default function OrderSettings() {
  const [params, setParams] = useSearchParams();
  const active = tabFromSearch(params.get('tab'));
  const readOnly = useMediaQuery(COMPACT);
  const role = useAuthStore((s) => s.user?.role);
  const Panel = PANELS[active];
  const [headSlot, setHeadSlot] = useState(null);

  // На узком ряд вкладок прокручивается — открытая из адреса должна быть видна
  useEffect(() => {
    document.getElementById(`order-settings-tab-${active}`)?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }, [active]);

  const select = async (id) => {
    if (id === active) return;
    if (catalogHasUnsaved()) {
      const ok = await confirm({
        title: 'Правки справочника не сохранены',
        message: CATALOG_LEAVE_TEXT,
        confirmLabel: 'Перейти без сохранения',
        cancelLabel: 'Остаться',
        variant: 'danger',
      });
      if (!ok) return;
    }
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set('tab', id);
      // Режимы вкладки «Флэты и зоны» (веха 5б) другим вкладкам не нужны
      for (const key of FLATS_PARAMS) next.delete(key);
      return next;
    }, { replace: true });
  };

  return (
    <div className={styles.page}>
      <PageHead
        title="Справочники заказа"
        text={SKU_ROLES.includes(role) ? (
          <>Ткани и&nbsp;цены моделей&nbsp;— в&nbsp;<Link to="/sku">«Каталоге моделей и&nbsp;цен»</Link></>
        ) : (
          <>Ткани и&nbsp;цены моделей&nbsp;— в&nbsp;«Каталоге моделей и&nbsp;цен» (его правят администратор и&nbsp;директор)</>
        )}
      >
        <div ref={setHeadSlot} className={styles.headSlot} />
        <div className={styles.headTabs}>
          <div className={kit.seg} role="tablist" aria-label="Справочники заказа" onKeyDown={onTabKeys} tabIndex={-1}>
            {ORDER_SETTINGS_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                id={`order-settings-tab-${t.id}`}
                aria-controls="order-settings-tabpanel"
                aria-selected={active === t.id}
                tabIndex={active === t.id ? 0 : -1}
                onClick={() => select(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </PageHead>

      {readOnly && (
        <p className={kit.note} role="note">
          На&nbsp;телефоне справочники только для просмотра. Править&nbsp;— с&nbsp;компьютера.
        </p>
      )}

      <div
        id="order-settings-tabpanel"
        role="tabpanel"
        aria-labelledby={`order-settings-tab-${active}`}
        tabIndex={-1}
        className={styles.panel}
      >
        <HeadSlot.Provider value={headSlot}>
          {Panel ? (
            <Suspense fallback={<p className={kit.muted} role="status">Загрузка вкладки…</p>}>
              <Panel readOnly={readOnly} />
            </Suspense>
          ) : (
            <EmptyState icon="settings" title="Справочник не найден" text="Выберите вкладку выше." />
          )}
        </HeadSlot.Provider>
      </div>
    </div>
  );
}
