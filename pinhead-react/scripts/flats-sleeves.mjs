#!/usr/bin/env node
/**
 * Чертежи рукавов для сида флэтов: строятся из рукава, который уже нарисован на виде «перед».
 * Только для моделей из `BUILT_SLEEVES`: у остальных рукава взяты из фирменных визуалок.
 *
 *   node scripts/flats-sleeves.mjs
 *
 * На переде рукав лежит под углом и виден наполовину: линия плеча — это его край. Здесь он
 * повернут так, чтобы низ стоял горизонтально, и развернут к зрителю: линия плеча — ось вида,
 * ширина на каждой высоте та же, что у сложенного рукава на переде. Макет «по центру рукава»
 * поэтому лежит на линии плеча, а не на передней половине. Левый и правый рукав одинаковы.
 *
 * Пишет в `src/orderstudio/design/seed/`:
 *   · `flats/<id>-sleeve_left.svg`, `flats/<id>-sleeve_right.svg`;
 *   · виды `sleeve_left` и `sleeve_right` в `garmentFlats.seed.json` (прежние виды рукавов заменяются).
 *   · `../catalog/sleeveSpots.json` — где рукав лежит на переде (от оси изделия): по нему холст ставит «+» на рукав.
 * Низ рукава (`sleeve_bottom_y`) — край подгибки, у рукава с манжетой — шов манжеты.
 * Результат сторожит `src/orderstudio/design/seed/garmentFlatsSeed.test.ts`.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { ZONES_CATALOG_DEFAULT } from '../src/data/constants.js';

const SEED_DIR = join(resolve(dirname(fileURLToPath(import.meta.url)), '..'), 'src/orderstudio/design/seed');
const NO_SLEEVES = new Set(['pants', 'shopper']);
/** Рукавов нет в фирменных визуалках — строим здесь. У остальных чертеж и зона готовые, отсюда — только место на переде */
const BUILT_SLEEVES = new Set(['hoodie-reglan', 'zip-hoodie-regular', 'zip-hoodie-freefit', 'zip-hoodie-oversize', 'bomber-basic']);

/** Поле вокруг рисунка, чтобы линия контура не обрезалась */
const PAD = 2;
const STEP = 1;
/** Зона печати: до боковых краев, до шва манжеты и до строчки подгибки */
const SIDE_GAP = 8;
const CUFF_GAP = 10;
const STITCH_GAP = 5;
const SAFE_INSET = 5;
const RIB_STEP = 5.5;
/** Рукав короче — короткий */
const SHORT_MM = 350;
/**
 * Худи Oversize: на переде сида нет левого края рисунка, поэтому ось изделия неверна.
 * В рабочем справочнике чертеж исправлен (26.12.2026) — расстояние снято с него
 */
const SPOT_DX = { 'hoodie-oversize': 745.9 };
/** Сторона контура смотрит на манжету: косинус угла с осью рукава */
const FACING = 0.85;

const round = (v) => Math.round(v * 10) / 10;

/** Контур пути ломаной (первый подпуть; команды сида — абсолютные M L H V C Z) */
export function flatten(d) {
  const tokens = d.match(/[MLHVCZ]|-?\d*\.?\d+(?:e-?\d+)?/g) ?? [];
  const pts = [];
  let i = 0;
  let cmd = '';
  let cur = [0, 0];
  const num = () => Number(tokens[i++]);
  while (i < tokens.length) {
    if (/[A-Z]/.test(tokens[i])) cmd = tokens[i++];
    if (cmd === 'Z' || (cmd === 'M' && pts.length)) break;
    if (cmd === 'C') {
      const p = [cur, [num(), num()], [num(), num()], [num(), num()]];
      for (let k = 1; k <= 16; k++) {
        const t = k / 16;
        const b = [(1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3];
        pts.push([0, 1].map((a) => b.reduce((s, w, j) => s + w * p[j][a], 0)));
      }
      cur = p[3];
      continue;
    }
    if (cmd === 'H') cur = [num(), cur[1]];
    else if (cmd === 'V') cur = [cur[0], num()];
    else cur = [num(), num()];
    pts.push(cur);
    if (cmd === 'M') cmd = 'L';
  }
  return pts;
}

const boxOf = (pts) => {
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
};

const rotate = (pts, a) => pts.map(([x, y]) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]);

