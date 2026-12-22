const CATEGORY_TO_TYPE: Record<string, string> = {
  tshirts: 'tee', longsleeves: 'longsleeve', polo: 'polo',
  hoodies: 'hoodie', sweatshirts: 'sweat', ziphoodies: 'zip-hoodie',
  halfzips: 'half-zip', bombers: 'bomber',
  pants: 'pants', shorts: 'shorts', accessories: 'shopper',
};

/** Силуэт модели каталога: свой, иначе по категории */
export function skuGarmentType(sku: { mockupType?: string | null; category: string }): string {
  return sku.mockupType || CATEGORY_TO_TYPE[sku.category] || sku.category;
}
