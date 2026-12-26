import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';

export interface MockTask {
  id: string;
  title: string;
  status: string;
  position: number;
  archived_at: string | null;
  [field: string]: unknown;
}

export interface MockComment {
  id: string;
  task_id: string;
  body: string;
  images: string[];
  author_id: string;
  created_at: string;
}

export interface MockEvent {
  id: number;
  task_id: string;
  actor_id: string;
  field: string;
  old_value: string | null;
  new_value: string | null;
  created_at: string;
}

/** `dev` — тот, под кем идёт прогон (dev-автологин) */
const MEMBERS = [
  { user_id: 'dev', name: 'Саша' },
  { user_id: 'u-anna', name: 'Анна' },
  { user_id: 'u-boris', name: 'Борис' },
];

/** Тело загруженного файла: разбирать форму загрузки ради байтов незачем */
export const SHOT = readFileSync(new URL('../../fixtures/logo-300dpi.png', import.meta.url));

/**
 * Таблицы доски состоянием: задачи живут в памяти прогона и переживают
 * перезагрузку страницы. `dev_board_move` повторяет одноимённую функцию
 * миграции. Скриншоты — тела файлов в `files`. Ставить ПОСЛЕ `installSupabaseMock`.
 */
export async function installDevBoardMock(page: Page, options: { members?: typeof MEMBERS } = {}) {
  const state = {
    tasks: [] as MockTask[],
    comments: [] as MockComment[],
    events: [] as MockEvent[],
    /** Авторы без доступа к доске: имена видны, назначить нельзя */
    authors: [{ user_id: 'u-oleg', name: 'Менеджер Олег' }],
    files: new Map<string, Buffer>(),
    members: options.members ?? MEMBERS,
    offline: false,
    /** База отвечает «слишком много сообщений» */
    reportLimit: false,
    /** Сообщение записано, а ответ до сайта не дошёл */
    loseReportReply: false,
    /** Отправка комментария ждёт этого обещания */
    commentGate: Promise.resolve(),
    /** …а ответ на загрузку файла — этого */
    uploadGate: Promise.resolve(),
    /** …а скачивание файла — этого */
    downloadGate: Promise.resolve(),
  };

  const log = (task: MockTask, field: string, old_value: string | null, new_value: string | null) => state.events.push({
    id: state.events.length + 1, task_id: task.id, actor_id: 'dev', field, old_value, new_value, created_at: '2026-12-22T09:05:00Z',
  });
  /** Этап меняют перенос и проверка; возврат в работу снимает отметку «на сайте» */
  const setStatus = (task: MockTask, status: string) => {
    if (task.status !== status) log(task, 'status', task.status, status);
    task.status = status;
    if (status === 'backlog' || status === 'in_progress') task.released_at = null;
  };

  /** Файл, на который ссылается задача или комментарий, база не удаляет и второй раз не прикладывает */
  const attached = (path: string) => state.tasks.some((t) => (t.images as string[] | undefined)?.includes(path))
    || state.comments.some((c) => c.images.includes(path));

  await page.route('**/storage/v1/object/dev-board**', async (route) => {
    const request = route.request();
    if (state.offline) return route.fulfill({ status: 503, json: { message: 'offline' } });
    const key = new URL(request.url()).pathname.split('/dev-board/')[1];
    if (request.method() === 'POST') {
      state.files.set(key, SHOT);
      await state.uploadGate;
      return route.fulfill({ json: { Key: `dev-board/${key}` } });
    }
    if (request.method() === 'DELETE') {
      (request.postDataJSON().prefixes as string[]).filter((path) => !attached(path)).forEach((path) => state.files.delete(path));
      return route.fulfill({ json: [] });
    }
    await state.downloadGate;
    const body = state.files.get(key);
    return body ? route.fulfill({ contentType: 'image/png', body }) : route.fulfill({ status: 404, json: {} });
  });

  await page.route('**/rest/v1/**dev_board_*', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const name = url.pathname.split('/').pop();
    if (state.offline) return route.fulfill({ status: 503, json: { message: 'offline' } });
    if (name === 'dev_board_people') return route.fulfill({ json: state.members });
    if (name === 'dev_board_authors') return route.fulfill({ json: [...state.members, ...state.authors] });

    const body = request.postDataJSON();
    if (name === 'dev_board_move') {
      const task = state.tasks.find((t) => t.id === body.p_id)!;
      const column = state.tasks
        .filter((t) => t.status === body.p_status && !t.archived_at && t !== task)
        .sort((a, b) => a.position - b.position);
      const at = column.findIndex((t) => t.id === body.p_before);
      column.splice(at < 0 ? column.length : at, 0, task);
      setStatus(task, body.p_status);
      column.forEach((t, i) => { t.position = i; });
      return route.fulfill({ status: 204 });
    }
    if (name === 'dev_board_review') {
      const task = state.tasks.find((t) => t.id === body.p_id)!;
      if (task.status !== 'review' || task.archived_at) return route.fulfill({ status: 400, json: { code: 'P0001', message: 'Этап уже изменили' } });
      if (!body.p_accept) {
        log(task, 'returned', null, body.p_reason);
        state.comments.push({
          id: `comment-${state.comments.length + 1}`, task_id: task.id, body: `Вернули на доработку: ${body.p_reason}`,
          images: [], author_id: 'dev', created_at: '2026-12-22T09:05:00Z',
        });
      }
      setStatus(task, body.p_accept ? 'done' : 'in_progress');
      return route.fulfill({ status: 204 });
    }
    if (name === 'dev_board_mark_released') {
      const waiting = state.tasks.filter((t) => body.p_ids.includes(t.id) && t.status === 'review' && !t.released_at && !t.archived_at);
      waiting.forEach((task) => { task.released_at = '2026-12-22T09:00:00Z'; log(task, 'released', null, task.released_at as string); });
      return route.fulfill({ json: waiting.length });
    }
    if (name === 'dev_board_report') {
      if (state.reportLimit) return route.fulfill({ status: 400, json: { code: 'P0001', message: 'Слишком много сообщений' } });
      const repeated = state.tasks.find((t) => t.created_by === 'dev' && t.reported_screen && t.title === body.p_title
        && t.description === body.p_details && String(t.images) === String(body.p_images));
      if (repeated) return route.fulfill({ json: repeated.number });
      if ((body.p_images as string[]).some((path) => attached(path) || !state.files.has(path))) {
        return route.fulfill({ status: 400, json: { code: 'P0002', message: 'Скриншот недоступен' } });
      }
      const number = Math.max(0, ...state.tasks.map((t) => Number(t.number))) + 1;
      state.tasks.push({
        id: `task-${number}`, number, title: body.p_title, description: body.p_details, kind: body.p_kind, images: body.p_images,
        reported_screen: body.p_screen, reported_build: body.p_build, status: 'backlog', priority: 'normal', due_on: null, project: '',
        assignee_id: null, reviewer_id: null, released_at: null, position: number, archived_at: null, created_by: 'dev', created_at: '2026-12-21T09:00:00Z',
      });
      if (state.loseReportReply) return route.fulfill({ status: 503, json: { message: 'offline' } });
      return route.fulfill({ json: number });
    }
    if (name === 'dev_board_my_reports') {
      const mine = state.tasks.filter((t) => t.created_by === 'dev' && t.reported_screen).reverse();
      return route.fulfill({ json: mine.map((t) => ({ number: t.number, title: t.title, kind: t.kind, status: t.status, archived: !!t.archived_at, created_at: t.created_at })) });
    }
    if (name === 'dev_board_events') {
      const taskId = url.searchParams.get('task_id')?.replace('eq.', '');
      return route.fulfill({ json: state.events.filter((e) => e.task_id === taskId).reverse() });
    }
    if (name === 'dev_board_comments') {
      if (request.method() === 'POST') {
        await state.commentGate;
        const comment = {
          ...body, id: `comment-${state.comments.length + 1}`, author_id: 'dev', created_at: '2026-12-22T09:05:00Z',
        };
        state.comments.push(comment);
        return route.fulfill({ status: 201, json: comment });
      }
      const eq = (field: string) => url.searchParams.get(field)?.replace('eq.', '');
      if (request.method() === 'DELETE') {
        state.comments = state.comments.filter((c) => c.id !== eq('id'));
        return route.fulfill({ json: { id: eq('id') } });
      }
      return route.fulfill({ json: state.comments.filter((c) => c.task_id === eq('task_id')) });
    }
    if (request.method() === 'POST') {
      state.tasks.push({
        kind: 'task', reviewer_id: 'dev', released_at: null, number: state.tasks.length + 1, ...body, id: `task-${state.tasks.length + 1}`, position: 1e9 + state.tasks.length, archived_at: null,
        created_by: 'dev', created_at: '2026-12-21T09:00:00Z',
      });
      return route.fulfill({ status: 201 });
    }
    if (request.method() === 'PATCH') {
      const id = url.searchParams.get('id')?.replace('eq.', '');
      const task = state.tasks.find((t) => t.id === id)!;
      Object.assign(task, body);
      return route.fulfill({ json: { id } });
    }
    return route.fulfill({
      json: [...state.tasks].sort((a, b) => a.position - b.position).map((task) => ({
        ...task, comments: [{ count: state.comments.filter((c) => c.task_id === task.id).length }],
      })),
    });
  });

  return state;
}
