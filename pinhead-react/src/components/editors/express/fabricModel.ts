/** Режим «Ткань на тираж»: сколько полотна и отделки купить */
import { materialPrice, resolveTrim } from '../../../utils/costRules';
import type { Fabric, MaterialUnit, SkuItem, Trim } from '../../../types/catalog';

/** Запас основного полотна при закупке; отделка — без запаса */
export const FABRIC_RESERVE = 1.05;
/** Надбавка расхода на большие размеры, м на штуку */
export const BIG_SIZE_M = { '3XL': 0.05, '4XL': 0.1, '5XL': 0.15, '6XL': 0.2 } as const;

export type BigSize = keyof typeof BIG_SIZE_M;
export type BigQty = Partial<Record<BigSize, number>>;

export interface FabricInput {
  sku: SkuItem;
  fabric: Fabric | null;
  qty: number;
  big: BigQty;
  trimCatalog: Trim[];
  usdRate: number;
}

export interface FabricRow {
  kind: 'main' | 'trim';
  /** null — ткань не выбрана или отделки нет в справочнике */
  name: string | null;
  supplier: string | null;
  unit: MaterialUnit;
  amount: number;
  /** null — нет метров в килограмме или это штуки */
  kg: number | null;
  /** null — нет цены */
  cost: number | null;
}

export const bigTotal = (big: BigQty): number => Object.values(big).reduce((n, v) => n + (v || 0), 0);

export function fabricPlan({ sku, fabric, qty, big, trimCatalog, usdRate }: FabricInput): FabricRow[] {
  const row = (kind: FabricRow['kind'], material: Fabric | Trim | null, unit: MaterialUnit, amount: number): FabricRow => {
    const price = materialPrice(material, usdRate);
    return {
      kind,
      name: material?.name ?? null,
      supplier: material?.supplier ?? null,
      unit,
      amount,
      kg: unit === 'm' && material?.mPerKg ? amount / material.mPerKg : null,
      cost: price == null ? null : Math.round(amount * price),
    };
  };
  // Больших размеров не бывает больше тиража: лишнее — ошибка ввода, считаем в тех же долях
  const share = Math.min(1, qty / Math.max(1, bigTotal(big)));
  const extra = Object.entries(BIG_SIZE_M).reduce((s, [size, m]) => s + (big[size as BigSize] || 0) * share * m, 0);
  const trim = resolveTrim(sku, fabric, trimCatalog);
  return [
    ...(sku.mainFabricUsage > 0 ? [row('main', fabric, 'm', (sku.mainFabricUsage * qty + extra) * FABRIC_RESERVE)] : []),
    ...(sku.trimUsage > 0 ? [row('trim', trim, trim?.unit ?? 'm', sku.trimUsage * qty)] : []),
  ];
}
