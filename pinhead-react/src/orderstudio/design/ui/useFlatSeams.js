import { useEffect, useReducer } from 'react';

const load = () => import('../geometry/measureSeams');

/** Измерить швы флэта до записи отступов; не вышло — отступы останутся прежними */
export async function measureFlat(flat) {
  try {
    const m = await load();
    return await m.ensureSeams(flat);
  } catch (e) {
    console.error('measureFlat', e);
    return false;
  }
}

/**
 * Швы флэта позиции — в кэш `geometry/seams`: его читают холст, инспектор и
 * запись размещения. Измерено новое — перерисовка; возвращает номер измерения,
 * чтобы пересчитать то, что мемоизировано (проверка макета). Заказ при этом не меняется.
 */
export function useFlatSeams(flat) {
  const [rev, refresh] = useReducer((n) => n + 1, 0);
  useEffect(() => {
    if (!flat) return undefined;
    let active = true;
    measureFlat(flat).then((fresh) => { if (active && fresh) refresh(); });
    return () => { active = false; };
  }, [flat]);
  return rev;
}
