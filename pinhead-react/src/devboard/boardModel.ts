import { factoryToday, parseDateLocal } from '../utils/date';

export type TaskStatus = 'backlog' | 'in_progress' | 'review' | 'done';
export type TaskPriority = 'high' | 'normal' | 'low';

export interface BoardMember {
  user_id: string;
  name: string;
}

export interface TaskDraft {
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  due_on: string | null;
  assignee_id: string | null;
  project: string;
  /** Ключи скриншотов в бакете `dev-board` */
  images: string[];
}

export interface BoardTask extends TaskDraft {
  id: string;
  position: number;
  archived_at: string | null;
  created_by: string | null;
  created_at: string;
  comment_count: number;
}

export interface TaskComment {
  id: string;
  body: string;
  images: string[];
  author_id: string | null;
  created_at: string;
}

export const COLUMNS: { id: TaskStatus; label: string }[] = [
  { id: 'backlog', label: 'Очередь' },
  { id: 'in_progress', label: 'В\u00A0работе' },
  { id: 'review', label: 'На\u00A0проверке' },
  { id: 'done', label: 'Готово' },
];

export const PRIORITY_LABELS: Record<TaskPriority, string> = {
  high: 'Высокий',
  normal: 'Обычный',
  low: 'Низкий',
};

export const EMPTY_DRAFT: TaskDraft = {
  title: '',
  description: '',
  status: 'backlog',
  priority: 'normal',
  due_on: null,
  assignee_id: null,
  project: '',
  images: [],
};

/** Короткий предлог или союз не остаётся в конце строки: пробел после него — неразрывный */
export function keepShortWords(text: string): string {
  return text.replace(/(?<=^|\s)([а-яё]{1,2}) /gi, '$1\u00A0');
}

/** Знак препинания в конце фразы в ссылку не входит */
const LINK = /(https?:\/\/[^\s<>"«»]*[^\s<>"«».,;:!?)\]}'…])/;

/** Текст кусками: ссылки отдельно, чтобы показать их нажимаемыми */
export function splitLinks(text: string): { text: string; link: boolean }[] {
  return text.split(LINK).map((part, i) => ({ text: part, link: i % 2 === 1 })).filter((part) => part.text);
}

/** = `file_size_limit` и `allowed_mime_types` бакета, `cardinality(images)` таблиц */
export const SHOT_TYPES: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };
export const MAX_SHOTS = 10;
const MAX_SHOT_BYTES = 10 * 1024 * 1024;

/** Тип — по первым байтам: `File.type` браузер берёт из расширения */
export async function shotType(file: Blob): Promise<string> {
  const head = String.fromCharCode(...new Uint8Array(await file.slice(0, 12).arrayBuffer()));
  if (head.startsWith('\x89PNG')) return 'image/png';
  if (head.startsWith('\xFF\xD8\xFF')) return 'image/jpeg';
  return head.startsWith('RIFF') && head.endsWith('WEBP') ? 'image/webp' : '';
}

export function shotProblem(file: Blob, type: string): string {
  if (!type) return 'Подходят только картинки PNG, JPG или\u00A0WEBP.';
  if (file.size > MAX_SHOT_BYTES) return 'Картинка больше 10\u00A0МБ.';
  return '';
}

/** «22 дек, 14:05»; год — только у прошлых лет */
export function formatMoment(iso: string): string {
  const sameYear = new Date(iso).getFullYear() === new Date().getFullYear();
  return new Date(iso).toLocaleString('ru-RU', {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', ...(sameYear ? {} : { year: 'numeric' }),
  }).replace('.', '').replace(' г.', '');
}

/** Значение фильтра «не заполнено» — у ответственного и у проекта */
export const NONE = 'none';

export interface BoardFilter {
  assignee: string;
  project: string;
}

export function matchesFilter(task: BoardTask, { assignee, project }: BoardFilter): boolean {
  const byAssignee = !assignee || (assignee === NONE ? !task.assignee_id : task.assignee_id === assignee);
  const byProject = !project || (project === NONE ? !task.project : task.project === project);
  return byAssignee && byProject;
}

export function isOverdue(task: BoardTask): boolean {
  return !!task.due_on && task.status !== 'done' && task.due_on < factoryToday();
}

/** Срок ближе этого числа дней — предупреждение, как у карточки канбана ERP */
const SOON_DAYS = 3;

/** Цвет точки у срока; у готовой задачи и без срока точки нет */
export function dueTone(task: BoardTask): 'overdue' | 'soon' | 'later' | null {
  if (!task.due_on || task.status === 'done') return null;
  if (isOverdue(task)) return 'overdue';
  const days = (Date.parse(task.due_on) - Date.parse(factoryToday())) / 86_400_000;
  return days <= SOON_DAYS ? 'soon' : 'later';
}

export function formatDueOn(due: string): string {
  const sameYear = due.slice(0, 4) === factoryToday().slice(0, 4);
  return parseDateLocal(due)?.toLocaleDateString('ru-RU', {
    day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }),
  }).replace('.', '').replace(' г.', '') ?? due;
}

/**
 * Перестановка на экране до ответа сервера: карточка встаёт перед `beforeId`,
 * без него — в конец колонки. Повторяет `dev_board_move`.
 */
export function moveTask(
  tasks: BoardTask[], id: string, status: TaskStatus, beforeId: string | null,
): BoardTask[] {
  const task = tasks.find((t) => t.id === id);
  if (!task) return tasks;
  const rest = tasks.filter((t) => t.id !== id);
  const at = beforeId ? rest.findIndex((t) => t.id === beforeId) : rest.length;
  const place = at < 0 ? rest.length : at;
  return [...rest.slice(0, place), { ...task, status }, ...rest.slice(place)];
}
