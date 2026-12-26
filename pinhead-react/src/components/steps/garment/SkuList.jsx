import { useEffect, useMemo, useRef, useState } from 'react';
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
import kit from '../../../ui/kit.module.css';
import ui from '../../../ui/theme.module.css';
import { getSkuFromPrice } from '../../../utils/pricing';
import { rub } from '../../../orderstudio/screens/labels';
import GarmentPic from '../../../orderstudio/screens/orders/GarmentPic';
import panel from './panel.module.css';
import styles from './SkuList.module.css';

const NO_FLAT = <span className={styles.noFlat}>Нет силуэта</span>;

/** Картинку берём, когда плитка подошла к экрану: в каталоге десятки чертежей */
function useNearScreen() {
  const ref = useRef(null);
  const [near, setNear] = useState(() => typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    if (near) return undefined;
    const watch = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) setNear(true);
    }, { rootMargin: '200px' });
    watch.observe(ref.current);
    return () => watch.disconnect();
  }, [near]);
  return [ref, near];
}

/** Чертёж модели; чертежа нет — так и написано */
function SkuDrawing({ s, catalogs }) {
  const [ref, near] = useNearScreen();
  return (
    <span ref={ref} className={styles.drawing}>
      {near && <GarmentPic item={{ sku_code: s.code, fit: s.fit, size_grid: { sizes: [], rows: [] } }} catalogs={catalogs} own fallback={NO_FLAT} />}
    </span>
  );
}

