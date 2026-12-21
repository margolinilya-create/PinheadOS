import { supabase } from '../lib/supabase';
import type { BoardMember, BoardTask, TaskDraft, TaskStatus } from './boardModel';

/** Ошибки бросаются: экран сам решает, показать «Повторить» или сообщение */
export async function fetchBoard(): Promise<{ members: BoardMember[]; tasks: BoardTask[] }> {
  const [members, tasks] = await Promise.all([
    supabase.from('dev_board_members').select('user_id, name').order('name'),
    supabase
      .from('dev_board_tasks')
      .select('id, title, description, status, priority, due_on, assignee_id, project, position, archived_at')
      .order('position')
      .order('created_at')
      .order('id'),
  ]);
  if (members.error) throw members.error;
  if (tasks.error) throw tasks.error;
  return { members: members.data, tasks: tasks.data as BoardTask[] };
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
