import { confirm } from '../../store/useConfirmStore';
import { pluralize } from '../../utils/i18n';

/**
 * Подтверждение «Разнести по цветам» — одно для меню изделия и плашки
 * многоцветной позиции на вкладке «Изделие». Разнесение уходит в базу
 * автосохранением без отмены, поэтому без вопроса не делается.
 *
 * @param {{ size_grid: { rows: { color: string }[] } }} item
 * @returns {Promise<boolean>}
 */
export function confirmSplit(item) {
  const colors = item.size_grid.rows.map((r) => r.color.trim() || 'без цвета');
  const n = colors.length;
  return confirm({
    title: 'Разнести по цветам?',
    message: `Изделий станет ${n}: ${colors.join(', ')}. Нанесения скопируются в\u00a0каждое`,
    confirmLabel: `Разнести на ${n} ${pluralize(n, 'изделие', 'изделия', 'изделий')}`,
  });
}