/** Концы горизонтального сечения контура на высоте `y` */
function spanAt(pts, y) {
  const xs = [];
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length];
    if ((p[1] <= y) !== (q[1] <= y)) xs.push(p[0] + ((y - p[1]) / (q[1] - p[1])) * (q[0] - p[0]));
  });
  return xs.length > 1 ? Math.max(...xs) - Math.min(...xs) : 0;
}

/** Выпуклая оболочка: край низа рукава — ее сторона */
function hull(pts) {
  const s = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list) => {
    const out = [];
    for (const p of list) {
      while (out.length > 1 && cross(out.at(-2), out.at(-1), p) <= 0) out.pop();
      out.push(p);
    }
    return out.slice(0, -1);
  };
  return [...half(s), ...half(s.reverse())];
}

/** Детали правого на рисунке рукава: контур, манжета, строчки подгибки */
function sleeveParts(svg, id) {
  const [, , W, H] = svg.match(/viewBox="([^"]+)"/)[1].split(/\s+/).map(Number);
  const shapes = [...svg.matchAll(/<path d="([^"]+)"([^>]*)>/g)].map(([, d, rest]) => {
    const pts = flatten(d);
    return { pts, box: boxOf(pts), filled: !/fill="none"/.test(rest), colored: /fill="#/.test(rest), dash: /stroke-dasharray/.test(rest), width: /stroke-width="([\d.]+)"/.exec(rest)?.[1] };
  });
  const outer = shapes.filter(({ box: b }) => b.x > W * 0.52);
  const sleeve = outer.filter(({ box: b, filled }) => filled && b.x + b.w > W * 0.9 && b.h > H * 0.2).sort((a, b) => b.box.w * b.box.h - a.box.w * a.box.h)[0];
  if (!sleeve) throw new Error(`${id}: рукав на переде не найден`);
  const cuff = outer.find(({ box: b, filled, colored }) => filled && !colored && b.x + b.w > sleeve.box.x + sleeve.box.w && b.w > 60 && b.h > 60 && b.w < sleeve.box.w * 0.6) ?? null;
  const stitches = cuff ? [] : outer.filter(({ box: b, dash }) => dash && b.x + b.w > W * 0.95 && b.w > 50);
  if (!cuff && !stitches.length) throw new Error(`${id}: ни манжеты, ни подгибки`);
  return { sleeve: sleeve.pts, cuff: cuff?.pts ?? null, stitches };
}

/** Наклон низа рукава: по строчке подгибки, у манжеты — по стороне оболочки, что смотрит на манжету */
function hemAngle({ sleeve, cuff, stitches }) {
  let [a, b] = stitches.length ? [stitches[0].pts[0], stitches[0].pts.at(-1)] : [null, null];
  if (!a) {
    const mid = (pts) => { const q = boxOf(pts); return [q.x + q.w / 2, q.y + q.h / 2]; };
    const [from, to] = [mid(sleeve), mid(cuff)];
    const axis = [to[0] - from[0], to[1] - from[1]];
    const size = Math.hypot(...axis);
    const ring = hull(sleeve);
    // Низ в файлах — кривая из мелких отрезков: берем все стороны, что смотрят на манжету, и хорду между крайними точками
    const facing = ring.map((p, i) => [p, ring[(i + 1) % ring.length]]).filter(([p, q]) => {
      const v = [q[0] - p[0], q[1] - p[1]];
      return (v[1] * axis[0] - v[0] * axis[1]) / (Math.hypot(...v) * size) > FACING;
    }).flat();
    let best = 0;
    for (const p of facing) for (const q of facing) {
      const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (len > best) [best, a, b] = [len, p, q];
    }
  }
  if (a[0] > b[0]) [a, b] = [b, a];
  return -Math.atan2(b[1] - a[1], b[0] - a[0]);
}

