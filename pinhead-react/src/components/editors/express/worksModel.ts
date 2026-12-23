/** Режим «Обработки»: на сколько выбранные работы поднимают цену изделия */
import { getPrices } from '../../../utils/pricing';
import { chargeableExtras, garmentSellPrice, hardwareSum, markupFor, overheadOf, round2 } from '../../../utils/costRules';
import type { ExtraItem, SkuItem } from '../../../types/catalog';

export interface WorksInput {
  sku: SkuItem;
  qty: number;
  selected: string[];
  extrasCatalog: ExtraItem[];
}

export function worksQuote({ sku, qty, selected, extrasCatalog }: WorksInput) {
  const P = getPrices();
  const codes = chargeableExtras(sku, selected);
  const sewn = extrasCatalog.filter((e) => !e.hardware);
  const sum = codes.reduce((s, c) => s + (sewn.find((e) => e.code === c)?.price || 0), 0);
  const works = round2(sum * (sku.priceMultiplier ?? 1));
  const markupPct = markupFor(P, qty, sku.category, sku);
  const unit = garmentSellPrice(P, works, markupPct, 0) + hardwareSum(codes, extrasCatalog);
  return {
    works,
    markupPct,
    overheadPct: overheadOf(P),
    unit,
    total: round2(unit * qty),
    included: selected.filter((c) => sku.includedExtras?.includes(c)),
  };
}
