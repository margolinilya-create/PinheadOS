import type { Page } from '@playwright/test';

export interface MockTask {
  id: string;
  title: string;
  status: string;
  position: number;
  archived_at: string | null;
  [field: string]: unknown;
}

const MEMBERS = [
  { user_id: 'u-anna', name: 'Анна' },
  { user_id: 'u-boris', name: 'Борис' },
];

/**
 * Таблицы доски состоянием: задачи живут в памяти прогона и переживают
 * перезагрузку страницы. `dev_board_move` повторяет одноимённую функцию
 * миграции. Ставить ПОСЛЕ `installSupabaseMock`.
 */
export async function installDevBoardMock(page: Page, options: { members?: typeof MEMBERS } = {}) {
  const state = { tasks: [] as MockTask[], members: options.members ?? MEMBERS, offline: false };

  await page.route('**/rest/v1/**dev_board_*', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const name = url.pathname.split('/').pop();
    if (state.offline) return route.fulfill({ status: 503, json: { message: 'offline' } });
    if (name === 'dev_board_members') return route.fulfill({ json: state.members });

    const body = request.postDataJSON();
    if (name === 'dev_board_move') {
      const task = state.tasks.find((t) => t.id === body.p_id)!;
      const column = state.tasks
        .filter((t) => t.status === body.p_status && !t.archived_at && t !== task)
        .sort((a, b) => a.position - b.position);
      const at = column.findIndex((t) => t.id === body.p_before);
      column.splice(at < 0 ? column.length : at, 0, task);
      task.status = body.p_status;
      column.forEach((t, i) => { t.position = i; });
      return route.fulfill({ status: 204 });
    }
    if (request.method() === 'POST') {
      state.tasks.push({ ...body, id: `task-${state.tasks.length + 1}`, position: 1e9 + state.tasks.length, archived_at: null });
      return route.fulfill({ status: 201 });
    }
    if (request.method() === 'PATCH') {
      const id = url.searchParams.get('id')?.replace('eq.', '');
      const task = state.tasks.find((t) => t.id === id)!;
      Object.assign(task, body);
      return route.fulfill({ json: { id } });
    }
    return route.fulfill({ json: [...state.tasks].sort((a, b) => a.position - b.position) });
  });

  return state;
}