/** Полуширина по высоте: [высота от верха детали, полуширина] */
function profile(pts) {
  const { y, h } = boxOf(pts);
  const n = Math.round(h / STEP);
  return Array.from({ length: n + 1 }, (_, i) => {
    const at = (h * i) / n;
    return [at, spanAt(pts, y + Math.min(h - 0.05, Math.max(0.05, at))) / 2];
  });
}

const line = (pts) => `M ${pts.map(([x, y]) => `${round(x)},${round(y)}`).join(' L ')}`;
const INK = 'stroke="#000000" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"';

export function buildSleeve(frontSvg, id, axisX) {
  const parts = sleeveParts(frontSvg, id);
  const angle = hemAngle(parts);
  const upright = rotate(parts.sleeve, angle);
  const body = profile(upright);
  const cuff = parts.cuff && profile(rotate(parts.cuff, angle));
  const len = body.at(-1)[0];
  const half = Math.max(...body.map((p) => p[1]));
  // Ось — на целом мм: у зоны и у логотипа по краям не набегают сотые
  const cx = Math.ceil(half + PAD);
  const outline = (prof, top) => [...prof.map(([y, w]) => [cx + w, PAD + top + y]), ...[...prof].reverse().map(([y, w]) => [cx - w, PAD + top + y])];
  const widthAt = (y) => body.reduce((m, p) => (Math.abs(p[0] - y) < Math.abs(m[0] - y) ? p : m))[1];

  const out = [];
  if (cuff) {
    const deep = cuff.at(-1)[0];
    const [w0, w1] = [cuff[Math.round(cuff.length * 0.15)][1], cuff[Math.round(cuff.length * 0.85)][1]];
    const [top, bottom] = [PAD + len, PAD + len + deep];
    const d = line([[cx - w0, top], [cx + w0, top], [cx + w1, bottom], [cx - w1, bottom], [cx - w0, top]]);
    out.push(`  <path d="${d}" ${INK}/>`);
    const n = Math.floor(w0 / RIB_STEP);
    for (let k = -n; k <= n; k++) {
      const x = k * RIB_STEP;
      out.push(`  <path d="${line([[cx + x, top], [cx + (x * w1) / w0, bottom]])}" fill="none" stroke="#868686" stroke-width="0.71" stroke-linecap="round" stroke-linejoin="round"/>`);
    }
  }
  const ring = outline(body, 0);
  out.push(`  <path d="${line([...ring, ring[0]])}" ${INK}/>`);

  // Строчка идет вдоль низа: у скругленного низа повторяет его дугу
  const bottomAt = (dx) => Math.max(...body.filter(([, w]) => w >= dx).map(([y]) => y));
  const lift = parts.stitches.map(({ pts, width }) => {
    const low = boxOf(upright);
    const s = boxOf(rotate(pts, angle));
    return { up: low.y + low.h - (s.y + s.h), width };
  }).sort((a, b) => a.up - b.up);
  let stitchTop = len;
  for (const { up, width } of lift) {
    const reach = widthAt(len - up - 15);
    const xs = Array.from({ length: 41 }, (_, i) => reach * (i / 20 - 1));
    const pts = xs.map((x) => [cx + x, PAD + bottomAt(Math.min(Math.abs(x), reach - 1)) - up]).filter(([x, y]) => Math.abs(x - cx) <= widthAt(y - PAD) + 0.5);
    stitchTop = Math.min(stitchTop, ...pts.map((p) => p[1] - PAD));
    out.push(`  <path d="${line(pts)}" fill="none" stroke="#000000" stroke-width="${width}" stroke-dasharray="3.53 3.53" stroke-linecap="round" stroke-linejoin="round"/>`);
  }

  const zoneBottom = stitchTop - (cuff ? CUFF_GAP : STITCH_GAP);
  let zone = { area: 0 };
  for (const [top] of body) {
    if (zoneBottom - top < 20) break;
    const w = Math.min(...body.filter(([y]) => y >= top && y <= zoneBottom).map((p) => p[1])) - SIDE_GAP;
    // У короткого рукава ширина важнее высоты: логотип лежит поперек
    const area = w ** (cuff || len > SHORT_MM ? 1 : 1.6) * (zoneBottom - top);
    if (area > zone.area) zone = { area, w, top };
  }
  const w = Math.floor(zone.w);
  const [y0, y1] = [round(PAD + Math.ceil(zone.top)), round(PAD + Math.floor(zoneBottom))];
  const size = { w: round(2 * cx), h: round(2 * PAD + len + (cuff ? cuff.at(-1)[0] : 0)) };
  // Где этот рукав на переде: середина низа от оси изделия и наклон
  const low = boxOf(upright);
  const near = upright.filter(([, y]) => y > low.y + low.h - 40).map((p) => p[0]);
  const [spot] = rotate([[(Math.min(...near) + Math.max(...near)) / 2, low.y + low.h]], -angle);
  return {
    spot: { dx: round(spot[0] - axisX), y: round(spot[1]), deg: round((-angle * 180) / Math.PI) },
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size.w} ${size.h}" width="${size.w}" height="${size.h}">\n<g id="garment" fill="#d9d9d9">\n${out.join('\n')}\n</g>\n</svg>\n`,
    anchors: { sleeve_bottom_y: round(PAD + len), sleeve_center_x: cx },
    polygon: [[round(cx - w), y0], [round(cx + w), y0], [round(cx + w), y1], [round(cx - w), y1]],
  };
}

