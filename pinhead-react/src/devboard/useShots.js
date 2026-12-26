import { useEffect, useRef, useState } from 'react';
import { removeShots, uploadShot } from './boardApi';
import { MAX_SHOTS, shotProblem, shotType } from './boardModel';

/**
 * Скриншоты формы: файл уходит в хранилище сразу при выборе, вставке или
 * перетаскивании. Файл убранного скриншота удаляется сразу; форма, которая
 * даёт его вернуть, забирает ключ через `discard`. `frozen` — форма уходит
 * на сервер: набор файлов в ней уже не меняется. `closing` — ref закрытия окна.
 */
export function useShots(images, setImages, { closing, discard, frozen = false, max = MAX_SHOTS }) {
  const [uploading, setUploading] = useState(false);
  // Ещё не в хранилище: показываем прямо с устройства
  const [pending, setPending] = useState([]);
  const [error, setError] = useState('');
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const add = async (files) => {
    if (files.length === 0) return;
    if (uploading || frozen) {
      setError('Дождитесь окончания загрузки и\u00A0добавьте скриншот ещё раз.');
      return;
    }
    setUploading(true);
    const room = max - images.length;
    const checked = await Promise.all(files.map(async (file) => {
      const type = await shotType(file).catch(() => '');
      return { file, type, problem: shotProblem(file, type) };
    }));
    const problem = checked.map((item) => item.problem).find(Boolean)
      || (files.length > room ? `К\u00A0одной записи — не\u00A0больше ${max}\u00A0скриншотов.` : '');
    setError(problem);
    const accepted = checked.filter((item) => !item.problem).slice(0, room);
    setPending(accepted.map(({ file }) => file));
    for (const { file, type } of accepted) {
      try {
        const path = await uploadShot(file, type);
        // Окно закрыли или закрывают, пока файл грузился: прикладывать его некуда
        if (mounted.current && !closing.current) setImages((prev) => [...prev, path]);
        else void removeShots([path]);
      } catch {
        setError('Не\u00A0удалось загрузить скриншот. Попробуйте ещё раз.');
      }
      setPending((prev) => prev.filter((other) => other !== file));
    }
    setUploading(false);
  };

  const remove = (path) => {
    setImages((prev) => prev.filter((p) => p !== path));
    if (discard) discard(path);
    else void removeShots([path]);
  };

  return { images, pending, uploading, frozen, error, add, remove };
}
