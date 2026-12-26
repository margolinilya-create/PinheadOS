-- Откат миграции 20261226150000: СНАЧАЛА вернуть прежний сайт, потом этот файл.
-- Присланные сообщения и их скриншоты остаются на доске.
begin;
drop policy dev_board_own_files_select on storage.objects;
drop policy dev_board_own_files_insert on storage.objects;
drop policy dev_board_own_files_delete on storage.objects;
drop function public.dev_board_my_reports();
drop function public.dev_board_report(text, text, text, text, text, text[]);
drop function public.dev_board_loose_files();
drop function public.dev_board_file_attached(text);
drop function public.dev_board_can_report();

notify pgrst, 'reload schema';
commit;
