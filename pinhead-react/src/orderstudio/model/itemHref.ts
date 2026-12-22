/** Раздел изделия на экране заказа; `item` — изделие целиком */
export type ItemSection = 'item' | 'model' | 'fabric' | 'sizes' | 'prints' | 'extras' | 'labels' | 'tz' | 'pack';

export const sectionId = (section: string): string => `item-sec-${section}`;

/** Ссылка на раздел: экран заказа выберет изделие, раскроет раздел и уберёт `sec` из адреса */
export const itemHref = (key: string, section: ItemSection = 'item'): string =>
  `?tab=item&item=${encodeURIComponent(key)}&sec=${section}`;
