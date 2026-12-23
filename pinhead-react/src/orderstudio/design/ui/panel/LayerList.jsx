import { useEffect, useRef } from 'react';
import LayerRow from './LayerRow';
import { ACCEPT } from './ArtworkPicker';
import styles from '../DesignTab.module.css';

/**
 * Нанесения вида на холсте — клавиатурная альтернатива холсту (план,
 * «Клавиатура»): выбор, замена файла, порядок, дубль, «Снять с изделия». Сверху — верхний
 * слой (последний в позиции рисуется поверх). `focusKey` — куда перевести
 * фокус после загрузки логотипа или снятия (проверка скиллами).
 */
export default function LayerList({ entries, orderId, colorHex, selectedKey, readOnly, busy, focusKey, onFocused, onSelect, onReplace, onMove, onDuplicate, onUnplace, statusOf }) {
  const refs = useRef(new Map());
  const fileRef = useRef(null);
  const replaced = useRef(null);
  const onFile = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) onReplace(file, replaced.current);
  };
  useEffect(() => {
    if (!focusKey) return;
    const el = refs.current.get(focusKey);
    if (el) {
      el.focus();
      onFocused?.();
    }
  }, [focusKey, entries, onFocused]);

  if (entries.length === 0) return <p className={styles.muted}>На&nbsp;этом виде нанесений нет.</p>;
  const top = [...entries].reverse();
  return (
    <>
    <input ref={fileRef} type="file" accept={ACCEPT} className={styles.fileInput} tabIndex={-1} aria-hidden="true" data-testid="replace-file" onChange={onFile} />
    <ul className={styles.layers} aria-label="Нанесения на виде">
      {top.map((e, i) => (
        <LayerRow
          key={e.print.key}
          entry={e}
          orderId={orderId}
          colorHex={colorHex}
          busy={busy}
          onReplace={() => { replaced.current = e.print.key; fileRef.current?.click(); }}
          selected={e.print.key === selectedKey}
          readOnly={readOnly}
          last={i === 0}
          first={i === top.length - 1}
          mainRef={(el) => { if (el) refs.current.set(e.print.key, el); else refs.current.delete(e.print.key); }}
          onSelect={onSelect}
          onUp={() => onMove(e.print.key, 1)}
          onDown={() => onMove(e.print.key, -1)}
          onDuplicate={() => onDuplicate(e.print.key)}
          onUnplace={() => onUnplace(e.print.key)}
          status={statusOf ? statusOf(e.print.key) : null}
        />
      ))}
    </ul>
    </>
  );
}
