import styles from '../stage/stage.module.css';

/** Силуэт 32 × 32: перед и спина различаются вырезом горловины */
const tee = (neck) => `M11 5 6 7 2 12l3.5 3L8 13v15h16V13l2.5 2 3.5-3-4-5-5-2c-1 ${neck}-9 ${neck}-10 0Z`;
const PANTS = 'M9 4h14l2 24h-7l-2-16-2 16H7Z';
const BAG = 'M6 12h20v16H6Z M11 12V8a5 5 0 0 1 10 0v4';
const DETAIL = 'M6 6h20v20H6Z';

/** Место макета на силуэте: рамка и ось для «Центра зоны» */
const MARKS = {
  'chest-standard': { rect: [11, 11, 10, 6] },
  'left-chest': { rect: [18.5, 10, 4, 3.5] },
  'back-standard': { rect: [10, 10, 12, 9] },
  'center-zone': { rect: [13, 14, 6, 5], axis: true },
};
/** Рукав владельца: левый на рисунке переда — справа */
const SLEEVES = {
  sleeve_left: { rect: [24.6, 8.6, 3.2, 3], turn: 'rotate(38 26.2 10.1)' },
  sleeve_right: { rect: [4.2, 8.6, 3.2, 3], turn: 'rotate(-38 5.8 10.1)' },
};

function outlineOf(garment, view) {
  if (view === 'hood' || view === 'pocket') return DETAIL;
  if (garment === 'pants') return PANTS;
  if (garment === 'shopper') return BAG;
  return tee(view === 'back' ? 1.2 : 3.4);
}

/** Картинка плитки расположения: где на изделии встанет макет */
export default function PresetPic({ preset, view, garment }) {
  const { rect: [x, y, width, height], axis, turn } = SLEEVES[view] ?? MARKS[preset] ?? MARKS['center-zone'];
  return (
    <svg className={styles.tplPic} viewBox="0 0 32 32" aria-hidden="true">
      <path className={styles.tplOutline} d={outlineOf(garment, view)} />
      {axis && !SLEEVES[view] && <path className={styles.tplAxis} d="M16 8v19" />}
      <rect className={styles.tplMark} x={x} y={y} width={width} height={height} rx={0.8} transform={turn} />
    </svg>
  );
}
