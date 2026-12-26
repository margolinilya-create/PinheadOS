import { useEffect, useId, useRef, useState } from 'react';
import { typograph } from '../../utils/typograph';
import { attachSchemeOptions } from '../catalog/labels';
import { SCHEME_PICTURES } from '../catalog/schemePictures';
import FileDrop from './FileDrop';
import { patchLoadedLabel } from './labelFiles';
import { Icon } from '../../ui/Icon';
import kit from '../../ui/kit.module.css';
import styles from './ItemRows.module.css';

const TEXTS = { lost: 'схема не добавлена', denied: 'Своя схема не сохранена' };

/** Чертёж схемы; у схемы без чертежа — значок бирки */
function Picture({ id }) {
  return SCHEME_PICTURES[id] ? <img src={SCHEME_PICTURES[id]} alt="" /> : <Icon name="tag" />;
}

/** Выбранная схема строкой: чертёж, название, «Сменить» и «Убрать» */
function Chosen({ option, readOnly, onChange, onPick, changeRef }) {
  return (
    <div className={styles.art}>
      <span className={styles.artImg} aria-hidden="true"><Picture id={option.value} /></span>
      <span className={styles.artName} title={option.label}>{option.label}</span>
      {!readOnly && (
        <>
          <button ref={changeRef} type="button" className={kit.iconBtn} aria-label="Сменить схему" title="Сменить схему" onClick={onPick}><Icon name="refresh" /></button>
          <button type="button" className={`${kit.iconBtn} ${kit.danger}`} aria-label="Убрать схему" title="Убрать схему" onClick={() => onChange({ attach_scheme: '' })}><Icon name="trash" /></button>
        </>
      )}
    </div>
  );
}

/**
 * Схема притачивания: плитки с чертежами или свой файл. Одно из двух: загрузили
 * файл — выбранная схема снимается, иначе в ТЗ название спорило бы с картинкой.
 */
export default function SchemePicker({ label, lib, readOnly, onChange }) {
  const titleId = useId();
  const [picking, setPicking] = useState(false);
  const changeRef = useRef(null);
  const justPicked = useRef(false);
  const options = attachSchemeOptions(lib, label.attach_scheme);
  const chosen = options.find((o) => o.value === label.attach_scheme);
  const own = label.attach_image_path;

  // Плитка после выбора исчезает: фокус переходит на «Сменить схему», а не теряется
  useEffect(() => {
    if (!justPicked.current || !changeRef.current) return;
    justPicked.current = false;
    changeRef.current.focus();
  });

  const pick = (id) => {
    justPicked.current = true;
    setPicking(false);
    if (id !== label.attach_scheme) onChange({ attach_scheme: id });
  };
  const storeOwn = (path, orderId) => {
    setPicking(false);
    patchLoadedLabel(orderId, label.key, (l) => ({ ...l, attach_image_path: path, ...(path ? { attach_scheme: '' } : {}) }), TEXTS);
  };
  const ownFile = <FileDrop title="Файл своей схемы" icon="tag" path={own} readOnly={readOnly} onStored={storeOwn} />;

  const body = () => {
    if (own) return ownFile;
    if (chosen && !picking) return <Chosen option={chosen} readOnly={readOnly} onChange={onChange} onPick={() => setPicking(true)} changeRef={changeRef} />;
    if (readOnly) return <p className={kit.muted}>Не&nbsp;выбрана.</p>;
    return (
      <>
        <div className={kit.tiles}>
          {options.map((o) => (
            <button key={o.value} type="button" className={kit.tile} aria-pressed={o.value === label.attach_scheme} onClick={() => pick(o.value)}>
              <span className={kit.pic} aria-hidden="true"><Picture id={o.value} /></span>
              <span>{typograph(o.label)}</span>
            </button>
          ))}
        </div>
        {ownFile}
      </>
    );
  };

  return (
    <div role="group" aria-labelledby={titleId} className={`${styles.scheme} ${kit.wide}`}>
      <p id={titleId} className={styles.schemeTitle}>Схема притачивания</p>
      {body()}
    </div>
  );
}
