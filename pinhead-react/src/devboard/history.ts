import { COLUMNS, KIND_LABELS, PRIORITY_LABELS, formatDueOn } from './boardModel';

export interface TaskEvent {
  id: number;
  actor_id: string | null;
  field: string;
  old_value: string | null;
  new_value: string | null;
  created_at: string;
}

const PLAIN: Record<string, string> = {
  created: 'Задача создана',
  title: 'Изменено название',
  description: 'Изменено описание',
  images: 'Изменены скриншоты',
};

const LABELS: Record<string, string> = {
  status: 'Этап',
  priority: 'Приоритет',
  kind: 'Тип',
  due_on: 'Срок',
  project: 'Проект',
  assignee_id: 'Ответственный',
  reviewer_id: 'Проверяющий',
};

const STATUS_LABELS = Object.fromEntries(COLUMNS.map((column) => [column.id, column.label]));

function formatValue(field: string, value: string | null, names: Map<string, string>): string {
  if (!value) return 'нет';
  if (field === 'due_on') return formatDueOn(value);
  if (field.endsWith('_id')) return names.get(value) ?? 'Бывший участник';
  const labels: Record<string, string> = { ...STATUS_LABELS, ...PRIORITY_LABELS, ...KIND_LABELS };
  return field === 'project' ? value : labels[value] ?? value;
}

export function describeEvent({ field, old_value, new_value }: TaskEvent, names: Map<string, string>): string {
  if (field === 'returned') return `Вернули на\u00A0доработку: ${new_value}`;
  if (field === 'released') return new_value ? 'Отмечено: на\u00A0сайте' : 'Снята отметка «на\u00A0сайте»';
  if (field === 'archived') return new_value ? 'Задача в\u00A0архиве' : 'Задача снова на\u00A0доске';
  if (PLAIN[field]) return PLAIN[field];
  return `${LABELS[field] ?? field}: ${formatValue(field, old_value, names)} →\u00A0${formatValue(field, new_value, names)}`;
}
