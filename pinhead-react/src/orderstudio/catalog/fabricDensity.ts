/**
 * Ткань по плотности (конструктор изделия, 08.12): ступени «легче / стандарт /
 * плотнее» по категории модели и доступность цвета палитры в плотности ткани.
 *
 * Ступени — константа: граница стандарта своя у лёгкого слоя (футболки,
 * лонгсливы, поло) и у тёплого (худи, свитшоты, штаны). Категория без границ
 * (аксессуары) ступеней не делит — ткани идут одним списком.
 */

export type DensityTier = 'light' | 'standard' | 'heavy';

export const TIER_LABELS: Record<DensityTier, string> = {
  light: 'Легче',
  standard: 'Стандарт',
  heavy: 'Плотнее',
};

/** Стандарт — от `from` до `to` г/м² включительно; ниже — легче, выше — плотнее */
const STANDARD: Record<string, { from: number; to: number }> = {
  tshirts: { from: 180, to: 215 },
  longsleeves: { from: 180, to: 215 },
  polo: { from: 180, to: 215 },
  sweatshirts: { from: 320, to: 360 },
  halfzips: { from: 320, to: 360 },
  hoodies: { from: 320, to: 360 },
  ziphoodies: { from: 320, to: 360 },
  pants: { from: 320, to: 360 },
  shorts: { from: 320, to: 360 },
  bombers: { from: 320, to: 360 },
};

export function densityTier(category: string | null | undefined, density: number | null | undefined): DensityTier | null {
  const std = category ? STANDARD[category] : undefined;
  if (!std || !density) return null;
  if (density < std.from) return 'light';
  return density > std.to ? 'heavy' : 'standard';
}

export interface DensityGroup<T> {
  tier: DensityTier;
  /** «320–350 г/м²» или «320 г/м²» */
  range: string;
  fabrics: T[];
}

/** Ткани по ступеням в порядке «легче → плотнее», внутри — по плотности; ткань без плотности — в стандарт */
export function groupByDensity<T extends { density?: number | null }>(
  category: string | null | undefined,
  fabrics: readonly T[],
): DensityGroup<T>[] | null {
  if (!category || !STANDARD[category]) return null;
  const order: DensityTier[] = ['light', 'standard', 'heavy'];
  return order
    .map((tier) => {
      const list = fabrics
        .filter((f) => (densityTier(category, f.density) ?? 'standard') === tier)
        .sort((a, b) => (a.density ?? 0) - (b.density ?? 0));
      const ds = list.map((f) => f.density).filter((d): d is number => Boolean(d));
      const lo = Math.min(...ds);
      const hi = Math.max(...ds);
      const range = ds.length === 0 ? '' : lo === hi ? `${lo} г/м²` : `${lo}–${hi} г/м²`;
      return { tier, range, fabrics: list };
    })
    .filter((g) => g.fabrics.length > 0);
}

/** Цвет палитры с необязательным списком плотностей, где он есть; пусто — во всех */
export interface DensityLimitedColor {
  densities?: readonly number[];
}

export function colorInDensity(color: DensityLimitedColor, density: number | null | undefined): boolean {
  if (!color.densities?.length || !density) return true;
  return color.densities.includes(density);
}

/** «Есть в 320, 350 г/м²» — для подсказки у погашенного цвета */
export function colorDensitiesText(color: DensityLimitedColor): string {
  return color.densities?.length ? `есть в ${[...color.densities].sort((a, b) => a - b).join(', ')} г/м²` : '';
}
