import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from '../store/useToastStore';
import { fetchBoard, moveTaskOnServer } from './boardApi';
import { moveTask } from './boardModel';

/**
 * Данные доски. Живых обновлений нет: доска перечитывается после каждого
 * действия и при возврате на вкладку.
 */
export function useBoard() {
  const [board, setBoard] = useState(null);
  const [failed, setFailed] = useState(false);
  // Ответ, запрошенный до перестановки, вернул бы карточку на старое место
  const pendingMoves = useRef(0);
  const lastRequest = useRef(0);

  const load = useCallback(async () => {
    const request = (lastRequest.current += 1);
    try {
      const fresh = await fetchBoard();
      if (request !== lastRequest.current || pendingMoves.current > 0) return;
      setBoard(fresh);
      setFailed(false);
    } catch {
      if (request === lastRequest.current) setFailed(true);
    }
  }, []);

  useEffect(() => {
    void load();
    const onVisible = () => { if (document.visibilityState === 'visible') void load(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [load]);

  const move = async (id, status, beforeId) => {
    let moved = true;
    pendingMoves.current += 1;
    lastRequest.current += 1;
    setBoard((prev) => ({ ...prev, tasks: moveTask(prev.tasks, id, status, beforeId) }));
    try {
      await moveTaskOnServer(id, status, beforeId);
    } catch {
      moved = false;
      toast.error('Не\u00A0удалось переместить задачу. Доска обновлена, попробуйте ещё раз.');
    } finally {
      pendingMoves.current -= 1;
    }
    await load();
    return moved;
  };

  return { board, failed, load, move };
}
