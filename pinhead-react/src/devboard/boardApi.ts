import { supabase } from '../lib/supabase';
import { SHOT_TYPES, shotType } from './boardModel';
import type { BoardMember, BoardTask, TaskComment, TaskDraft, TaskStatus } from './boardModel';
import type { TaskEvent } from './history';

const BUCKET = 'dev-board';
const COMMENT_FIELDS = 'id, body, images, author_id, created_at';

/** Ошибки бросаются: экран сам решает, показать «Повторить» или сообщение */
export async function fetchBoard(): Promise<{ members: BoardMember[]; names: Map<string, string>; tasks: BoardTask[] }> {
  const [members, authors, tasks] = await Promise.all([
    supabase.rpc('dev_board_people'),
    supabase.rpc('dev_board_authors'),
    supabase
      .from('dev_board_tasks')
      .select('id, number, title, description, status, priority, kind, due_on, assignee_id, reviewer_id, released_at, reported_screen, reported_build, project, images, position, archived_at, created_by, created_at, comments:dev_board_comments(count)')
      .order('position')
      .order('created_at')
      .order('id'),
  ]);
  if (members.error) throw members.error;
  if (authors.error) throw authors.error;
  if (tasks.error) throw tasks.error;
  const people = [...authors.data, ...members.data] as BoardMember[];
  return {
    members: members.data as BoardMember[],
    names: new Map(people.map((person) => [person.user_id, person.name])),
    tasks: tasks.data.map(({ comments, ...task }) => ({ ...task, comment_count: comments[0]?.count ?? 0 }) as BoardTask),
  };
}

export async function createTask(draft: TaskDraft): Promise<void> {
  const { error } = await supabase.from('dev_board_tasks').insert(draft);
  if (error) throw error;
}

export async function updateTask(
  id: string, patch: Partial<TaskDraft> & { archived_at?: string | null },
): Promise<void> {
  // `select` обязателен: без него обновление, не нашедшее строки, выглядит успехом
  const { error } = await supabase.from('dev_board_tasks').update(patch).eq('id', id).select('id').single();
  if (error) throw error;
}

export async function moveTaskOnServer(id: string, status: TaskStatus, beforeId: string | null): Promise<void> {
  const { error } = await supabase.rpc('dev_board_move', { p_id: id, p_status: status, p_before: beforeId });
  if (error) throw error;
}

/** Задачу уже увели с проверки: решение не записано */
export class StageChangedError extends Error {}

/** `reason` — вернуть в работу, без него — принять */
export async function reviewTask(id: string, reason?: string): Promise<void> {
  const { error } = await supabase.rpc('dev_board_review', { p_id: id, p_accept: reason === undefined, p_reason: reason ?? null });
  if (error?.code === 'P0001') throw new StageChangedError(error.message);
  if (error) throw error;
}

export async function markReleased(ids: string[]): Promise<number> {
  const { data, error } = await supabase.rpc('dev_board_mark_released', { p_ids: ids });
  if (error) throw error;
  return data as number;
}

const MAX_EVENTS = 200;

/** Свежее — первым */
export async function fetchEvents(taskId: string): Promise<TaskEvent[]> {
  const { data, error } = await supabase
    .from('dev_board_events').select('id, actor_id, field, old_value, new_value, created_at')
    .eq('task_id', taskId).order('id', { ascending: false }).limit(MAX_EVENTS);
  if (error) throw error;
  return data as TaskEvent[];
}

export async function fetchComments(taskId: string): Promise<TaskComment[]> {
  const { data, error } = await supabase
    .from('dev_board_comments').select(COMMENT_FIELDS).eq('task_id', taskId).order('created_at').order('id');
  if (error) throw error;
  return data as TaskComment[];
}

export async function addComment(taskId: string, body: string, images: string[]): Promise<TaskComment> {
  const { data, error } = await supabase
    .from('dev_board_comments').insert({ task_id: taskId, body, images }).select(COMMENT_FIELDS).single();
  if (error) throw error;
  return data as TaskComment;
}

export async function deleteComment(id: string): Promise<void> {
  const { error } = await supabase.from('dev_board_comments').delete().eq('id', id).select('id').single();
  if (error) throw error;
}

/** Файлы по ключу неизменны: приложенное и скачанное до перезагрузки страницы второй раз не качаем */
const shotCache = new Map<string, Promise<Blob>>();

const WEBP_QUALITY = 0.9;

/** WEBP тех же размеров в несколько раз легче PNG; не вышло или не легче — `null` */
async function shrinkShot(shot: Blob): Promise<Blob | null> {
  try {
    const bitmap = await createImageBitmap(shot);
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0);
    bitmap.close();
    const small = await new Promise<Blob | null>((resolve) => { canvas.toBlob(resolve, 'image/webp', WEBP_QUALITY); });
    // Браузер без записи WEBP молча отдаёт PNG
    return small?.type === 'image/webp' && small.size < shot.size ? small : null;
  } catch {
    return null;
  }
}

export async function uploadShot(file: Blob, sniffedType: string): Promise<string> {
  // Тип формы загрузки клиент берёт у самого Blob, а не из `contentType`
  const original = new Blob([file], { type: sniffedType });
  const small = await shrinkShot(original);
  const shot = small ?? original;
  const contentType = small ? 'image/webp' : sniffedType;
  const path = `${crypto.randomUUID()}.${SHOT_TYPES[contentType]}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, shot, { contentType });
  if (error) throw error;
  shotCache.set(path, Promise.resolve(shot));
  return path;
}

export function downloadShot(path: string): Promise<Blob> {
  const cached = shotCache.get(path);
  if (cached) return cached;
  const loading = fetchShot(path);
  shotCache.set(path, loading);
  loading.catch(() => shotCache.delete(path));
  return loading;
}

async function fetchShot(path: string): Promise<Blob> {
  const { data, error } = await supabase.storage.from(BUCKET).download(path);
  if (error) throw error;
  // Файл открывают и отдельной вкладкой нашего адреса: SVG или HTML выполнил бы там скрипт
  const type = await shotType(data);
  if (!type) throw new Error('Not an image');
  return new Blob([data], { type });
}

/** Уборка за собой: сбой оставит лишний файл в закрытом бакете, человеку о нём знать незачем */
export async function removeShots(paths: string[]): Promise<void> {
  paths.forEach((path) => shotCache.delete(path));
  if (paths.length > 0) await supabase.storage.from(BUCKET).remove(paths);
}
