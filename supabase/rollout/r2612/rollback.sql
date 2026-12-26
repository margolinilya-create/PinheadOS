-- Откат миграции 20261226090000: СНАЧАЛА вернуть прежний сайт, потом этот файл.
-- Удаляет номера, типы, проверяющих, отметки выкладки и всю историю. Комментарии
-- с причинами возврата остаются.
begin;
drop trigger dev_board_tasks_log on public.dev_board_tasks;
drop trigger dev_board_tasks_unrelease on public.dev_board_tasks;
drop function public.dev_board_review(uuid, boolean, text);
drop function public.dev_board_mark_released(uuid[]);
drop function public.dev_board_authors();
drop function public.dev_board_log();
drop function public.dev_board_unrelease();
drop table public.dev_board_events;

alter table public.dev_board_tasks
  drop column number, drop column kind, drop column reviewer_id,
  drop column released_at, drop column reported_screen, drop column reported_build;
grant insert, update on public.dev_board_tasks to authenticated;

notify pgrst, 'reload schema';
commit;
