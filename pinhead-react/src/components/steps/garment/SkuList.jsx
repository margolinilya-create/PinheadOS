import { useEffect, useRef, useState, useDeferredValue } from 'react';
import { skuDescription } from '../../../utils/skuDescription';
import { typograph } from '../../../utils/typograph';
import { useStore } from '../../../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { SKU_CATEGORIES } from '../../../data';
import { GARMENT_LAYERS, SHELF_NAMES, shelfOf } from '../../../utils/garmentLayers';
import { ZONE_LABELS } from '../../../data/constants';
import { useFocusTrap } from '../../../hooks/useFocusTrap';
import { overlayClick } from '../../../utils/overlayClick';
import { Icon } from '../../../ui/Icon';
import { Drawer } from '../../../ui/Drawer';
import { Seg } from '../../../ui/kit';
import kit from '../../../ui/kit.module.css';
import ui from '../../../ui/theme.module.css';
import { mockupSrc } from './garmentMockup';
import panel from './panel.module.css';
import styles from './SkuList.module.css';

const FIT_OPTIONS = [
  { key: 'all', label: 'Все фиты' },
  { key: 'classic', label: 'Classic' },
  { key: 'regular', label: 'Regular' },
  { key: 'free', label: 'Free' },
  { key: 'oversize', label: 'Oversize' },
];

/** Фото модели, иначе силуэт картинкой, иначе значок «нет фото» */
function SkuPhoto({ s }) {
  const photo = s.photos?.[0];
  if (photo) return <img src={photo} alt={s.name} className={styles.cover} />;
  const src = mockupSrc(s.mockupType, '#d9d9d9');
  if (src) return <img src={src} alt="" className={styles.mockup} />;
  return <span className={styles.placeholder}><Icon name="image" /></span>;
}

function PhotoLightbox({ photos, startIdx, onClose }) {
  const [idx, setIdx] = useState(startIdx);
  const next = () => setIdx(i => (i + 1) % photos.length);
  const prev = () => setIdx(i => (i - 1 + photos.length) % photos.length);
  const box = useFocusTrap(true, onClose);
  // Просмотр стоит внутри панели, а она слушает клавиши напрямую: без этого Escape закрыл бы и её
  useEffect(() => {
    const node = box.current;
    const stop = (e) => { if (e.key === 'Escape' || e.key === 'Tab') e.stopPropagation(); };
    node.addEventListener('keydown', stop);
    return () => node.removeEventListener('keydown', stop);
  }, [box]);
  const handleKey = (e) => {
    if (e.key === 'ArrowRight') next();
    if (e.key === 'ArrowLeft') prev();
  };
  return (
    <div className={styles.lightbox} role="dialog" aria-modal="true" aria-label="Фото изделия" onClick={overlayClick(onClose)} onKeyDown={handleKey} ref={box}>
      <div className={styles.lightboxContent}>
        <img src={photos[idx]} alt={`Фото ${idx + 1}`} />
        {photos.length > 1 && (
          <>
            <button type="button" className={`${kit.iconBtn} ${styles.lbBtn} ${styles.lbPrev}`} onClick={prev} aria-label="Предыдущее фото"><Icon name="chevronRight" /></button>
            <button type="button" className={`${kit.iconBtn} ${styles.lbBtn} ${styles.lbNext}`} onClick={next} aria-label="Следующее фото"><Icon name="chevronRight" /></button>
            <span className={styles.lbCounter}>{idx + 1} / {photos.length}</span>
          </>
        )}
        <button type="button" className={`${kit.iconBtn} ${styles.lbBtn} ${styles.lbClose}`} onClick={onClose} aria-label="Закрыть фото"><Icon name="x" /></button>
      </div>
    </div>
  );
}

/** Галерея раскрытой карточки: фото кнопками (открывают просмотр), иначе силуэт */
function ExpandPhotos({ s, photos, onOpen }) {
  if (photos.length === 0) {
    const src = mockupSrc(s.mockupType, '#d9d9d9');
    return (
      <div className={styles.photos}>
        <div className={`${styles.photoBtn} ${styles.photoMain}`}>
          {src ? <img src={src} alt="" className={styles.mockup} /> : <span className={styles.placeholder}><Icon name="image" /></span>}
        </div>
      </div>
    );
  }
  return (
    <div className={styles.photos}>
      {photos.map((url, i) => (
        <button
          key={url}
          type="button"
          className={`${styles.photoBtn}${i === 0 ? ` ${styles.photoMain}` : ''}`}
          onClick={() => onOpen(i)}
          aria-label={`Открыть фото ${i + 1}`}
        >
          <img src={url} alt="" className={styles.cover} />
        </button>
      ))}
    </div>
  );
}

