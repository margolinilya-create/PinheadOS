import { useEffect, useId, useRef, useState, useDeferredValue } from 'react';
import { skuDescription } from '../../../utils/skuDescription';
import { useStore } from '../../../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { SKU_CATEGORIES } from '../../../data';
import { ZONE_LABELS } from '../../../data/constants';
import { overlayClick } from '../../../utils/overlayClick';
import { useFocusTrap } from '../../../hooks/useFocusTrap';
import { Icon } from '../../../erp/components/Icon';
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
  return <span className={styles.placeholder}><Icon name="image" size={20} /></span>;
}

function PhotoLightbox({ photos, startIdx, onClose }) {
  const [idx, setIdx] = useState(startIdx);
  const next = () => setIdx(i => (i + 1) % photos.length);
  const prev = () => setIdx(i => (i - 1 + photos.length) % photos.length);
  const handleKey = (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); onClose(); }
    if (e.key === 'ArrowRight') next();
    if (e.key === 'ArrowLeft') prev();
  };
  return (
    <div className={styles.lightbox} role="dialog" aria-modal="true" aria-label="Фото изделия" onClick={overlayClick(onClose)} onKeyDown={handleKey} tabIndex={-1} ref={el => el?.focus()}>
      <div className={styles.lightboxContent}>
        <img src={photos[idx]} alt={`Фото ${idx + 1}`} />
        {photos.length > 1 && (
          <>
            <button type="button" className={`${styles.lbBtn} ${styles.lbPrev}`} onClick={prev} aria-label="Предыдущее фото"><Icon name="chevronLeft" /></button>
            <button type="button" className={`${styles.lbBtn} ${styles.lbNext}`} onClick={next} aria-label="Следующее фото"><Icon name="chevronRight" /></button>
            <span className={styles.lbCounter}>{idx + 1} / {photos.length}</span>
          </>
        )}
        <button type="button" className={`${styles.lbBtn} ${styles.lbClose}`} onClick={onClose} aria-label="Закрыть фото"><Icon name="x" /></button>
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
          {src ? <img src={src} alt="" className={styles.mockup} /> : <span className={styles.placeholder}><Icon name="image" size={40} /></span>}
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
    <div className={styles.expandInner}>
      <ExpandPhotos s={s} photos={photos} onOpen={setLightbox} />
      <div>
        <div className={styles.title}>{s.name}</div>
        <div className={styles.subtitle}>{s.code} · {s.fit ? s.fit + ' fit' : ''}</div>
        {desc && <div className={styles.desc}>{desc}</div>}
        {s.sizeChart && (
          <>
            <div className={styles.label}>Табель мер (см)</div>
            <table className={styles.sizeChart}>
              <thead>
                <tr>{s.sizeChart.headers.map((h, i) => <th key={i}>{h}</th>)}</tr>
              </thead>
              <tbody>
                {s.sizeChart.rows.map((row, ri) => (
                  <tr key={ri}>{row.map((cell, ci) => <td key={ci}>{cell}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </>
        )}
        {s.zones?.length > 0 && (
          <>
            <div className={styles.label}>Зоны нанесения</div>
            <div className={styles.zones}>
              {s.zones.map(z => <span key={z} className={styles.zone}>{ZONE_LABELS[z] || z}</span>)}
            </div>
          </>
        )}
        <div className={styles.buy}>
          {!readOnly && (
            <button type="button" className={styles.select} onClick={() => onSelect(s)}>
              Выбрать модель
            </button>
          )}
        </div>
      </div>
      {lightbox !== null && photos.length > 0 && (
        <PhotoLightbox photos={photos} startIdx={lightbox} onClose={() => setLightbox(null)} />
      )}
    </div>
  );
}

/** Плитка модели: клик выбирает, «i» открывает подробности */
function SkuTile({ s, isSelected, readOnly, onSelect, onInfo }) {
  return (
    <div className={styles.tileWrap}>
      <button
        type="button"
        className={styles.tile}
        aria-pressed={isSelected}
        aria-disabled={readOnly || undefined}
        onClick={() => onSelect(s)}
      >
        <span className={styles.tilePhoto}><SkuPhoto s={s} /></span>
        <span className={styles.tileName}>{s.name}</span>
        <span className={styles.tileMeta}>{s.fit || '—'} · {s.code}</span>
      </button>
      <button type="button" className={styles.tileInfo} onClick={() => onInfo(s)} aria-label={`Подробнее: ${s.name}`}>
        <Icon name="eye" size={16} />
      </button>
    </div>
  );
}

/** Подробности модели в диалоге: Escape и крестик закрывают, фокус заперт внутри */
function SkuDetails({ s, fabricsCatalog, fabricCode, readOnly, onSelect, onClose }) {
  const trapRef = useFocusTrap(true, onClose);
  const titleId = useId();
  return (
    <div className={styles.dialogOverlay} role="presentation" onClick={overlayClick(onClose)}>
      <div ref={trapRef} className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <button type="button" className={styles.dialogClose} onClick={onClose} aria-label="Закрыть подробности"><Icon name="x" /></button>
        <span id={titleId} className={styles.srOnly}>Подробности: {s.name}</span>
        <ExpandPanel s={s} fabricsCatalog={fabricsCatalog} fabricCode={fabricCode} readOnly={readOnly} onSelect={onSelect} />
      </div>
    </div>
  );
}

/** Поиск и фит */
function Filters({ fitFilter, setFitFilter, skuSearch, setSkuSearch }) {
  return (
    <>
      <div className={styles.searchWrap}>
        <input
          type="text"
          className={panel.search}
          placeholder="Поиск: футболка, худи, артикул..."
          aria-label="Поиск модели"
          value={skuSearch}
          onChange={e => setSkuSearch(e.target.value)}
        />
        {skuSearch && (
          <button type="button" className={styles.clear} onClick={() => setSkuSearch('')} aria-label="Очистить поиск">
            <Icon name="x" size={16} />
          </button>
        )}
      </div>
      <div className={styles.fits} role="group" aria-label="Фит">
        {FIT_OPTIONS.map(f => (
          <button key={f.key} type="button" className={styles.fit} aria-pressed={fitFilter === f.key} onClick={() => setFitFilter(f.key)}>{f.label}</button>
        ))}
      </div>
    </>
  );
}

/**
 * Выбранная модель одной строкой (08.12): после выбора каталог сворачивается,
 * чтобы ткань и цвет были сразу под моделью; «Сменить модель» открывает его снова.
 */
function ChosenSku({ s, desc, readOnly, onChange }) {
  return (
    <div className={styles.chosen} data-testid="sku-chosen">
      <div className={styles.photo}><SkuPhoto s={s} /></div>
      <div className={styles.info}>
        <div className={styles.name}>{s.name}</div>
        <div className={styles.meta}>{desc}</div>
      </div>
      {!readOnly && (
        <button type="button" className={`btn ${styles.change}`} onClick={onChange}>Сменить модель</button>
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
  const groupRefs = useRef({});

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
  filtered.forEach(s => { if (!groups[s.category]) groups[s.category] = []; groups[s.category].push(s); });
  const catOrder = SKU_CATEGORIES.map(c => c.id);
  const orderedCats = Object.keys(groups).sort((a, b) => catOrder.indexOf(a) - catOrder.indexOf(b));
  const goToGroup = (catId) => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    groupRefs.current[catId]?.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' });
  };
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
        <div className={panel.sectionLabel} id="garment-sku-title">Изделие</div>
        <ChosenSku s={sku} desc={skuDescription(sku, fabric, fabricsCatalog)} readOnly={readOnly} onChange={() => setPicking(true)} />
      </section>
    );
  }

  return (
    <section className={panel.section} aria-labelledby="garment-sku-title">
      <div className={panel.sectionLabel} id="garment-sku-title">Изделие</div>
      <Filters fitFilter={fitFilter} setFitFilter={setFitFilter} skuSearch={skuSearch} setSkuSearch={setSkuSearch} />
      {skuSearch.trim() && (
        <div className={styles.count}>Найдено: {filtered.length} из {totalBeforeSearch}</div>
      )}
      {orderedCats.length === 0 ? (
        <p className={styles.empty}>Моделей не найдено. Измените поиск или&nbsp;фит.</p>
      ) : (
        <div className={styles.pick}>
          <nav className={styles.groups} aria-label="Группы изделий">
            {orderedCats.map(catId => (
              <button key={catId} type="button" onClick={() => goToGroup(catId)}>
                {SKU_CATEGORIES.find(c => c.id === catId)?.name || catId}
                <small>{groups[catId].length}</small>
              </button>
            ))}
          </nav>
          <div className={styles.catalog}>
            {orderedCats.map(catId => (
              <section key={catId} ref={el => { groupRefs.current[catId] = el; }} className={styles.group} aria-labelledby={`sku-group-${catId}`}>
                <h3 id={`sku-group-${catId}`} className={styles.groupTitle}>{SKU_CATEGORIES.find(c => c.id === catId)?.name || catId}</h3>
                <div className={styles.grid}>
                  {groups[catId].map(s => (
                    <SkuTile key={s.code} s={s} isSelected={sku?.code === s.code} readOnly={readOnly} onSelect={handleSelect} onInfo={x => setDetailsCode(x.code)} />
                  ))}
                </div>
              </section>
            ))}
          </div>
        </div>
      )}
      {detailsSku && (
        <SkuDetails
          s={detailsSku}
          fabricsCatalog={fabricsCatalog}
          fabricCode={sku?.code === detailsSku.code ? fabric : null}
          readOnly={readOnly}
          onSelect={handleSelect}
          onClose={() => setDetailsCode(null)}
        />
      )}
    </section>
  );
}
