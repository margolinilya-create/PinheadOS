// Product slice: SKU, fabric, color, fit, sizes, customSizes, extras, labels, labelConfig
import { SIZES } from '../../data';
import { initSizes, sizeOrder } from './helpers';
import type { CustomSize, LabelConfig } from '../../types/order';
import type { ExtraItem, SkuItem, CategoryRules } from '../../types/catalog';
import { skuGarmentType } from '../../utils/garmentType';
import { extrasForSku, getEffectiveRules } from '../../utils/skuRules';
import { isAccessory } from '../../utils/pricingCore';

/**
 * Модель с размерами ↔ без размеров: в «один размер» тираж переходит суммой, обратно
 * его делить не по чему — ряд пустой. Иначе штуки остались бы в заказе невидимыми.
 */
function sizesForType(s: Record<string, unknown>, prevType: string, type: string): Record<string, unknown> {
  if (isAccessory(prevType) === isAccessory(type)) return {};
  if (!isAccessory(type)) return { sizes: initSizes(), customSizes: [] };
  const qty = [...Object.values(s.sizes as Record<string, number>), ...(s.customSizes as CustomSize[]).map((c) => c.qty)]
    .reduce((a: number, n) => a + (parseInt(String(n)) || 0), 0);
  return { sizes: { 'ONE SIZE': qty }, customSizes: [] };
}

/** Выбранные обработки, которые есть и у новой модели */
function keptExtras(s: Record<string, unknown>, sku: SkuItem): string[] {
  const fits = new Set(extrasForSku(sku, (s.extrasCatalog || []) as ExtraItem[]).map((e) => e.code));
  return ((s.extras || []) as string[]).filter((code) => fits.has(code));
}

/** Ткань входит в разрешённые модели; без ограничения у модели подходит любая ткань группы */
const fabricAllowed = (sku: SkuItem, fabric: string): boolean => !sku.allowedFabrics?.length || sku.allowedFabrics.includes(fabric);

type SetFn = (update: Record<string, unknown> | ((s: Record<string, unknown>) => Record<string, unknown>)) => void;

export const productSlice = (set: SetFn, _get: () => Record<string, unknown>) => ({
  // Initial state for product fields is provided by defaultItemFields in the main store
  // These are the actions:

  // ─── SKU selection ───
  /** `sameShelf` — замена на модель той же группы: ткань, цвет и обработки, которые ей подходят, остаются */
  selectSku: (sku: SkuItem, { sameShelf = false } = {}) => set((s: Record<string, unknown>) => {
    const type = skuGarmentType(sku);
    const prevType = s.type as string;
    const currentSku = s.sku as SkuItem | null;
    const needReset = prevType !== type || !currentSku || currentSku.code !== sku.code;

    // Resolve category rules to get defaults
    const categoryRules = (s.categoryRules || []) as CategoryRules[];
    const rules = getEffectiveRules(sku, categoryRules);
    const defaultExtras = rules.defaultExtras?.length ? rules.defaultExtras : [];

    // Apply label presets from rules if available
    const labelConfig = rules.labelPresets
      ? { ...(s.labelConfig as LabelConfig), ...rules.labelPresets }
      : s.labelConfig;

    return {
      sku,
      type,
      fit: sku.fit || 'regular',
      fitChosen: true,
      ...sizesForType(s, prevType, type),
      ...(needReset ? {
        ...(sameShelf && fabricAllowed(sku, s.fabric as string) ? {} : { fabric: '', color: '' }),
        extras: sameShelf ? keptExtras(s, sku) : defaultExtras,
        labels: [],
        zones: sku.zones?.length ? [sku.zones[0]] : [],
        zoneTechs: {},
        zonePrints: {},
        dtgZones: {},
        embZones: {},
        dtfZones: {},
        labelConfig,
      } : {}),
    };
  }),
  setSkuFilter: (f: string) => set({ skuFilter: f }),
  // ─── Fabric & Color ───
  selectFabric: (key: string) => set((s: Record<string, unknown>) => ({
    fabric: key,
    ...(s.fabric !== key ? { color: '' } : {}),
  })),
  selectColor: (code: string) => set({ color: code }),
  setColorSupplier: (sup: string) => set({ colorSupplier: sup }),

  // ─── Fit ───
  selectFit: (fit: string) => set((s: Record<string, unknown>) => ({
    fit,
    fitChosen: true,
    ...(s.fit !== fit ? { fabric: '', color: '' } : {}),
  })),

  // ─── Sizes ───
  setSize: (size: string, qty: number | string) => set((s: Record<string, unknown>) => ({
    sizes: { ...(s.sizes as Record<string, number>), [size]: Math.max(0, parseInt(String(qty)) || 0) },
  })),
  setOneSizeQty: (qty: number | string) => set({ sizes: { 'ONE SIZE': Math.max(0, parseInt(String(qty)) || 0) }, customSizes: [] }),

  // ─── Extras ───
  toggleExtra: (code: string) => set((s: Record<string, unknown>) => ({
    extras: (s.extras as string[]).includes(code)
      ? (s.extras as string[]).filter((c: string) => c !== code)
      : [...(s.extras as string[]), code],
  })),

  // ─── Labels ───
  setLabelConfig: (section: string, key: string, value: unknown) => set((s: Record<string, unknown>) => ({
    labelConfig: {
      ...(s.labelConfig as LabelConfig),
      [section]: { ...((s.labelConfig as Record<string, Record<string, unknown>>)[section]), [key]: value },
    },
  })),
  toggleCareLabel: () => set((s: Record<string, unknown>) => ({
    labelConfig: {
      ...(s.labelConfig as LabelConfig),
      careLabel: { ...(s.labelConfig as LabelConfig).careLabel, enabled: !(s.labelConfig as LabelConfig).careLabel.enabled },
    },
  })),

  // ─── Custom Sizes ───
  addCustomSize: (label: string) => set((s: Record<string, unknown>) => {
    const customSizes = s.customSizes as CustomSize[];
    const raw = (label || '').trim().toUpperCase();
    const xMatch = raw.match(/^(X+)L$/);
    const newLabel = xMatch && xMatch[1].length >= 2
      ? `${xMatch[1].length}XL`
      : raw || `${customSizes.length + 7}XL`;
    const allLabels = [...SIZES, ...customSizes.map((c: CustomSize) => c.label.toUpperCase())];
    if (allLabels.includes(newLabel)) return {};
    const updated = [...customSizes, { label: newLabel, qty: 0 }];
    updated.sort((a, b) => sizeOrder(a.label) - sizeOrder(b.label));
    return { customSizes: updated };
  }),
  removeCustomSize: (idx: number) => set((s: Record<string, unknown>) => ({
    customSizes: (s.customSizes as CustomSize[]).filter((_: CustomSize, i: number) => i !== idx),
  })),
  setCustomSizeQty: (idx: number, qty: number | string) => set((s: Record<string, unknown>) => ({
    customSizes: (s.customSizes as CustomSize[]).map((c: CustomSize, i: number) => i === idx ? { ...c, qty: Math.max(0, parseInt(String(qty)) || 0) } : c),
  })),
  setCustomSizeLabel: (idx: number, label: string) => set((s: Record<string, unknown>) => {
    const updated = (s.customSizes as CustomSize[]).map((c: CustomSize, i: number) => i === idx ? { ...c, label } : c);
    updated.sort((a, b) => sizeOrder(a.label) - sizeOrder(b.label));
    return { customSizes: updated };
  }),
});