/** Фото модели из каталога, иначе чертёж. Наблюдатель — только у чертежа: у фото следить не за чем */
function SkuPhoto({ s, catalogs }) {
  const photo = s.photos?.[0];
  if (photo) return <img src={photo} alt="" className={styles.cover} loading="lazy" />;
  return <SkuDrawing s={s} catalogs={catalogs} />;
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

/** Галерея подробностей: фото кнопками (открывают просмотр), иначе чертёж */
function ExpandPhotos({ s, photos, catalogs, onOpen }) {
  if (photos.length === 0) {
    return (
      <div className={styles.photos}>
        <div className={`${styles.photoBtn} ${styles.photoMain}`}><SkuPhoto s={s} catalogs={catalogs} /></div>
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

function ExpandPanel({ s, catalogs, fabricCode }) {
  // Состав, плотность и поставщик — из ткани, а не зашитым текстом (правка 13.10)
  const desc = skuDescription(s, fabricCode, catalogs.fabricsCatalog);
  const photos = s.photos || [];
  const [lightbox, setLightbox] = useState(null);

  return (
    <div className={styles.expand}>
      <ExpandPhotos s={s} photos={photos} catalogs={catalogs} onOpen={setLightbox} />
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
      {lightbox !== null && photos.length > 0 && (
        <PhotoLightbox photos={photos} startIdx={lightbox} onClose={() => setLightbox(null)} />
      )}
    </div>
  );
}

/** Плитка модели: вся целиком — кнопка выбора */
function SkuTile({ s, isSelected, price, catalogs, onSelect }) {
  return (
    <button type="button" className={`${kit.tile} ${styles.tile}`} aria-pressed={isSelected} onClick={() => onSelect(s)}>
      <span className={`${kit.pic} ${styles.tilePhoto}`}>
        <SkuPhoto s={s} catalogs={catalogs} />
        {isSelected && <span className={kit.picked} aria-hidden="true"><Icon name="check" /></span>}
      </span>
      <b>{typograph(s.name)}</b>
      <small>{s.code}{price > 0 && <>, от&nbsp;{rub(price)}</>}</small>
    </button>
  );
}

const categoryName = (id) => SHELF_NAMES[id] || SKU_CATEGORIES.find((c) => c.id === id)?.name || id;
const SHELVES = GARMENT_LAYERS.flatMap((l) => l.categories);
/** Незнакомая категория — после известных */
const shelfOrder = (id) => (SHELVES.includes(id) ? SHELVES.indexOf(id) : SHELVES.length);

/**
 * Модель изделия, как в прототипе: сразу каталог с отметкой на выбранной, замена — в один клик.
 * Группа открыта та, где лежит выбранная модель. `readOnly` (заказ не черновик) — модель строкой.
 *
 * «от N ₽» — нижняя цена продажи (`getSkuFromPrice`) по рабочему прайсу. Порядок каталога
 * правит админка, а не менеджер.
 */
export default function SkuList({ readOnly = false }) {
  const { skuCatalog, selectSku, sku, fabric, fabricsCatalog, trimCatalog, suppliers, usdRate, prices } = useStore(
    useShallow(s => ({ skuCatalog: s.skuCatalog, selectSku: s.selectSku, sku: s.sku, fabric: s.fabric,
      fabricsCatalog: s.fabricsCatalog, trimCatalog: s.trimCatalog, suppliers: s.suppliers, usdRate: s.usdRate, prices: s.prices }))
  );
  const catalogs = useMemo(() => ({ skuCatalog, suppliers, fabricsCatalog }), [skuCatalog, suppliers, fabricsCatalog]);
  // `prices` — в зависимостях: `getSkuFromPrice` читает прайс из стора сам
  const fromPrices = useMemo(
    () => new Map(skuCatalog.map((s) => [s.code, getSkuFromPrice(s, null, fabricsCatalog, trimCatalog, usdRate)])),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [skuCatalog, fabricsCatalog, trimCatalog, usdRate, prices],
  );
  const [details, setDetails] = useState(false);
  // `null` — группу ещё не трогали: открыта группа выбранной модели
  const [pickedCat, setPickedCat] = useState(null);

  const more = sku && (
    <button type="button" className={`${ui.btn} ${ui.sm} ${styles.more}`} onClick={() => setDetails(true)}>
      Табель мер и&nbsp;зоны
    </button>
  );
  const drawer = sku && details && (
    <Drawer title={`Подробности: ${sku.name}`} onClose={() => setDetails(false)} narrow>
      <ExpandPanel s={sku} catalogs={catalogs} fabricCode={fabric} />
    </Drawer>
  );

  if (readOnly) {
    return (
      <section className={panel.section} aria-label="Изделие">
        {sku ? (
          <div className={styles.chosen} data-testid="sku-chosen">
            <div className={styles.photo}><SkuPhoto s={sku} catalogs={catalogs} /></div>
            <div className={styles.info}>
              <span className={styles.name}>{typograph(sku.name)}</span>
              <span className={styles.meta}>{sku.code}, {categoryName(shelfOf(sku))}</span>
            </div>
          </div>
        ) : <p className={styles.empty}>Модель не&nbsp;выбрана.</p>}
        {more}
        {drawer}
      </section>
    );
  }

  const groups = {};
  skuCatalog.forEach(s => { (groups[shelfOf(s)] ||= []).push(s); });
  const orderedCats = Object.keys(groups).sort((a, b) => shelfOrder(a) - shelfOrder(b));
  const wanted = pickedCat ?? (sku ? shelfOf(sku) : '');
  const cat = groups[wanted] ? wanted : '';
  const known = GARMENT_LAYERS.map((l) => ({ ...l, categories: l.categories.filter((id) => groups[id]) }));
  const rest = orderedCats.filter((id) => !SHELVES.includes(id));
  const sections = cat
    ? [{ id: cat, name: '', categories: [cat] }]
    : [...known, { id: 'rest', name: 'Остальное', categories: rest }].filter((l) => l.categories.length > 0);
  // Замена в один клик не должна терять ткань и обработки, если они подходят и новой модели
  const pick = (s) => { if (s.code !== sku?.code) selectSku(s, { sameShelf: !!sku && shelfOf(sku) === shelfOf(s) }); };

  return (
    <section className={panel.section} aria-label="Изделие">
      <div className={kit.groups} role="group" aria-label="Группы изделий">
        {[['', 'Все', skuCatalog.length], ...orderedCats.map((id) => [id, categoryName(id), groups[id].length])].map(([id, name, n]) => (
          <button key={id || 'all'} type="button" className={kit.group} aria-pressed={cat === id} onClick={() => setPickedCat(id)}>
            {name}
            <small>{n}</small>
          </button>
        ))}
      </div>
      {sections.map(({ id, name, categories }) => (
        <div key={id} className={styles.group}>
          {name && <h3 className={styles.groupTitle}>{name}</h3>}
          <div className={kit.tiles}>
            {categories.flatMap(catId => groups[catId]).map(s => (
              <SkuTile key={s.code} s={s} isSelected={sku?.code === s.code} price={fromPrices.get(s.code)} catalogs={catalogs} onSelect={pick} />
            ))}
          </div>
        </div>
      ))}
      {more}
      {drawer}
    </section>
  );
}