function ExpandPanel({ s, fabricsCatalog, onSelect, fabricCode, readOnly }) {
  // Состав, плотность и поставщик — из ткани, а не зашитым текстом (правка 13.10)
  const desc = skuDescription(s, fabricCode, fabricsCatalog);
  const photos = s.photos || [];
  const [lightbox, setLightbox] = useState(null);

  return (
    <div className={styles.expand}>
      <ExpandPhotos s={s} photos={photos} onOpen={setLightbox} />
      <p className={kit.muted}>{[s.code, s.fit && `${s.fit} fit`].filter(Boolean).join(', ')}</p>
      {desc && <p className={styles.desc}>{desc}</p>}
      {s.sizeChart && (
        <div className={kit.tableScroll}>
          <p className={kit.label}>Табель мер (см)</p>
          <table className={kit.table}>
            <thead>
              <tr>{s.sizeChart.headers.map((h, i) => <th key={i}>{h}</th>)}</tr>
            </thead>
            <tbody>
              {s.sizeChart.rows.map((row, ri) => (
                <tr key={ri}>{row.map((cell, ci) => <td key={ci}>{cell}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {s.zones?.length > 0 && (
        <>
          <p className={kit.label}>Зоны нанесения</p>
          <div className={styles.zones}>
            {s.zones.map(z => <span key={z} className={kit.chip}>{ZONE_LABELS[z] || z}</span>)}
          </div>
        </>
      )}
      {!readOnly && (
        <button type="button" className={`${ui.btn} ${ui.primary}`} onClick={() => onSelect(s)}>
          Выбрать модель
        </button>
      )}
      {lightbox !== null && photos.length > 0 && (
        <PhotoLightbox photos={photos} startIdx={lightbox} onClose={() => setLightbox(null)} />
      )}
    </div>
  );
}

/** Плитка модели: клик выбирает, «глаз» открывает подробности */
function SkuTile({ s, isSelected, readOnly, onSelect, onInfo }) {
  return (
    <div className={styles.tileWrap}>
      <button
        type="button"
        className={`${kit.tile} ${styles.tile}`}
        aria-pressed={isSelected}
        aria-disabled={readOnly || undefined}
        onClick={() => onSelect(s)}
      >
        <span className={`${kit.pic} ${styles.tilePhoto}`}>
          <SkuPhoto s={s} />
          {isSelected && <span className={kit.picked} aria-hidden="true"><Icon name="check" /></span>}
        </span>
        <b>{s.name}</b>
        <small>{s.fit || '—'}, {s.code}</small>
      </button>
      <button type="button" className={`${kit.iconBtn} ${styles.tileInfo}`} onClick={() => onInfo(s)} aria-label={`Подробнее: ${s.name}`}>
        <Icon name="eye" />
      </button>
    </div>
  );
}

/** Поиск и фит */
function Filters({ fitFilter, setFitFilter, skuSearch, setSkuSearch }) {
  return (
    <div className={styles.filters}>
      <Seg label="Фит" value={fitFilter} options={FIT_OPTIONS.map((f) => ({ value: f.key, label: f.label }))} onChange={setFitFilter} />
      <div className={panel.search}>
        <Icon name="search" />
        <input
          type="text"
          className={kit.input}
          placeholder="Поиск: футболка, худи, артикул..."
          aria-label="Поиск модели"
          value={skuSearch}
          onChange={e => setSkuSearch(e.target.value)}
        />
        {skuSearch && (
          <button type="button" className={kit.iconBtn} onClick={() => setSkuSearch('')} aria-label="Очистить поиск">
            <Icon name="x" />
          </button>
        )}
      </div>
    </div>
  );
}

const categoryName = (id) => SHELF_NAMES[id] || SKU_CATEGORIES.find((c) => c.id === id)?.name || id;
const SHELVES = GARMENT_LAYERS.flatMap((l) => l.categories);
/** Незнакомая категория — после известных */
const shelfOrder = (id) => (SHELVES.includes(id) ? SHELVES.indexOf(id) : SHELVES.length);

/**
 * Выбранная модель одной строкой (08.12): после выбора каталог сворачивается,
 * чтобы ткань и цвет были сразу под моделью; «Сменить модель» открывает его снова.
 */
function ChosenSku({ s, desc, readOnly, onChange }) {
  return (
    <div className={styles.chosen} data-testid="sku-chosen">
      <div className={styles.photo}><SkuPhoto s={s} /></div>
      <div className={styles.info}>
        <span className={styles.name}>{s.name}</span>
        <span className={styles.meta}>{s.code}, {categoryName(shelfOf(s))}</span>
        {desc && <span className={styles.meta}>{typograph(desc)}</span>}
      </div>
      {!readOnly && (
        <button type="button" className={`${ui.btn} ${ui.sm} ${styles.change}`} onClick={onChange}>Сменить модель</button>
      )}
    </div>
  );
}

/**
 * Список моделей. `readOnly` — выбор закрыт (заказ не черновик): строки
 * раскрываются для просмотра, но модель не меняется. Порядок каталога
 * правит админка, а не менеджер: перетаскивание строк с записью каталога
 * в `app_config` целиком (мимо `catalog_put`, без сверки с базой) убрано
 * в вехе 4 — оно было выключено в единственном месте использования.
 */
export default function SkuList({ readOnly = false }) {
  const { skuCatalog, selectSku, sku, fabric, fabricsCatalog } = useStore(
    useShallow(s => ({ skuCatalog: s.skuCatalog, selectSku: s.selectSku, sku: s.sku, fabric: s.fabric,
      fabricsCatalog: s.fabricsCatalog }))
  );
  const [fitFilter, setFitFilter] = useState('all');
  const [skuSearch, setSkuSearch] = useState('');
  const [detailsCode, setDetailsCode] = useState(null);
  const [pickedCat, setPickedCat] = useState('');
  const [picking, setPicking] = useState(false);
  // После выбора каталог сворачивается, и прокрутка осталась бы внизу длинного списка —
  // экран возвращается к выбранной модели, под ней ткань
  const scrollToChosen = useRef(false);
  const chosenRef = useRef(null);
  useEffect(() => {
    if (!scrollToChosen.current || !chosenRef.current) return;
    scrollToChosen.current = false;
    chosenRef.current.scrollIntoView({ block: 'start' });
  });
  const deferredSearch = useDeferredValue(skuSearch);

  let filtered = skuCatalog;
  if (fitFilter !== 'all') {
    filtered = filtered.filter(s => s.fit === fitFilter);
  }
  const totalBeforeSearch = filtered.length;
  if (deferredSearch.trim()) {
    const q = deferredSearch.toLowerCase();
    filtered = filtered.filter(s =>
      s.name?.toLowerCase().includes(q) ||
      s.code?.toLowerCase().includes(q) ||
      s.category?.toLowerCase().includes(q)
    );
  }

  const groups = {};
  filtered.forEach(s => { (groups[shelfOf(s)] ||= []).push(s); });
  const orderedCats = Object.keys(groups).sort((a, b) => shelfOrder(a) - shelfOrder(b));
  const cat = groups[pickedCat] ? pickedCat : '';
  const known = GARMENT_LAYERS.map((l) => ({ ...l, categories: l.categories.filter((id) => groups[id]) }));
  const rest = orderedCats.filter((id) => !SHELVES.includes(id));
  const sections = cat
    ? [{ id: cat, name: categoryName(cat), categories: [cat] }]
    : [...known, { id: 'rest', name: 'Остальное', categories: rest }].filter((l) => l.categories.length > 0);
  const detailsSku = skuCatalog.find(s => s.code === detailsCode);

  const handleSelect = (s) => {
    if (readOnly) return;
    selectSku(s);
    setDetailsCode(null);
    setPicking(false);
    scrollToChosen.current = true;
  };

  if (sku && !picking) {
    return (
      <section ref={chosenRef} className={panel.section} aria-labelledby="garment-sku-title">
        <span className={panel.srOnly} id="garment-sku-title">Изделие</span>
        <ChosenSku s={sku} desc={skuDescription(sku, fabric, fabricsCatalog)} readOnly={readOnly} onChange={() => setPicking(true)} />
      </section>
    );
  }

  return (
    <section className={panel.section} aria-labelledby="garment-sku-title">
      <span className={panel.srOnly} id="garment-sku-title">Изделие</span>
      <Filters fitFilter={fitFilter} setFitFilter={setFitFilter} skuSearch={skuSearch} setSkuSearch={setSkuSearch} />
      {skuSearch.trim() && (
        <p className={kit.muted}>Найдено: {filtered.length} из&nbsp;{totalBeforeSearch}</p>
      )}
      {orderedCats.length === 0 ? (
        <p className={styles.empty}>Моделей не&nbsp;найдено. Измените поиск или&nbsp;фит.</p>
      ) : (
        <>
          <div className={kit.groups} role="group" aria-label="Группы изделий">
            {[['', 'Все', filtered.length], ...orderedCats.map((id) => [id, categoryName(id), groups[id].length])].map(([id, name, n]) => (
              <button key={id || 'all'} type="button" className={kit.group} aria-pressed={cat === id} onClick={() => setPickedCat(id)}>
                {name}
                <small>{n}</small>
              </button>
            ))}
          </div>
          {sections.map(({ id, name, categories }) => (
            <section key={id} className={styles.group} aria-labelledby={`sku-group-${id}`}>
              <h3 id={`sku-group-${id}`} className={styles.groupTitle}>{name}</h3>
              <div className={kit.tiles}>
                {categories.flatMap(catId => groups[catId]).map(s => (
                  <SkuTile key={s.code} s={s} isSelected={sku?.code === s.code} readOnly={readOnly} onSelect={handleSelect} onInfo={x => setDetailsCode(x.code)} />
                ))}
              </div>
            </section>
          ))}
        </>
      )}
      {detailsSku && (
        <Drawer title={`Подробности: ${detailsSku.name}`} onClose={() => setDetailsCode(null)} narrow>
          <ExpandPanel
            s={detailsSku}
            fabricsCatalog={fabricsCatalog}
            fabricCode={sku?.code === detailsSku.code ? fabric : null}
            readOnly={readOnly}
            onSelect={handleSelect}
          />
        </Drawer>
      )}
    </section>
  );
}
