import { useEffect, useMemo, useRef } from 'react';
import { VIEW_LABELS } from '../../catalog/flatLabels';
import { placementOf } from '../../model/layout';
import { MSG_ADD_BLOCKED_MISMATCH } from '../useArtworkActions';
import { copyPrint, copyTargets } from './copyOps';

/** Пункты «Копия на другое место» у макета: другие виды изделия и «Рядом» */
export default function CopyMenu({ d, prints, printKey, close }) {
  const first = useRef(null);
  const targets = useMemo(() => {
    const print = prints.find((p) => p.key === printKey);
    const pl = print ? placementOf(print, d.ctx.flat) : null;
    return pl ? copyTargets(pl, d.ctx) : [];
  }, [prints, printKey, d.ctx]);
  useEffect(() => first.current?.focus(), []);

  if (d.addBlocked) return <p ref={first} tabIndex={-1}>{MSG_ADD_BLOCKED_MISMATCH}</p>;
  const pick = (run) => () => { close(); run(); };
  return (
    <>
      {targets.map((view, i) => (
        <button key={view} ref={i === 0 ? first : undefined} type="button" role="menuitem" onClick={pick(() => copyPrint(d, printKey, view))}>
          {VIEW_LABELS[view]}
        </button>
      ))}
      <button ref={targets.length ? undefined : first} type="button" role="menuitem" onClick={pick(() => d.layerOp('duplicate', printKey))}>
        Рядом
      </button>
    </>
  );
}