const SIDES = [['sleeve_left', 'sleeve-l'], ['sleeve_right', 'sleeve-r']];

function main() {
  const file = join(SEED_DIR, 'garmentFlats.seed.json');
  const catalog = JSON.parse(readFileSync(file, 'utf8'));
  const zoneName = (id) => ZONES_CATALOG_DEFAULT.find((z) => z.id === id).name;
  const spots = {};
  for (const flat of catalog.flats) {
    if (NO_SLEEVES.has(flat.garment_type)) continue;
    const s = buildSleeve(readFileSync(join(SEED_DIR, `flats/${flat.id}-front.svg`), 'utf8'), flat.id, flat.views.find((v) => v.kind === 'front').anchors.center_axis_x);
    spots[flat.id] = { ...s.spot, dx: SPOT_DX[flat.id] ?? s.spot.dx };
    if (!BUILT_SLEEVES.has(flat.id)) continue;
    flat.views = flat.views.filter((v) => !v.kind.startsWith('sleeve_'));
    for (const [kind, zone] of SIDES) {
      writeFileSync(join(SEED_DIR, `flats/${flat.id}-${kind}.svg`), s.svg);
      flat.views.push({
        kind,
        svg_path: `flats/${flat.id}/v1/${kind}.svg`,
        scale_mm_per_unit: 1,
        anchors: s.anchors,
        print_areas: [{ id: 'sleeve', name: zoneName(zone), zone_id: zone, polygon_mm: s.polygon, safe_inset_mm: SAFE_INSET }],
      });
    }
    const [[x0, y0], , [x1, y1]] = s.polygon;
    console.log(`${flat.id}: зона ${Math.round(x1 - x0)} × ${Math.round(y1 - y0)} мм`);
  }
  // Точки зон — одной строкой, как в сиде: иначе правка рукавов переписала бы весь файл
  const json = JSON.stringify(catalog, null, 1).replace(/\[\s+(-?[\d.]+),\s+(-?[\d.]+)\s+\]/g, '[$1, $2]');
  writeFileSync(file, `${json}\n`);
  const rows = Object.entries(spots).map(([id, v]) => ` "${id}": ${JSON.stringify(v)}`);
  writeFileSync(join(SEED_DIR, '../catalog/sleeveSpots.json'), `{\n${rows.join(',\n')}\n}\n`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
