import { supabase } from '../lib/supabase';
import { CURRENT_BUILD } from '../lib/appVersion';
import type { TaskKind, TaskStatus } from './boardModel';

/** Сообщение сотрудника: доску он не видит, только номер и состояние своих сообщений */
export interface MyReport {
  number: number;
  title: string;
  kind: TaskKind;
  status: TaskStatus;
  archived: boolean;
  created_at: string;
}

export interface ReportDraft {
  title: string;
  details: string;
  kind: 'bug' | 'idea';
  images: string[];
}

export const MAX_REPORT_SHOTS = 5;
const MAX_SCREEN = 500;

/** Слишком много сообщений подряд */
export class ReportLimitError extends Error {}

/** Скриншот уже приложен к другому сообщению или удалён */
export class ReportShotError extends Error {}

/** Возвращает номер задачи. `screen` — адрес экрана внутри сайта */
export async function sendReport({ title, details, kind, images }: ReportDraft, screen: string): Promise<number> {
  const { data, error } = await supabase.rpc('dev_board_report', {
    p_title: title,
    p_details: details,
    p_kind: kind,
    // Адресную строку правят руками: недопустимый знак в ней не должен помешать отправке
    p_screen: screen.replace(/[\s\\]/g, encodeURIComponent).slice(0, MAX_SCREEN),
    p_build: CURRENT_BUILD,
    p_images: images,
  });
  if (error?.code === 'P0001') throw new ReportLimitError(error.message);
  if (error?.code === 'P0002') throw new ReportShotError(error.message);
  if (error) throw error;
  return data as number;
}

/** Свежее — первым */
export async function fetchMyReports(): Promise<MyReport[]> {
  const { data, error } = await supabase.rpc('dev_board_my_reports');
  if (error) throw error;
  return data as MyReport[];
}

const STATES: Record<TaskStatus, string> = { backlog: 'Принято', in_progress: 'В\u00A0работе', review: 'Проверяем', done: 'Исправлено' };

export function reportState({ status, kind, archived }: MyReport): string {
  if (status === 'done') return kind === 'idea' ? 'Сделано' : STATES.done;
  return archived ? 'Закрыто' : STATES[status];
}
