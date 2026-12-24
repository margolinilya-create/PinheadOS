import { SKU_CATEGORIES } from '../../data/skuCatalog';
import type { ErpSkuCard } from '../../erp/types';

export type CardDraft = Record<'name' | 'category' | 'fit' | 'pattern_tech_name' | 'pattern_version' | 'price_min' | 'price_max' | 'description', string>;

/** Поля описания по порядку показа; у категории свой список, у описания — своё поле ниже */
export const CARD_FIELDS = [
  { key: 'fit', label: 'Крой' },
  { key: 'pattern_tech_name', label: 'Название лекал' },
  { key: 'pattern_version', label: 'Версия лекал' },
  { key: 'price_min', label: 'Цена от, ₽', number: true },
  { key: 'price_max', label: 'Цена до, ₽', number: true },
] as const;
const KEYS = ['name', 'category', 'fit', 'pattern_tech_name', 'pattern_version', 'price_min', 'price_max', 'description'] as const;

export const CATEGORIES = (SKU_CATEGORIES as { id: string; name: string }[]).map(({ id, name }) => ({ id, name }));
const categoryName = (id: string | null) => CATEGORIES.find((c) => c.id === id)?.name ?? id ?? '';

export function findCards(cards: ErpSkuCard[], query: string, status: string): ErpSkuCard[] {
  const q = query.trim().toLowerCase();
  return cards.filter((c) => (!status || c.status === status)
    && [c.name, c.code, c.pattern_tech_name, categoryName(c.category)].some((v) => (v ?? '').toLowerCase().includes(q)));
}

export const toCardDraft = (card: ErpSkuCard) => Object.fromEntries(KEYS.map((key) => [key, String(card[key] ?? '')])) as CardDraft;

/** Только изменённые поля: каждая правка поднимает версию карточки и попадает в историю */
export function cardPatch(card: ErpSkuCard, draft: CardDraft): Partial<ErpSkuCard> {
  const start = toCardDraft(card);
  return Object.fromEntries(KEYS.filter((key) => draft[key] !== start[key]).map((key) => {
    const text = draft[key].trim();
    if (!text) return [key, null];
    return [key, key === 'price_min' || key === 'price_max' ? Number(text) : text];
  }));
}

export const cardErrors = (draft: CardDraft): Record<string, string> => ({
  ...(!draft.name.trim() && { name: 'Укажите название' }),
  ...(Number(draft.price_min) < 0 && { price_min: 'Не меньше нуля' }),
  ...(Number(draft.price_max) < 0 && { price_max: 'Не меньше нуля' }),
  ...(draft.price_min !== '' && draft.price_max !== '' && Number(draft.price_min) > Number(draft.price_max) && { price_max: 'Меньше, чем «Цена от»' }),
});
