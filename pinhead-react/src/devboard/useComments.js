import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchComments } from './boardApi';

/** Комментарии задачи: перечитываются при возврате на вкладку */
export function useComments(taskId) {
  const [list, setList] = useState(null);
  const [failed, setFailed] = useState(false);
  // Ответ, запрошенный до отправки или удаления, вернул бы список без них
  const lastRequest = useRef(0);

  const load = useCallback(() => {
    const request = (lastRequest.current += 1);
    return fetchComments(taskId).then((fresh) => {
      if (request !== lastRequest.current) return;
      setList(fresh);
      setFailed(false);
    }, () => { if (request === lastRequest.current) setFailed(true); });
  }, [taskId]);

  useEffect(() => {
    void load();
    const onVisible = () => { if (document.visibilityState === 'visible') void load(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [load]);

  const add = (sent) => {
    if (!list) { void load(); return; }
    lastRequest.current += 1;
    setList((prev) => [...prev, sent]);
  };
  const remove = (id) => {
    lastRequest.current += 1;
    setList((prev) => prev.filter((c) => c.id !== id));
  };
  return { list, failed, load, add, remove };
}
