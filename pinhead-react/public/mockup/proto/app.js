/* Прототип «Оформление заказа». Справочники и цены — боевые (real.js), заказы и клиенты — примеры в localStorage браузера. */
'use strict';

/* Спина — своя картинка из справочника флэтов; у шопперов её нет, показываем перед */
/* Флэты с обрезкой штриховки рибаны — flats-clean/build.mjs, та же функция, что в рабочем коде (design/export/clipRibs.ts) */
const FLAT = (id, view = 'front') => `../flats-clean/${id}-${view === 'back' && VB[`${id}-back`] ? 'back' : 'front'}.svg`;

/* ── Справочники — боевые ──────────────────────────────────────────────
   real.js собран из pinhead-react (build-real.sh): каталог моделей, ткани, палитры поставщиков,
   обработки, бирки, упаковка, техники и формула цены Order v4 — тот же код, что в проде.
   Это сиды кода: в живой базе справочники могли поправить */
const R = window.PH;
/* Каталог по слоям — сначала первый слой, потом второй. Олимпийка — кофта на молнии, второй слой,
   ткани как у худи: в прототипе она в категории зип-худи (в боевом каталоге пока «Поло / Регбийка / Олимпийка») */
const LAYERS = [
  ['Первый слой', ['tshirts', 'longsleeves', 'polo']],
  ['Второй слой', ['sweatshirts', 'halfzips', 'hoodies', 'ziphoodies']],
  ['Верхняя одежда, низ и аксессуары', ['bombers', 'pants', 'shorts', 'accessories']],
];
const CAT_ORDER = LAYERS.flatMap(([, ids]) => ids);
const CAT_NAMES = { polo: 'Поло и регбийки', ziphoodies: 'Зип-худи и олимпийки' };
const CATS = [...R.SKU_CATEGORIES].sort((a, b) => CAT_ORDER.indexOf(a.id) - CAT_ORDER.indexOf(b.id)).map((c) => ({ ...c, name: CAT_NAMES[c.id] ?? c.name }));
/* Пошив — по калькулятору стоимости (лист «Справочник_расчет», «Стоимость сборки базовая»): решение 16.12, бой пока не трогаем */
const sewOf = (s) => window.PH_CALC?.models[s.name]?.sew ?? s.sewingPrice;
const SKUS = R.SKU_CATALOG_DEFAULT.map((s) => ({ ...s, sewingPrice: sewOf(s), ...(s.code === 'OL-001' ? { category: 'ziphoodies' } : {}) }))
  .sort((a, b) => CAT_ORDER.indexOf(a.category) - CAT_ORDER.indexOf(b.category));
const skuOf = (code) => SKUS.find((s) => s.code === code) ?? null;
const catOf = (it) => skuOf(it.sku)?.category ?? null;
/* Силуэт модели — тем же подбором, что вкладка «Дизайн»: точный по артикулу, иначе типовой по крою или категории */
/* Категория — из каталога: олимпийку мы показываем рядом с зип-худи, но силуэт у неё свой */
const flatOfSku = (s) => R.autoPickFlat({ sku_code: s.code, fit: s.fit }, R.SKU_CATALOG_DEFAULT.find((x) => x.code === s.code), R.GARMENT_FLATS)?.flat.id ?? null;
/* Кастом — модель как основа для расчёта и сетки, вид изделия делает менеджер: превью из Illustrator лежит в `customPic` */
const modelName = (it) => (skuOf(it.sku) ? `${skuOf(it.sku).name}${it.mode === 'custom' ? ', кастом' : ''}` : '');
const kindOf = (id) => ['zip-hoodie', 'half-zip'].find((k) => id.startsWith(k)) || id.split('-')[0];

const FABRICS = R.FABRICS_CATALOG_DEFAULT;
const fabricOf = (it) => FABRICS.find((f) => f.code === it.fabric) ?? null;
const fabricsFor = (it) => FABRICS.filter((f) => f.forCategories?.includes(catOf(it)));
const fabricName = (it) => fabricOf(it)?.name ?? '';
const fabricSpec = (it) => { const f = fabricOf(it); return f ? `${f.composition}, ${f.density} г/м², ${f.supplier}` : ''; };
/* Ступени плотности — граница «Стандарта» своя у категории; у шопперов ступеней нет */
const densityGroups = (it) => R.groupByDensity(catOf(it), fabricsFor(it));

/* Палитра — у поставщика ткани (Медас → Медастекс, остальные → Коттонпром); до выбора ткани — поставщик по умолчанию */
const supplierOf = (it) => R.supplierForFabric(fabricOf(it), R.SUPPLIERS_SEED);
const ALL_COLORS = R.SUPPLIERS_SEED.flatMap((s) => s.palette.colors);
const colorEntry = (it) => ALL_COLORS.find((c) => c.code === it.color) ?? null;
const colorName = (it) => colorEntry(it)?.name ?? '';
const colorHex = (it) => colorEntry(it)?.hex ?? '#FFFFFF';
const isDark = (it) => { const h = colorHex(it).slice(1); const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255); return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.45; };
function paletteOf(it) {
  const f = fabricOf(it);
  return R.offeredColors(supplierOf(it)).map((c) => ({
    ...c, miss: f && !R.colorInDensity(c, f.density) ? `нет в ${f.density} г/м², есть в ${R.colorDensitiesText(c)}` : '',
  }));
}
/* Палитра по группам справочника поставщика: видна одна группа — выбранная пилюлей, иначе группа выбранного цвета,
   иначе первая. Поиск по названию или коду ищет по всей палитре, группа на это время не выбрана */
function colorPicker(it, palette) {
  if (!palette.length) return '<p class="label">Сначала выберите ткань: палитра зависит от&nbsp;неё.</p>';
  const groups = (supplierOf(it)?.palette.groups ?? []).map((g) => ({ ...g, n: palette.filter((c) => c.group === g.id).length })).filter((g) => g.n);
  const q = (ui.cq[it.key] ?? '').trim().toLowerCase();
  const own = palette.find((c) => c.code === it.color)?.group;
  /* Группа из прошлого выбора — только если она есть у нынешнего поставщика: при смене ткани палитра другая */
  const picked = ui.cgroup[it.key];
  const gk = q ? null : picked === 'all' || groups.some((g) => g.id === picked) ? picked : groups.some((g) => g.id === own) ? own : groups[0]?.id ?? 'all';
  const shown = q ? palette.filter((c) => c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q)) : gk === 'all' ? palette : palette.filter((c) => c.group === gk);
  const pill = (k, name, n) => `<button type="button" class="group" aria-pressed="${gk === k}" data-act="cgroup" data-k="${k}">${name} <small>${n}</small></button>`;
  const tile = (c) => `<button type="button" class="swatch ${c.miss ? 'missing' : ''}" aria-pressed="${it.color === c.code}" ${c.miss ? 'aria-disabled="true"' : ''} aria-label="${c.name}, ${c.code}${c.miss ? `, ${c.miss}` : ''}" ${c.miss ? `title="${c.miss}"` : ''} data-act="color" data-i="${c.code}"><span class="cdot"><i style="background:${c.hex}"></i><span class="cross" aria-hidden="true"><b></b></span></span><span class="cname"><b>${c.name}</b><small>${c.code}</small></span></button>`;
  return `<div class="ctools">
      ${groups.length > 1 ? `<div class="groups wrap" role="group" aria-label="Группы цветов" data-pill="cgroup"><span class="gpill" aria-hidden="true"></span>${pill('all', 'Все', palette.length)}${groups.map((g) => pill(g.id, g.label.replace(' / ', '&nbsp;/ '), g.n)).join('')}</div>` : ''}
      <label class="search sm csearch">${I.search}<input type="search" placeholder="Название или код" value="${esc(ui.cq[it.key] ?? '')}" data-act="csearch" aria-label="Поиск цвета по названию или коду"></label>
    </div>
    ${shown.length ? `<div class="sw" role="group" aria-labelledby="color-l" data-key="${it.key}"><span class="cring" aria-hidden="true"></span>${shown.map(tile).join('')}</div>` : `<p class="cnone" role="status">В&nbsp;палитре нет цвета «${esc(q)}». Проверьте код или название</p>`}`;
}
/* Почему выбранный цвет не подходит ткани: '' — подходит */
function colorIssue(it) {
  if (it.color == null || it.fabric == null) return '';
  const c = paletteOf(it).find((x) => x.code === it.color);
  return !c ? `нет в палитре «${supplierOf(it)?.name}»` : c.miss;
}
/* Сетка до 6XL и отдельная клетка one size; у аксессуаров (шопер) — только one size */
const ONE = 'ONE SIZE';
const SIZES = [...R.SIZES, '4XL', '5XL', '6XL', ONE];
const sizesFor = (it) => (catOf(it) === 'accessories' ? [ONE] : SIZES);
const sizeLabel = (s) => (s === ONE ? 'One size' : s);
/* Цена с тиражом падает ступенями наценки (costRules.ts): ступени одни, ставки — по группе модели */
const MARKUP_TIERS = R.MARKUP_TIERS;
/* На шкале — ступени до 500 шт: дальше тиражи редкие */
const SCALE_TIERS = MARKUP_TIERS.filter((t) => t <= 500);
/* Ступени на шкале стоят через равные промежутки, между ними тираж — по прямой; конец шкалы — 1000 шт */
const SCALE_STOPS = [0, ...SCALE_TIERS, 1000];
function scalePos(q) {
  const i = SCALE_STOPS.findIndex((t) => q < t);
  if (i < 0) return 100;
  const [a, b] = [SCALE_STOPS[i - 1], SCALE_STOPS[i]];
  return ((i - 1 + (q - a) / (b - a)) / (SCALE_STOPS.length - 1)) * 100;
}
/* Техники с конструктором цены; сублимация, шевроны и подряд в проде — только ручной ценой */
const TECH_FACTS = {
  silkscreen: `до ${R.SCREEN_MAX_COLORS} цветов, тираж от ${R.SCREEN_MIN_QTY} шт`,
  embroidery: `от ${R.EMB_TIERS[0]} шт, меньше — по согласованию`,
  heat_transfer: `до ${R.FLEX_MAX_COLORS} цветов`,
};
/* Минимума по меньшей стороне нет ни у одной техники — мелкий макет менеджер согласует с цехом сам.
   Боевой printMethods.ts пока с минимумами: правка переедет туда вместе с редизайном */
Object.values(R.PRINT_METHOD_PROFILES).forEach((m) => { if (m.size) m.size.minMm = 0; });
const TECHS = ['silkscreen', 'dtf', 'embroidery', 'dtg', 'heat_transfer'].map((id) => ({
  id, name: R.METHOD_LABELS[id], size: R.PRINT_METHOD_PROFILES[id].size,
  hint: [TECH_FACTS[id], `${R.METHOD_LEAD_DAYS[id]} раб. дн.`].filter(Boolean).join(', '),
}));
const techOf = (id) => TECHS.find((t) => t.id === id);
/* Вышивку и DTG делают у нас или на подряде. У нас — пределы профиля техники, у подрядчика пределов размера нет */
const SUB_TECHS = ['embroidery', 'dtg'];
const subbed = (p) => !!p.sub && SUB_TECHS.includes(p.tech);
const techName = (id) => R.METHOD_LABELS[id] ?? id;

/* ── Обработки — у каждого изделия свои ─────────────────────────────
   Список и цены — из калькулятора заказа (лист «Допы», доп. работы швей): цена идёт в себестоимость изделия, на неё
   ложатся накладные и наценка — как обработки боевой формулы. В боевом справочнике extrasCatalog список общий
   и короче: при переезде в React — перенести сюда расклад по изделиям. Ключ обработки — её название */
const DOP_WORKS = {
  'Футболка': [['Отстрочка по горловине', 12.88], ['Распошив по горловине', 12.91], ['Распошив по плечу', 9.89], ['Распошив по пройме', 12.91], ['Закрытие киперной лентой', 26.26], ['Закрытие из основной ткани', 30.82], ['Карман на груди', 21.2], ['Настрачивание доп бирки на изделие', 20]],
  'Лонгслив': [['Отстрочка по горловине', 12.88], ['Распошив по горловине', 12.91], ['Распошив по плечу', 9.89], ['Распошив по пройме', 12.91], ['Закрытие киперной лентой', 26.26], ['Закрытие из основной ткани', 30.82], ['Карман на груди', 21.2], ['Манжета из полотна горловины', 61], ['Настрачивание доп бирки на изделие', 20]],
  'Поло': [['Закрытие киперной тесьмой', 26.26], ['Карман на груди', 21.2], ['Настрачивание доп бирки на изделие', 20]],
  'Регбийка': [['Закрытие киперной лентой', 26.26], ['Карман на груди', 21.2], ['Манжета из воротника', 61], ['Настрачивание доп бирки на изделие', 20]],
  'Свитшот': [['Закрытие киперной лентой', 22.54], ['Отстрочка горловины', 12.88], ['Отстрочка по поясу', 12.91], ['Отстрочка по манжете', 13.92], ['Отстрочка проймы', 17.25], ['Отстрочка плеча', 9.89], ['Распошив горловины', 12.91], ['Распошив по манжете', 13.92], ['Распошив по поясу', 12.91], ['Распошив проймы', 12.91], ['Распошив по плечу', 9.89], ['Обтачка спинки', 15], ['Настрачивание доп бирки на изделие', 20]],
  'Свитшот-халф-зип': [['Закрытие киперной лентой', 22.54], ['Отстрочка горловины', 12.88], ['Отстрочка по поясу', 12.91], ['Отстрочка по манжете', 13.92], ['Отстрочка проймы', 17.25], ['Отстрочка плеча', 9.89], ['Распошив по манжете', 13.92], ['Распошив по поясу', 12.91], ['Распошив проймы', 12.91], ['Распошив по плечу', 9.89], ['Обтачка спинки', 15], ['Обтачка молнии', 75], ['Настрачивание доп бирки на изделие', 20], ['Карман накладной', 95], ['Карманы в боковых швах', 95]],
  'Худи': [['Закрытие киперной лентой', 22.54], ['Отстрочка по горловине', 12.88], ['Отстрочка по манжете', 13.92], ['Отстрочка проймы', 17.25], ['Отстрочка плеча', 9.89], ['Отстрочка по поясу', 12.91], ['Распошив по манжете', 13.92], ['Распошив проймы', 12.91], ['Распошив по плечу', 9.89], ['Распошив по поясу', 12.91], ['Обтачка спинки', 15], ['Карман накладной', 69.71], ['Карманы в боковых швах', 95], ['Капюшон с контрастным подкладом', 91], ['Петли в капюшоне', 10.87], ['Люверсы в капюшоне', 40], ['Шнур', 110], ['Настрачивание доп бирки на изделие', 20]],
  'Худи-зип': [['Закрытие киперной лентой', 22.54], ['Отстрочка по горловине', 12.88], ['Отстрочка по манжете', 13.92], ['Отстрочка проймы', 17.25], ['Отстрочка плеча', 9.89], ['Отстрочка по поясу', 12.91], ['Распошив по манжете', 13.92], ['Распошив проймы', 12.91], ['Распошив по плечу', 9.89], ['Распошив по поясу', 12.91], ['Обтачка спинки', 15], ['Подборт', 80], ['Закрытие молнии киперной лентой', 60], ['Карманы в боковых швах', 95], ['Карманы с листочкой', 200], ['Капюшон с контрастным подкладом', 91], ['Петли в капюшоне', 10.87], ['Люверсы в капюшоне', 40], ['Шнур', 110], ['Настрачивание доп бирки на изделие', 20]],
  'Олимпийка': [['Закрытие киперной лентой', 22.54], ['Отстрочка по горловине', 12.88], ['Отстрочка по манжете', 13.92], ['Отстрочка проймы', 17.25], ['Отстрочка плеча', 9.89], ['Отстрочка по поясу', 12.91], ['Распошив по манжете', 13.92], ['Распошив проймы', 12.91], ['Распошив по плечу', 9.89], ['Распошив по поясу', 12.91], ['Обтачка спинки', 15], ['Подборт', 100], ['Закрытие молнии киперной лентой', 60], ['Карманы в боковых швах', 95], ['Карманы с листочкой', 200], ['Настрачивание доп бирки на изделие', 20]],
  'Бомбер-basic': [['Закрытие киперной лентой', 22.54], ['Отстрочка по манжете', 13.92], ['Отстрочка проймы', 17.25], ['Отстрочка плеча', 9.89], ['Отстрочка по поясу', 12.91], ['Обтачка спинки', 15], ['Настрачивание доп бирки на изделие', 20]],
  'Бомбер-zipped': [['Закрытие киперной лентой', 22.54], ['Отстрочка по манжете', 13.92], ['Отстрочка проймы', 17.25], ['Отстрочка плеча', 9.89], ['Отстрочка по поясу', 12.91], ['Обтачка спинки', 15], ['Подборт', 100], ['Закрытие молнии киперной лентой', 60], ['Настрачивание доп бирки на изделие', 20]],
  'Штаны': [['Задний карман', 25], ['Настрачивание доп бирки на изделие', 20], ['Люверсы', 40]],
  'Штаны-отрезные': [['Задний карман', 25], ['Люверсы', 40], ['Настрачивание доп бирки на изделие', 20]],
  'Шоппер': [['Внутренний подвесной карман', 60], ['Наружний накладной карман', 40]],
};
/* Изделие каталога → лист калькулятора: по категории, а поло, регбийка, олимпийка, бомберы и отрезные штаны — по модели.
   У шорт своего листа в калькуляторе нет — обработок не предлагаем */
const DOP_BY_CAT = { tshirts: 'Футболка', longsleeves: 'Лонгслив', sweatshirts: 'Свитшот', halfzips: 'Свитшот-халф-зип', hoodies: 'Худи', ziphoodies: 'Худи-зип', polo: 'Поло', bombers: 'Бомбер-basic', pants: 'Штаны', accessories: 'Шоппер' };
const DOP_BY_SKU = { 'RG-001': 'Регбийка', 'RG-002': 'Регбийка', 'OL-001': 'Олимпийка', 'BM-002': 'Бомбер-zipped', 'P-002': 'Штаны-отрезные', 'P-004': 'Штаны-отрезные', 'P-006': 'Штаны-отрезные' };
const extrasFor = (it) => (DOP_WORKS[DOP_BY_SKU[it.sku] ?? DOP_BY_CAT[catOf(it)]] ?? []).map(([name, price]) => ({ code: name, name, price }));
/* Шнур и люверсы — обработки калькулятора со своими полями: шнур описывают словами и картинкой (справочника видов нет),
   люверсы ставим только круглые, выбирают цвет */
const LACE = 'Шнур';
const isGrommet = (code) => /^Люверсы/.test(code);
/* Шнур и люверсы — фурнитура: в цену по закупке, без накладных и наценки (в калькуляторе стоимости наценка ложилась и на неё);
   у шнура — коэффициент 1,5 к закупке из листа «Допы» */
const isHardwareExtra = (code) => code === LACE || isGrommet(code);
/* Шнур — шнурки: закупка × 1,5 (лист «Допы»); люверсы — по закупке */
const hwPrice = (e) => (e.code === LACE ? Math.round(e.price * BUY_K * 100) / 100 : e.price);
const hwNote = (e) => (!isHardwareExtra(e.code) ? `${rubK(e.price)} в&nbsp;себестоимость`
  : e.code === LACE ? `${rubK(hwPrice(e))}: закупка ${rubK(e.price)} × 1,5, без наценки` : `${rubK(e.price)} по&nbsp;закупке, без наценки`);
const GROMMET_COLORS = [{ id: 'black', name: 'Чёрные' }, { id: 'white', name: 'Белые' }, { id: 'other', name: 'Другой цвет' }];
const grommetText = (it) => (it.grommet === 'other' ? (it.grommetOther?.trim() || 'цвет не указан') : GROMMET_COLORS.find((c) => c.id === (it.grommet ?? 'black')).name.toLowerCase());
function extraText(it, code) {
  if (isGrommet(code)) return `${code}, круглые, ${grommetText(it)}`;
  if (code === LACE && it.laceNote?.trim()) return `${code}: ${it.laceNote.trim()}`;
  return code;
}
/* Копейки калькулятора видны: 12,88 ₽ не округляем до 13 */
const rubK = (n) => `${Number.isInteger(n) ? n : n.toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₽`;

/* ── Дополнительная кастомизация — обработка готового изделия ───────
   Для всех изделий, кроме штанов и шорт; бомберов пока нет. Цены нет ни в калькуляторе, ни в справочниках —
   в цену позиции не идёт, пока её не зададут */
const CUSTOMS = [{ id: 'wash', name: 'Варка' }, { id: 'spray', name: 'Напыление' }, { id: 'distress', name: 'Дистресс' }];
const customsFor = (it) => (it.sku && !['pants', 'shorts', 'bombers'].includes(catOf(it)) ? CUSTOMS : []);
const customName = (id) => CUSTOMS.find((c) => c.id === id)?.name ?? id;

/* ── Бирки ─────────────────────────────────────────────────────────
   Брендовая бирка — пять видов с фиксированной ценой и «Кастом» с ручной ценой. Цены пяти видов ещё не заданы —
   до этого в цену позиции не идут. Бирка по уходу — это составник: отдельного вида нет. Прочие виды — библиотека
   бирок (seeds.ts) */
const BRAND_KINDS = [
  { id: 'silicone', name: 'Силиконовая' }, { id: 'satin', name: 'Сатиновая' }, { id: 'jacquard', name: 'Жаккардовая' },
  { id: 'cotton', name: 'Хлопковая' }, { id: 'leather', name: 'Кожа или кожзам' }, { id: 'custom', name: 'Кастом' },
];
const BRAND_PRICE = {}; // вид → ₽ за штуку; пусто — цена не задана
const brandPrice = (l) => (l.mat === 'custom' ? (Number(l.price) > 0 ? Number(l.price) : null) : BRAND_PRICE[l.mat] ?? null);
const LABEL_NAMES = { hangtag: 'Навесная картонная бирка', composition: 'Составник (бирка по уходу)', brand: 'Брендовая бирка' };
const LIB = {
  ...R.LABEL_LIBRARY_SEED,
  kinds: R.LABEL_LIBRARY_SEED.kinds.filter((k) => !['care', 'extra'].includes(k.type)).map((k) => ({ ...k, name: LABEL_NAMES[k.type] ?? k.name })),
};
/* Библиотека для формулы цены позиции: брендовая бирка — вид без материала, цена — заданная или ручная у «Кастома» */
const libFor = (it) => ({
  ...LIB,
  kinds: LIB.kinds.map((k) => (k.type !== 'brand' ? k : {
    ...k, materials: [],
    variants: BRAND_KINDS.map((b) => ({ id: b.id, name: b.name, withMaterial: false, active: true, price: brandPrice({ mat: b.id, price: it.labels.find((l) => l.type === 'brand')?.price }) ?? 0 })),
  })),
});
const toSalesLabel = (l) => R.newSalesLabel({ label_type: l.type, variant_id: l.type === 'brand' ? l.mat : R.joinLabelVariant(l.variant ?? '', l.material) });
const labelPrice = (l) => (l.type === 'brand' ? brandPrice(l) : R.salesLabelPrice(toSalesLabel(l), LIB));
function labelText(l) {
  if (l.type === 'brand') return `Брендовая бирка, ${BRAND_KINDS.find((b) => b.id === l.mat)?.name.toLowerCase() ?? 'вид не выбран'}`;
  const k = R.findLabelKind(LIB, l.type);
  const v = k?.variants.find((x) => x.id === l.variant);
  return [k?.name ?? l.type, v && v.name.toLowerCase()].filter(Boolean).join(', ');
}

/* ── Упаковка ──────────────────────────────────────────────────────
   БОПП и ЗИП — из справочника упаковки. Брендированный ЗИП — пакет с печатью шелкографией: цена — как в калькуляторе,
   ЗИП × «Печать на пакете» 1,5. Кастомная упаковка (тубусы, коробки) — по описанию, цены нет */
/* Коэффициент к цене закупки 1,5 — лист «Допы»: печать на пакете, шнурки, молнии */
const BUY_K = 1.5;
const PACK_PRINT_K = BUY_K;
const ZIP_PRICE = R.PACK_OPTIONS_SEED.find((p) => p.key === 'zip').price;
const PACKS = [
  ...R.PACK_OPTIONS_SEED.filter((p) => p.key !== 'other'),
  { key: 'zip-print', name: 'Брендированный ЗИП пакет', price: ZIP_PRICE * PACK_PRINT_K },
  { key: 'other', name: 'Кастомная упаковка', price: null },
];
const packName = (key) => PACKS.find((p) => p.key === key)?.name ?? key;
/* Отступы печати на ЗИП пакете — шелкография: 20 мм слева, справа и снизу, 50 мм от клапана */
const ZIP_GAP = { side: 20, bottom: 20, flap: 50 };
/* По калькулятору стоимости (решения 16.12): минимум вышивки 100 ₽ на крое и полотне, 160 ₽ на готовом изделии и шевронах;
   шелкография формата «Ручник 47х65» — 1–2 цвета, ступени тиража те же */
const EMB_MIN = { cut: 100, garment: 160, patch: 160 };
const PRICES = {
  ...R.PRICES,
  packOptions: PACKS.map((p) => ({ ...p, price: p.price ?? 0 })),
  embMinByMode: EMB_MIN,
  screenFormats: [...R.PRICES.screenFormats, 'Ручник'],
  screenMatrix: { ...R.PRICES.screenMatrix, 'Ручник': { 1: [275, 247, 234, 220, 172, 163], 2: [357, 322, 304, 286, 223, 212] } },
};
/* «Доп» к вышивке — велкро или клеевая основа: +80 ₽ к вышивке до минимума (лист «Калькулятор Вышивка») */
const EMB_DOP = [['', 'Нет'], ['velcro', 'Велкро'], ['glue', 'Клеевая основа']];
const EMB_DOP_RUB = 80;
/* Вышивка — формула листа «Калькулятор Вышивка» (решение 16.12): стежки = ширина × высота, см² × 300 × заполнение 0,5;
   цена = стежки / 1000 × 7 ₽ × (1 + надбавки) [+ 80 ₽ за «Доп»], не меньше минимума способа.
   Тариф листа от тиража и способа не зависит; надбавки срочности, металлика и пуфа — те же, что в прайсе */
const EMB_RATE = 7;
const EMB_FILL = 0.5;
const embStitches = (w, h) => (w / 10) * (h / 10) * (PRICES.embStitchesPerCm2 || 300) * EMB_FILL;
function embUnit({ width_mm: w, height_mm: h, mode, extras = [] }, dop) {
  const k = [...new Set(extras)].reduce((a, x) => a + (PRICES.embSurcharges?.[x] ?? 0), 0);
  const raw = (embStitches(w, h) / 1000) * EMB_RATE * (1 + k) + (dop ? EMB_DOP_RUB : 0);
  return Math.round(Math.max(raw, EMB_MIN[mode] ?? 0) * 100) / 100;
}
/* Надбавка расхода ткани на большие размеры, м на штуку: 3XL–5XL — лист «Справочник_технический»,
   6XL в таблице нет — продолжен шаг 0,05 м, подтверждено 16.12 */
const BIG_SIZE_M = { '3XL': 0.05, '4XL': 0.1, '5XL': 0.15, '6XL': 0.2 };
/* ── Геометрия силуэтов ─────────────────────────────────────────────
   Единица SVG-флэта ≈ 1 мм изделия размера M — сверено по полуобхвату груди, значения примерные.
   Ориентиры — доли viewBox: шов горловины по центру, края корпуса на груди, середина втачки рукава
   (arm), середина манжеты (cuff) — по ним идёт ось рукава — и подмышка (pit): до неё корпус ограничен швом втачки. */
const VB = {
  'bomber-basic-front': [1528.5, 800.2], 'bomber-zip-front': [1543.6, 756.4], 'half-zip-freefit-front': [1284.2, 786.9],
  'half-zip-oversize-front': [1649.6, 797.9], 'half-zip-regular-front': [1245.8, 763.7], 'hoodie-classic-front': [1131.3, 947],
  'hoodie-freefit-front': [1162, 962.2], 'hoodie-oversize-front': [1249.4, 1016.4], 'hoodie-reglan-front': [1724.4, 925.9],
  'hoodie-regular-front': [1122.8, 931.2], 'longsleeve-classic-w-front': [958.7, 642],
  'longsleeve-freefit-front': [1278.8, 721.9], 'longsleeve-oversize-front': [1282.6, 779.8], 'longsleeve-regular-front': [1109.4, 727.4],
  'olympic-freefit-front': [1318, 725.1], 'pants-freefit-front': [815.2, 1114.4], 'pants-regular-front': [722.4, 1149.1],
  'pants-women-front': [801.6, 1184.6], 'polo-oversize-front': [1398.1, 785.3], 'polo-regular-front': [1324, 705.5],
  'shopper-classic-front': [350, 655], 'shopper-composite-front': [450, 610], 'shopper-horizontal-front': [550, 625],
  'sweatshirt-classic-front': [1171.2, 719.6], 'sweatshirt-freefit-front': [1717, 729.5], 'sweatshirt-oversize-front': [1194.3, 713.4],
  'sweatshirt-regular-front': [1165.1, 700.4], 'tshirt-classic-front': [665.7, 716], 'tshirt-freefit-front': [955.3, 723.2],
  'tshirt-oversize-front': [910.8, 779.5], 'tshirt-oversizecrop-front': [910.8, 688.6], 'tshirt-regular-front': [814.8, 720.5],
  'zip-hoodie-freefit-front': [1156.6, 961.6], 'zip-hoodie-oversize-front': [1684.3, 995.6], 'zip-hoodie-regular-front': [1105.4, 956.5],
  'bomber-basic-back': [1543.6, 720.4], 'bomber-zip-back': [1543.6, 740.6], 'half-zip-freefit-back': [1299.1, 769.4],
  'half-zip-oversize-back': [1654, 783], 'half-zip-regular-back': [1259.7, 763.9], 'hoodie-classic-back': [1124, 775.1],
  'hoodie-freefit-back': [1163.9, 755.8], 'hoodie-oversize-back': [1615.1, 785], 'hoodie-reglan-back': [1677.9, 763.9],
  'hoodie-regular-back': [1117.4, 757.2], 'longsleeve-classic-w-back': [966.4, 629.4], 'longsleeve-freefit-back': [1265.7, 726.1],
  'longsleeve-oversize-back': [1278.6, 774.5], 'longsleeve-regular-back': [1101.1, 737.3], 'olympic-freefit-back': [1333, 698.3],
  'pants-freefit-back': [845.7, 1124.2], 'pants-regular-back': [764.4, 1166.7], 'pants-women-back': [830.5, 1127.7],
  'polo-oversize-back': [1394.4, 789.3], 'polo-regular-back': [1165.8, 704.4], 'sweatshirt-classic-back': [1163.3, 788.4],
  'sweatshirt-freefit-back': [1708.8, 803.9], 'sweatshirt-oversize-back': [1194.3, 788.8], 'sweatshirt-regular-back': [1156.4, 744],
  'tshirt-classic-back': [635.1, 719.4], 'tshirt-freefit-back': [945.4, 737.3], 'tshirt-oversize-back': [910.8, 773.7],
  'tshirt-oversizecrop-back': [908.7, 686.9], 'tshirt-regular-back': [801.6, 725.6], 'zip-hoodie-freefit-back': [1159.1, 780.6],
  'zip-hoodie-oversize-back': [1681.6, 743.3], 'zip-hoodie-regular-back': [1105.4, 764.9],
};
/* Горловина спины по центру, единицы флэта — якорь neckline_point вида back из сида флэтов (garmentFlats.seed.json).
   По нему ищется строчка горловины в самом файле (seamOf). Низ и верх спины — GEO_KIND[вид].back, иначе как у переда */
const BACK_NECK = {
  'tshirt-freefit': 36.3, 'tshirt-classic': 34.4, 'tshirt-oversizecrop': 40.9, 'tshirt-oversize': 44.6, 'tshirt-regular': 39.6,
  'longsleeve-classic-w': 38.9, 'longsleeve-freefit': 45.9, 'longsleeve-regular': 42.4, 'longsleeve-oversize': 48.4,
  'sweatshirt-regular': 103.1, 'sweatshirt-classic': 136.3, 'sweatshirt-oversize': 156.3, 'sweatshirt-freefit': 156,
  'hoodie-regular': 80.5, 'hoodie-freefit': 82.3, 'hoodie-oversize': 91.3, 'hoodie-classic': 81.8, 'hoodie-reglan': 87.1,
  'zip-hoodie-regular': 81.1, 'zip-hoodie-freefit': 104.7, 'zip-hoodie-oversize': 86.5,
  'half-zip-regular': 98.1, 'half-zip-freefit': 98.1, 'half-zip-oversize': 98.1, 'bomber-zip': 60, 'bomber-basic': 60,
  'olympic-freefit': 192.3, 'polo-regular': 74.4, 'polo-oversize': 69, 'pants-freefit': 65.9, 'pants-regular': 65.9,
  /* pants-women: в сиде 326,1 — ниже карманов, похоже на ошибку; берём пояс по GEO_KIND */
};
const MM_PER_UNIT = {}; // масштаб по виду изделия; нет записи — 1 мм на единицу
const GEO_KIND = {
  tshirt: { neck: 0.16, body: [0.18, 0.82], arm: [0.185, 0.24], cuff: [0.085, 0.4], pit: 0.4, bottom: 0.93, sleeveW: 170 },
  longsleeve: { neck: 0.15, body: [0.24, 0.76], arm: [0.245, 0.25], cuff: [0.06, 0.84], pit: 0.4, bottom: 0.93 },
  sweatshirt: { neck: 0.13, body: [0.27, 0.74], arm: [0.285, 0.25], cuff: [0.1, 0.8], pit: 0.4, bottom: 0.86 },
  hoodie: { neck: 0.36, body: [0.24, 0.75], arm: [0.26, 0.42], cuff: [0.14, 0.85], pit: 0.55, bottom: 0.69, back: { neck: 0.11, top: 0.38, bottom: 0.86 } },
  'zip-hoodie': { neck: 0.3, body: [0.24, 0.76], arm: [0.255, 0.4], cuff: [0.11, 0.86], pit: 0.5, bottom: 0.69, back: { top: 0.38, bottom: 0.86 } },
  'half-zip': { neck: 0.1, body: [0.27, 0.73], arm: [0.28, 0.26], cuff: [0.1, 0.8], pit: 0.45, bottom: 0.6, placket: 0.33, placketName: 'молнии', back: { bottom: 0.88 } },
  polo: { neck: 0.12, body: [0.31, 0.69], arm: [0.323, 0.28], cuff: [0.1, 0.74], pit: 0.42, bottom: 0.93, placket: 0.35, placketName: 'планки' },
  olympic: { neck: 0.12, body: [0.28, 0.72], arm: [0.29, 0.28], cuff: [0.1, 0.82], pit: 0.45, bottom: 0.9 },
  bomber: { neck: 0.2, body: [0.3, 0.7], arm: [0.305, 0.36], cuff: [0.08, 0.75], pit: 0.55, bottom: 0.88 },
  pants: { neck: 0.04, body: [0.12, 0.88], bottom: 0.5, ref: 'пояса' },
  shopper: { neck: 0.42, body: [0.06, 0.94], bottom: 0.95, ref: 'верхнего края' },
};
const GEO_FLAT = {
  'tshirt-oversize': { neck: 0.18, body: [0.17, 0.82], arm: [0.18, 0.24], cuff: [0.08, 0.45], pit: 0.38 },
  'sweatshirt-oversize': { neck: 0.14, body: [0.24, 0.77], arm: [0.245, 0.29], cuff: [0.07, 0.87], pit: 0.45, bottom: 0.9 },
};
/* Наклон низа рукава в градусах — левый рукав на картинке, правый зеркально. Снят с флэта: по строчке подгибки,
   у манжеты на резинке — по линии, где резинка пришита к рукаву. Принт на рукаве лежит параллельно низу. Нет записи — поперёк оси рукава */
const HEM_DEG = { 'bomber-basic': 55, 'bomber-zip': 55, 'half-zip-freefit': 39, 'half-zip-regular': 39, 'hoodie-classic': 34, 'hoodie-freefit': 33, 'hoodie-regular': 32, 'longsleeve-classic-w': 29, 'longsleeve-freefit': 41, 'longsleeve-oversize': 41, 'longsleeve-regular': 28, 'olympic-freefit': 42, 'polo-oversize': 49, 'polo-regular': 48, 'sweatshirt-classic': 36, 'sweatshirt-oversize': 35, 'sweatshirt-regular': 35, 'tshirt-classic': 29, 'tshirt-freefit': 50, 'tshirt-oversize': 37, 'tshirt-oversizecrop': 37, 'tshirt-regular': 45, 'zip-hoodie-freefit': 34, 'zip-hoodie-regular': 33 };
/* Полочки на молнии: отступ сбоку меряется от молнии до края макета */
const ZIP_FRONT = ['zip-hoodie-freefit', 'zip-hoodie-oversize', 'zip-hoodie-regular', 'olympic-freefit', 'bomber-zip'];
const flatFile = (flat, view) => FLAT(flat, view).split('/').pop().replace('.svg', '');
/* Шов втачки берём из самого флэта: корпус — залитые контуры у центральной линии высотой от 40% листа.
   Они нарисованы поверх рукавов, поэтому их край и есть видимый шов. Пока файл грузится — грубый многоугольник G.body. */
const SEAM = {};
function seamOf(file, neckGuess) {
  if (file in SEAM) return SEAM[file];
  SEAM[file] = null;
  fetch(`../flats/${file}.svg`).then((r) => r.text()).then((txt) => {
    const NS = 'http://www.w3.org/2000/svg';
    const [W, H] = VB[file];
    const host = document.createElementNS(NS, 'svg');
    host.setAttribute('style', 'position:absolute;width:0;height:0;visibility:hidden');
    document.body.append(host);
    const doc = new DOMParser().parseFromString(txt, 'image/svg+xml');
    const paths = [...doc.querySelectorAll('path')].filter((el) => el.getAttribute('fill') !== 'none').map((el) => {
      const path = document.createElementNS(NS, 'path');
      path.setAttribute('d', el.getAttribute('d'));
      host.append(path);
      return path;
    });
    const near = (b) => (b.x < W / 2 && b.x + b.width > W / 2) || Math.abs(b.x - W / 2) < W * 0.03 || Math.abs(b.x + b.width - W / 2) < W * 0.03;
    const body = paths.filter((el) => { const b = el.getBBox(); return b.height > H * 0.4 && near(b); });
    const pts = body.flatMap((el) => {
      const len = el.getTotalLength();
      return Array.from({ length: Math.ceil(len / 2) + 1 }, (_, k) => { const q = el.getPointAtLength(Math.min(len, k * 2)); return [q.x, q.y]; });
    });
    /* Отсчёт по вертикали — от пунктирной строчки горловины по центру: из строчек у центральной линии
       берём ближайшую к примерной горловине из GEO_KIND (не дальше 40 единиц, иначе это строчка капюшона) */
    const stitchY = [...doc.querySelectorAll('path[stroke-dasharray]')].flatMap((el) => {
      const path = document.createElementNS(NS, 'path');
      path.setAttribute('d', el.getAttribute('d'));
      host.append(path);
      const len = path.getTotalLength();
      const ys = Array.from({ length: Math.ceil(len) + 1 }, (_, k) => path.getPointAtLength(Math.min(len, k))).filter((q) => Math.abs(q.x - W / 2) < 2).map((q) => q.y);
      return ys.length ? [Math.max(...ys)] : [];
    }).filter((y) => Math.abs(y - neckGuess) <= 40).sort((a, b) => Math.abs(a - neckGuess) - Math.abs(b - neckGuess))[0];
    /* Шов горловины — нижний край бейки над отстрочкой: отстрочки может не быть, шов есть всегда.
       Ищем по центральной линии край залитой детали не выше 15 единиц над строчкой; не нашли — шов на строчке */
    const edges = stitchY == null ? [] : paths.flatMap((el) => {
      const b = el.getBBox();
      if (b.x > W / 2 || b.x + b.width < W / 2 || b.y > stitchY || b.y + b.height < stitchY - 15) return [];
      const len = el.getTotalLength();
      return Array.from({ length: Math.ceil(len) + 1 }, (_, k) => el.getPointAtLength(Math.min(len, k)))
        .filter((q) => Math.abs(q.x - W / 2) < 1.5 && q.y < stitchY && q.y >= stitchY - 15).map((q) => q.y);
    });
    const seamY = stitchY == null ? null : edges.length ? Math.max(...edges) : stitchY;
    /* Низ изделия — нижний край деталей, через которые проходит центральная линия */
    const hemY = Math.max(...paths.map((el) => el.getBBox()).filter((b) => b.x < W / 2 && b.x + b.width > W / 2).map((b) => b.y + b.height), -Infinity);
    host.remove();
    if (body.length || stitchY != null) { SEAM[file] = { d: body.map((el) => el.getAttribute('d')), pts, stitchY, seamY, hemY: hemY > 0 ? hemY : null }; route(); }
  }).catch(() => {});
  return null;
}
/* Сколько единиц от центральной линии до шва на высоте y: ближайший к центру из двух боков */
function seamRoom(seam, cx, y) {
  const band = seam.pts.filter(([, py]) => Math.abs(py - y) <= 3);
  if (!band.length) return null;
  const xs = band.map(([x]) => x);
  return Math.min(cx - Math.min(...xs), Math.max(...xs) - cx);
}
function geo(flat, view) {
  const file = flatFile(flat, view);
  const [W, H] = VB[file];
  const g = { ...GEO_KIND[kindOf(flat)], ...GEO_FLAT[flat] };
  const back = file.endsWith('-back') ? { bottom: g.bottom, ...g.back } : null;
  const mm = MM_PER_UNIT[kindOf(flat)] ?? 1;
  const neckGuess = back ? BACK_NECK[flat] ?? H * (back.neck ?? g.neck) : H * g.neck;
  const seam = g.pit ? seamOf(file, neckGuess) : null;
  const neckY = seam?.seamY ?? neckGuess;
  const below = (frac) => (frac * H - neckY) * mm;
  return {
    W, H, mm, cx: W / 2, neckY,
    half: ((g.body[1] - g.body[0]) / 2) * W * mm,
    ref: g.ref || 'шва горловины',
    /* Верх с боковыми швами: для него правило «ниже середины — от низа», сдвиг вбок — от бокового шва */
    top: !!g.pit,
    zip: view === 'front' && ZIP_FRONT.includes(flat) ? 'молнии' : null,
    bottomMm: below(back?.bottom ?? g.bottom),
    hemMm: seam?.hemY != null ? (seam.hemY - neckY) * mm : below(back?.bottom ?? g.bottom),
    minTopMm: back?.top ? below(back.top) + 20 : 0,
    placketMm: view === 'front' && g.placket ? below(g.placket) : null,
    placketName: g.placketName,
    arm: view === 'front' && g.arm ? { A: [g.arm[0] * W, g.arm[1] * H], C: [g.cuff[0] * W, g.cuff[1] * H] } : null,
    sleeveW: g.sleeveW ?? 160,
    hemDeg: view === 'front' ? HEM_DEG[flat] ?? null : null,
    seam: seam?.d.length ? seam : null,
    /* Корпус между швами втачки: всё, что за ним, уходит под рукав */
    body: !back && g.pit ? [[g.arm[0], 0], [g.arm[0], g.pit - 0.04], [g.body[0], g.pit], [g.body[0], 1], [g.body[1], 1], [g.body[1], g.pit], [1 - g.arm[0], g.pit - 0.04], [1 - g.arm[0], 0]].map(([x, y]) => [x * W, y * H]) : null,
  };
}
function sleeveAxis(G, side) {
  const mir = ([x, y]) => [side > 0 ? G.W - x : x, y];
  const A = mir(G.arm.A);
  const C = mir(G.arm.C);
  const len = Math.hypot(C[0] - A[0], C[1] - A[1]);
  return { A, u: [(C[0] - A[0]) / len, (C[1] - A[1]) / len], lenMm: len * G.mm };
}

/* Зоны: x — смещение центра макета от центральной линии (мм, плюс — вправо на экране),
   y — от пунктирной строчки горловины (нет строчки — от шва) до верхнего края макета; у рукава y — от шва втачки вдоль рукава. */
/* Зоны — места справочника зон (data/constants.js) и «Стандарты Pinhead» вкладки «Дизайн»: размер — PRESET_WIDTH_MM
   из presetOps.ts, отступ от горловины — STANDARD_PLACEMENT. «Левая грудь» — стандарт в зоне «Грудь (перед)» */
const SP = R.STANDARD_PLACEMENT;
const ZONES = {
  front: [
    { id: 'chest', zid: 'front', name: 'Грудь (перед)', type: 'big', def: { x: 0, y: SP.chestBelowNecklineMm, w: 250 } },
    { id: 'lchest', zid: 'front', name: 'Левая грудь', type: 'small', def: { x: SP.leftChestFromCenterMm, y: SP.leftChestBelowNecklineMm, w: 90 } },
    { id: 'sleeve-r', zid: 'sleeve-r', name: 'Правый рукав', type: 'sleeve', side: -1, def: { x: 0, y: 40, w: 70 } },
    { id: 'sleeve-l', zid: 'sleeve-l', name: 'Левый рукав', type: 'sleeve', side: 1, def: { x: 0, y: 40, w: 70 } },
  ],
  back: [
    { id: 'back', zid: 'back', name: 'Спина', type: 'big', def: { x: 0, y: SP.backBelowNecklineMm, w: 300 } },
  ],
};
/* У штанов и шопперов те же места на рисунке называются по справочнику зон их категории */
const ZONE_OF_CAT = { pants: { front: ['pants-front', 'Штанина перед'], back: ['pants-back', 'Штанина зад'] }, accessories: { front: ['side-a', 'Сторона A'], back: ['side-b', 'Сторона B'] } };
const ZONE = (id) => [...ZONES.front, ...ZONES.back].find((z) => z.id === id);
const viewOf = (zoneId) => (ZONES.front.some((z) => z.id === zoneId) ? 'front' : 'back');
const zonesFor = (flat, view) => ZONES[view].filter((z) => (z.type !== 'sleeve' || geo(flat, view).arm) && (z.id !== 'lchest' || !['pants', 'shopper'].includes(kindOf(flat))));
/* Нанесения на местах, которых у модели нет (рукав у штанов, левая грудь у шоппера), снимаются: их не на чем рисовать.
   Возвращает снятые */
function dropForeignPrints(it) {
  if (!it.flat) return [];
  const ok = new Set(['front', 'back'].flatMap((v) => zonesFor(it.flat, v).map((z) => z.id)));
  const gone = it.prints.filter((p) => !ok.has(p.zone));
  it.prints = it.prints.filter((p) => ok.has(p.zone));
  return gone;
}
function zoneOf(it, zoneId) {
  const z = ZONE(zoneId);
  const alt = ZONE_OF_CAT[catOf(it)]?.[viewOf(zoneId)];
  return alt && z.type === 'big' ? { ...z, zid: alt[0], name: alt[1] } : z;
}
const zoneName = (it, zoneId) => zoneOf(it, zoneId).name;
const lowerFirst = (t) => t[0].toLowerCase() + t.slice(1);

/* Пределы техник — профили printMethods.ts: меньшая сторона от minMm, рамка maxW × maxH (черновые, «подтверждает технолог») */
/* Текстовый макет обрезан по краскам букв: рамка — ровно контур надписи, без полей сверху, снизу и по бокам.
   Меряем буквы тем же шрифтом, что рисует холст (Onest 800, .gsvg .lgt), на 100 px */
const INK_FONT = '800 100px Onest, system-ui, sans-serif';
const inkCache = new Map();
let inkCtx = null;
function textInk(text) {
  if (inkCache.has(text)) return inkCache.get(text);
  inkCtx ??= document.createElement('canvas').getContext('2d');
  inkCtx.font = INK_FONT;
  const m = inkCtx.measureText(text || ' ');
  const ink = { left: m.actualBoundingBoxLeft, w: Math.max(1, m.actualBoundingBoxLeft + m.actualBoundingBoxRight), asc: m.actualBoundingBoxAscent, h: Math.max(1, m.actualBoundingBoxAscent + m.actualBoundingBoxDescent), adv: m.width };
  if (document.fonts.check(INK_FONT)) inkCache.set(text, ink);
  return ink;
}
/* Шрифт подгрузился позже первого замера — перемерить и перерисовать */
document.fonts.load(INK_FONT).then(() => { inkCache.clear(); if (typeof routeKeep === 'function' && document.querySelector('.lgt')) routeKeep(); });
const arOf = (l) => (!l ? 2 : l.kind === 'img' ? l.ar || 1 : (({ w, h }) => Math.min(20, Math.max(0.3, w / h)))(textInk(l.text)));
const hOf = (p) => Math.round(p.w / arOf(p.logo));
function zoneMax(G, z) {
  if (z.type === 'big') return [Math.min(2 * (G.half - 25), 400), Math.min(G.bottomMm - Math.max(30, G.minTopMm) - 10, 460)];
  if (z.type === 'sleeve') {
    /* Принт на рукаве лежит параллельно низу рукава: ширина — поперёк рукава, высота — вдоль */
    return [G.sleeveW - 16, sleeveAxis(G, z.side).lenMm - 20];
  }
  return z.id === 'neck' ? [100, 60] : [120, 100];
}
function sizeLimit(it, p) {
  const z = ZONE(p.zone);
  const ar = arOf(p.logo);
  const [zw, zh] = zoneMax(geo(it.flat, viewOf(p.zone)), z);
  const { maxW: tw, maxH: th } = subbed(p) ? { maxW: Infinity, maxH: Infinity } : techOf(p.tech).size;
  return { tw, th, maxW: Math.max(30, Math.floor(Math.min(zw, tw, th * ar, zh * ar) / 10) * 10) };
}
/* Выход за рамку техники (printMethods.methodSizeIssue). Малый тираж шелкографии и вышивки — не ошибка нанесения,
   а пометка цены: её показывает карточка «Цена позиции» */
function printIssues(it, p) {
  const size = subbed(p) ? null : R.methodSizeIssue(p.tech, p.w, hOf(p));
  return size ? [`${size.text[0].toUpperCase()}${size.text.slice(1)}`] : [];
}
/* Мельче минимума техники: какая сторона мала и до какой ширины дорастить, чтобы меньшая сторона стала minMm.
   Минимум — PRINT_METHOD_PROFILES[техника].size.minMm (printMethods.ts, черновые цифры, подтверждает технолог) */
function minFix(p, tech) {
  const size = R.PRINT_METHOD_PROFILES[tech]?.size;
  const h = hOf(p);
  if (!size || Math.min(p.w, h) >= size.minMm) return null;
  const side = h <= p.w ? 'высота' : 'ширина';
  const w = h <= p.w ? Math.ceil(size.minMm * arOf(p.logo)) : size.minMm;
  return { side, now: Math.min(p.w, h), min: size.minMm, w };
}
/* Тексты пометок цены — как в screens/labels.ts (модуль тянет React, поэтому не в real.js) */
const ISSUE_LABELS = {
  emb_low_qty: 'Вышивка меньше 50 шт. — тариф согласовать отдельно',
  screen_low_qty: 'Шелкография — тираж от 50 шт. Меньший тираж согласуйте с производством',
  fabric_not_found: 'Ткань не найдена или без цены — выберите ткань из каталога',
  print_too_big: 'DTF: макет не помещается в плёнку 55 см — расчёт заблокирован',
};
/* Меньше 2 см от шва горловины не ставим: нужно ближе — пишут в комментарии к нанесению */
const NECK_MIN = 20;
const usesPlacket = (G, z, p) => z.id === 'chest' && G.placketMm != null && p.w > 100;
function clampPrint(it, p) {
  const z = ZONE(p.zone);
  const G = geo(it.flat, viewOf(p.zone));
  const ar = arOf(p.logo);
  const [zw, zh] = zoneMax(G, z);
  const lim = (v, a, b) => Math.min(Math.max(v, a), Math.max(a, b));
  p.w = Math.min(p.w, Math.floor(Math.min(zw, zh * ar)));
  const h = p.w / ar;
  /* Повёрнутый макет держим в границах по его рамке: верх и низ рамки отстоят от центра на hh */
  const dh = rotExt(p).hh - h / 2;
  /* Со швами втачки центр макета доходит до шва, а остальное уходит под рукав */
  const room = G.body ? G.half : G.half - 25;
  const edge = (w) => (G.body ? room : room - w / 2);
  if (z.type === 'sleeve') {
    const s = sleeveAxis(G, z.side);
    p.x = 0;
    p.y = lim(p.y, 10 + dh, s.lenMm - h - dh - 10);
    return p;
  }
  /* Центр макета — не дальше шва на высоте центра макета: шов изогнут, у подмышки корпус уже */
  const edgeAt = () => {
    const r = G.body && G.seam ? seamRoom(G.seam, G.cx, G.neckY + (p.y + h / 2) / G.mm) : null;
    return r != null ? Math.min(r * G.mm, room) : edge(p.w);
  };
  if (z.id === 'lchest') { p.y = lim(p.y, NECK_MIN + dh, 200); p.x = lim(p.x, 20 + rotExt(p).hw, edgeAt()); return p; }
  if (z.id === 'neck') { p.x = lim(p.x, p.w / 2 - 60, 60 - p.w / 2); p.y = lim(p.y, 10, 90); return p; }
  const top = Math.max(NECK_MIN, G.minTopMm, usesPlacket(G, z, p) ? G.placketMm + 15 : 0);
  p.y = lim(p.y, top + dh, G.bottomMm - h - dh - 10);
  p.x = lim(p.x, -edgeAt(), edgeAt());
  return p;
}
/* Отступы для цеха — до края макета, не до его центра. По вертикали — от шва горловины (меньше 20 мм — в комментарии);
   у верха с боковыми швами макет ниже середины изделия меряется от низа. По ширине: сдвинутый вбок — от бокового шва,
   на полочке с молнией — от молнии. Рукав — от края рукава до нижнего края макета */
/* Габарит повёрнутого макета: центр по высоте и половины ширины и высоты рамки, описанной вокруг него */
function rotExt(p) {
  const h = hOf(p);
  const a = ((p.rot || 0) * Math.PI) / 180;
  const [c, s] = [Math.abs(Math.cos(a)), Math.abs(Math.sin(a))];
  return { cy: p.y + h / 2, hw: (p.w * c + h * s) / 2, hh: (p.w * s + h * c) / 2 };
}
const seamRoomMm = (G, p) => {
  const r = G.seam ? seamRoom(G.seam, G.cx, G.neckY + (p.y + hOf(p) / 2) / G.mm) : null;
  return r != null ? Math.min(r * G.mm, G.half) : G.half;
};
function offsets(G, z, p) {
  const { cy, hh } = rotExt(p);
  const [top, bottom] = [cy - hh, cy + hh];
  if (z.type === 'sleeve') return { v: { from: 'cuff', name: 'от края рукава', mm: Math.round(sleeveAxis(G, z.side).lenMm - bottom) }, h: null };
  const low = G.top && z.type === 'big' && cy > G.hemMm / 2;
  const v = usesPlacket(G, z, p) ? { from: 'placket', name: `от ${G.placketName}`, mm: Math.round(top - G.placketMm) }
    : low ? { from: 'hem', name: 'от низа изделия', mm: Math.round(G.hemMm - bottom) }
    : { from: 'neck', name: `от ${G.ref}`, mm: Math.round(top) };
  return { v, h: sideOffset(G, z, p) };
}
function sideOffset(G, z, p) {
  const side = Math.sign(Math.round(p.x));
  const { hw } = rotExt(p);
  const inner = Math.round(Math.abs(p.x) - hw);
  if (G.zip && side) return { from: 'zip', name: `от ${G.zip}`, over: 'молнию', mm: inner, side };
  if (z.id === 'lchest') return { from: 'center', name: 'от центра', over: 'центр', mm: Math.round(p.x - hw), side: 1 };
  if (!side) return { from: 'mid', name: 'по центру', mm: 0, side };
  if (G.top) return { from: 'side', name: `от бокового шва ${side > 0 ? 'справа' : 'слева'}`, over: 'боковой шов', mm: Math.round(seamRoomMm(G, p) - Math.abs(p.x) - hw), side };
  return { from: 'shift', name: `центр смещён ${side > 0 ? 'вправо' : 'влево'}`, mm: Math.abs(Math.round(p.x)), side };
}
/* Отступ одной строкой: «40 мм от бокового шва справа», «по центру», «заходит за молнию на 10 мм» */
const offText = (o) => (o.from === 'mid' ? 'по центру' : o.from === 'shift' ? `центр смещён на ${o.mm} мм ${o.side > 0 ? 'вправо' : 'влево'}` : o.mm < 0 ? `заходит за ${o.over} на ${-o.mm} мм` : `${o.mm} мм ${o.name}`);
function placeText(it, p) {
  const { v, h } = offsets(geo(it.flat, viewOf(p.zone)), ZONE(p.zone), p);
  return `отступ ${v.mm} мм ${v.name}${h ? `, ${offText(h)}` : ''}${p.rot ? `, поворот ${Math.round(p.rot)}°` : ''}${p.flip ? `, отражён ${p.flip === 'h' ? 'по горизонтали' : 'по вертикали'}` : ''}`;
}
const STATUS = {
  draft: { name: 'Черновик', cls: '', group: 'Черновики' },
  ready: { name: 'К запуску', cls: 'violet', group: 'К запуску' },
  production: { name: 'В производстве', cls: 'info', group: 'В производстве' },
  done: { name: 'Сдан', cls: 'ok', group: 'Сданы' },
};
/* Доли предоплаты 30, 50 и 70 % и постоплата отдельной категорией — она не требует
   разрешения руководителя на каждый заказ. share — доля к оплате до запуска */
const PAY = {
  none: { name: 'Не оплачен', cls: 'warn', short: 'Нет' },
  post: { name: 'Постоплата', cls: 'info', short: 'Пост' },
  p30: { name: 'Предоплата 30%', cls: 'info', short: '30%', share: 0.3 },
  prepay: { name: 'Предоплата 50%', cls: 'info', short: '50%', share: 0.5 },
  p70: { name: 'Предоплата 70%', cls: 'info', short: '70%', share: 0.7 },
  full: { name: 'Оплачен', cls: 'ok', short: '100%', share: 1 },
};

/* ── Данные ─────────────────────────────────────────────────────────── */
const KEY = 'pinhead-proto-v3'; // v3 — заказы из фикстур образцов ТЗ
let uid = 100;
const mkItem = (o = {}) => ({ key: `i${uid++}`, sku: null, flat: null, tier: null, fabric: null, color: null, sizes: {}, prints: [], extras: [], labels: [], pack: 'none', looks: [], notes: '', ...o });
const txt = (t, color) => ({ kind: 'text', text: t, color });

/* Заказы — по фикстурам образцов ТЗ (pinhead-react/src/orderstudio/fixtures): клиенты, модели, цвета, сетки, техники,
   размеры нанесений и бирки. В фикстурах коды моделей и тканей условные — здесь ближайшие из каталога (сопоставление ниже).
   Статусы, оплата и сроки — примеры прототипа: в фикстурах их нет. Контактов клиентов в фикстурах нет — поля пустые. */
function seed() {
  const today = new Date();
  const day = (n) => { const d = new Date(today); d.setDate(d.getDate() + n); return isoDay(d); };
  const o = (num, mgr, status, company, due, pay, items, extra = {}) => ({
    id: String(num), num: `PH-${num}`, mgr, status, pay, items,
    client: { company, inn: '', contact: '', phone: '', email: '' },
    delivery: { method: 'pickup', address: '', due },
    notes: '', updated: Date.now() - (9000 - num) * 3.6e6, ...extra,
  });
  return {
    view: 'board',
    orders: [
      /* 68180 «АО НАВИС»: tee-freefit → T-004, кулирка 180 Медас; свитшот → SW-001, футер 350 ТД Коттон (в фикстуре cottonprom-futer-3n-350);
         поло → PL-001, пике 215 ТД Коттон (в фикстуре 220). Размер 5XL (2 шт) не вошёл: в сетке размеров каталога до 3XL */
      o(6818, 'a', 'draft', 'АО «НАВИС»', day(14), 'none', [
        mkItem({ sku: 'T-004', flat: 'tshirt-freefit', fabric: 'medas-kulirnaya-100-180', color: '40-01', sizes: { S: 10, M: 30, L: 30, XL: 20, '2XL': 8 }, pack: 'zip', prints: [{ zone: 'chest', tech: 'embroidery', w: 80, logo: txt('НАВИС', '#F7F7F5') }], labels: [{ type: 'composition', variant: 'my-logo' }] }),
        mkItem({ sku: 'T-004', flat: 'tshirt-freefit', fabric: 'medas-kulirnaya-100-180', color: '01-01', sizes: { S: 5, M: 15, L: 15, XL: 5 }, pack: 'zip', prints: [{ zone: 'chest', tech: 'embroidery', w: 80, logo: txt('НАВИС', '#1F2A44') }], labels: [{ type: 'composition', variant: 'my-logo' }] }),
        mkItem({ sku: 'SW-001', flat: 'sweatshirt-classic', fabric: 'cotton-futher-petlya-70-350', color: '5068', sizes: { S: 10, M: 20, L: 20, XL: 10 }, pack: 'zip', prints: [{ zone: 'chest', tech: 'embroidery', w: 80, logo: txt('НАВИС', '#F7F7F5') }], labels: [{ type: 'size' }] }),
        mkItem({ sku: 'PL-001', flat: 'polo-regular', fabric: 'cotton-pike-100-215', color: '5001', sizes: { M: 10, L: 10, XL: 5, '2XL': 5 }, pack: 'bopp', prints: [{ zone: 'lchest', tech: 'embroidery', w: 60, logo: txt('НАВИС', '#1F2A44') }] }),
      ]),
      /* 63886 «Эквилент Олд Мани»: tee-oversize → T-005; кулирка 240 в каталоге нет — ближайшая 250 Медас.
         Обработки neck-tape в каталоге нет — не перенесена */
      o(6388, 'a', 'ready', 'ООО «Эквилент»', day(9), 'prepay', [
        mkItem({ sku: 'T-005', flat: 'tshirt-oversize', fabric: 'medas-kulirnaya-100-250', color: '40-01', sizes: { XS: 5, S: 15, M: 25, L: 25, XL: 10 }, pack: 'bopp', prints: [{ zone: 'chest', tech: 'embroidery', w: 90, logo: txt('OLD MONEY', '#E9DFC9') }], labels: [{ type: 'brand', mat: 'jacquard' }, { type: 'size' }, { type: 'composition', variant: 'standard' }] }),
        mkItem({ sku: 'T-005', flat: 'tshirt-oversize', fabric: 'medas-kulirnaya-100-250', color: '01-02', sizes: { S: 10, M: 20, L: 15 }, pack: 'bopp', prints: [{ zone: 'chest', tech: 'embroidery', w: 90, logo: txt('OLD MONEY', '#3C3F45') }], labels: [{ type: 'brand', mat: 'jacquard' }, { type: 'size' }, { type: 'composition', variant: 'standard' }] }),
      ], { sentAt: Date.now() - 864e5 }),
      /* 67108 «Фертоинг» (образец, 2 шт): tee-regular → T-003, кулирка 180 Медас. Из шести нанесений фикстуры — три
         по разным зонам; DTF и DTG на спине поверх шелкографии и эмбоссинг у подрядчика в прототипе не показаны */
      o(6710, 'k', 'production', 'Фертоинг', day(5), 'full', [
        mkItem({ sku: 'T-003', flat: 'tshirt-regular', fabric: 'medas-kulirnaya-100-180', color: '40-01', sizes: { M: 1, L: 1 }, extras: ['Отстрочка по горловине'], prints: [{ zone: 'chest', tech: 'dtf', w: 250, logo: txt('FERTOING', '#F7F7F5') }, { zone: 'back', tech: 'silkscreen', w: 300, logo: txt('FERTOING', '#F7F7F5') }, { zone: 'sleeve-l', tech: 'embroidery', w: 60, logo: txt('F', '#F7F7F5') }] }),
      ], { sentAt: Date.now() - 4 * 864e5 }),
    ],
  };
}

/* Роли прототипа — зеркало прав раздела: продавец видит своё, руководство — всё, МС — с этапа «К запуску» */
/* Имена — только известные: директор Pinhead — Илья. Кто из команды продавец, МС и руководитель продаж, не задано — показаны должностью */
const USERS = { a: 'Менеджер 1', k: 'Менеджер 2', p: 'Менеджер 3', m: 'МС', v: 'Руководитель продаж', s: 'Илья' };
/* Почта под именем в профиле — шаблонные адреса до входа в систему по почте; настоящие придут из профиля */
const EMAILS = { a: 'manager1@pnhd.ru', k: 'manager2@pnhd.ru', p: 'manager3@pnhd.ru', m: 'ms@pnhd.ru', v: 'rop@pnhd.ru', s: 'director@pnhd.ru' };
const SELLERS = ['a', 'k', 'p'];
const ROLES = {
  seller: { me: 'a', name: 'Менеджер продаж', title: 'Мои заказы', sees: 'Видит только свои заказы. Заводит заказ, заполняет и отправляет в работу.' },
  ms: { me: 'm', name: 'Менеджер сопровождения', title: 'Заказы в работе', sees: 'Видит заказы всех менеджеров с этапа «К запуску», черновики — нет. Запускает в производство, возвращает менеджеру, отмечает сданным.' },
  rop: { me: 'v', name: 'Руководитель отдела продаж', short: 'Руководитель продаж', title: 'Заказы отдела', sees: 'Видит все заказы отдела с менеджерами. Правит черновики и отправляет в работу. В производство не запускает.' },
  director: { me: 's', name: 'Директор', title: 'Все заказы', sees: 'Видит все заказы и делает всё: правит, отправляет, запускает, возвращает, сдаёт. У администратора те же права.' },
};
const SEED_MGR = { 6710: 'k' };
/* Ход производства на карточке: цеха ERP (erp/data/departments.ts) по порядку потока; номер текущего — пример */
const SHOPS = ['supply', 'cutting', 'silkscreen', 'sewing', 'vto', 'qc', 'warehouse_fg'].map((c) => R.DEPT_SHORT_NAMES[c] ?? R.DEPARTMENTS.find((d) => d.code === c).name);
const SEED_SHOP = { 6710: 2 };
/* Сохранение из ранней версии прототипа может не знать новых полей: без них падает первый же рендер, и перезагрузка
   не спасает — недостающее дополняется пустым */
const norm = (s) => {
  s.orders.forEach((o) => {
    if (!USERS[o.mgr]) o.mgr = SEED_MGR[o.id] || 'a';
    if (o.status === 'production' && !SHOPS[o.shop]) o.shop = SEED_SHOP[o.id] || 0;
    o.items ??= [];
    o.client = { company: '', inn: '', contact: '', phone: '', email: '', ...o.client };
    o.delivery = { method: 'pickup', address: '', due: '', ...o.delivery };
    o.items.forEach((it) => {
      it.sizes ??= {}; it.prints ??= []; it.extras ??= []; it.labels ??= [];
      /* Навесная бирка раньше была обработкой «hang-tag» — переносим в бирки, чтобы цена не потерялась */
      if (it.extras.includes('hang-tag')) {
        it.extras = it.extras.filter((c) => c !== 'hang-tag');
        if (!it.labels.some((l) => l.type === 'hangtag')) it.labels.push({ type: 'hangtag' });
      }
      /* Обработки теперь из калькулятора по изделию: коды прежнего справочника не узнаются — снимаем */
      it.extras = it.extras.filter((c) => extrasFor(it).some((e) => e.code === c));
      if (!Array.isArray(it.looks)) it.looks = [];
      /* Бирка по уходу — это составник; прежняя брендовая бирка (стандартная, своя) и «дополнительная» — без вида, снимаем */
      it.labels = it.labels.map((l) => (l.type === 'care' ? { type: 'composition' } : l))
        .filter((l, i, a) => !['extra'].includes(l.type) && !(l.type === 'brand' && !l.mat) && a.findIndex((x) => x.type === l.type) === i);
      it.pack ??= 'none';
      /* Черновики, где олимпийка успела получить силуэт зип-худи */
      if (it.sku === 'OL-001') it.flat = flatOfSku(skuOf(it.sku));
    });
  });
  return s;
};
let S;
/* Картинки макетов — в IndexedDB (как в конструкторе Pinhead Studio): в localStorage (≈5 млн символов на сайт)
   крупные картинки не помещаются. В заказе — ссылка img:<ключ>; одна картинка хранится один раз, дубли слоёв и
   копии на другие места ссылаются на неё. Заказ читается из localStorage сразу, картинки подставляются до первой
   отрисовки (hydrateImages). Храним строку data:URL — её принимают все браузеры, в отличие от Blob в части Safari */
const IMG_KEY = 'pinhead-proto-img';
const imgId = (src) => { let h = 0; for (let n = 0; n < src.length; n += 7) h = (h * 31 + src.charCodeAt(n)) | 0; return `${src.length.toString(36)}${(h >>> 0).toString(36)}`; };
const isImgLogo = (v) => v && typeof v === 'object' && v.kind === 'img' && typeof v.src === 'string';
const idbReq = (r) => new Promise((ok, bad) => { r.onsuccess = () => ok(r.result); r.onerror = () => bad(r.error); });
let idbOpen = null;
const idb = () => idbOpen ??= new Promise((ok, bad) => {
  const r = indexedDB.open('pinhead-proto', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('img');
  r.onsuccess = () => ok(r.result);
  r.onerror = () => bad(r.error);
});
async function idbTx(mode, run) {
  const tx = (await idb()).transaction('img', mode);
  const out = run(tx.objectStore('img'));
  await new Promise((ok, bad) => { tx.oncomplete = ok; tx.onerror = () => bad(tx.error); tx.onabort = () => bad(tx.error); });
  return out;
}
/* Ключи картинок, которые уже лежат в IndexedDB: сохранение дописывает только новые */
const imgStored = new Set();
/* Картинки позиции: макеты нанесений, фото шнура, макет бирки, макет упаковки */
const itemImgs = (it) => [...(it.prints || []).map((p) => p.logo), it.customPic, it.laceImg, it.packArt, ...(it.labels || []).map((l) => l.img)].filter(isImgLogo);
const allImgs = () => S.orders.flatMap((o) => (o.items || []).flatMap(itemImgs));
async function hydrateImages() {
  try {
    const old = JSON.parse(localStorage.getItem(IMG_KEY) || 'null');
    if (old) {
      await idbTx('readwrite', (st) => Object.entries(old).forEach(([k, v]) => st.put(v, k)));
      localStorage.removeItem(IMG_KEY);
    }
    const [ks, vs] = await idbTx('readonly', (st) => Promise.all([idbReq(st.getAllKeys()), idbReq(st.getAll())]));
    const imgs = Object.fromEntries(ks.map((k, n) => [k, vs[n]]));
    Object.keys(imgs).forEach((k) => imgStored.add(k));
    /* Картинки нет в хранилище — ключ остаётся в pending: сохранение не затрёт ссылку, а чек-лист покажет макет
       незагруженным (hasArt) */
    allImgs().forEach((v) => { const src = imgPending.has(v) && imgs[imgPending.get(v)]; if (src) { v.src = src; imgPending.delete(v); } });
  } catch { toast('Картинки макетов не загрузились: браузер не дал хранилище'); }
}
/* До подстановки картинок src пуст, ключ — в pending: ранняя отрисовка (например, после загрузки шрифтов)
   не должна просить у браузера адрес img:… */
const imgPending = new WeakMap();
/* Макет есть, только если у картинки есть содержимое: пропавшая из хранилища — всё равно что не загружена */
const hasArt = (p) => !!p.logo && !(isImgLogo(p.logo) && !p.logo.src);
function readState() {
  const raw = JSON.parse(localStorage.getItem(KEY));
  raw?.orders.forEach((o) => o.items?.forEach((it) => itemImgs(it).forEach((v) => {
    if (v.src.startsWith('img:')) { imgPending.set(v, v.src.slice(4)); v.src = ''; }
  })));
  return raw;
}
try { S = norm(readState() || seed()); } catch { S = norm(seed()); }
/* Тримминг картинки: обрезаем пустые поля по краю — прозрачные пиксели, а у картинки без прозрачности — фон,
   если все четыре угла одного цвета. Сам файл не меняется: храним рамку обрезки долями (crop) и пропорцию
   обрезанного (ar); холст показывает только эту рамку. Векторный SVG остаётся вектором */
const TRIM_SIDE = 800;
function trimImage(img) {
  const nw = img.naturalWidth || 300;
  const nh = img.naturalHeight || 300;
  const full = { ar: nw / nh, crop: null };
  const k = Math.min(1, TRIM_SIDE / Math.max(nw, nh));
  const w = Math.max(1, Math.round(nw * k));
  const h = Math.max(1, Math.round(nh * k));
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, w, h);
  let d;
  try { d = ctx.getImageData(0, 0, w, h).data; } catch { return full; }
  const px = (x, y) => d.subarray((y * w + x) * 4, (y * w + x) * 4 + 4);
  const corners = [px(0, 0), px(w - 1, 0), px(0, h - 1), px(w - 1, h - 1)];
  const near = (a, b2) => Math.abs(a[0] - b2[0]) + Math.abs(a[1] - b2[1]) + Math.abs(a[2] - b2[2]) < 30;
  const clear = corners.some((q) => q[3] < 250);
  const bg = !clear && corners.every((q) => near(q, corners[0])) ? [...corners[0]] : null;
  if (!clear && !bg) return full;
  const empty = (q) => (clear ? q[3] < 10 : near(q, bg));
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (empty(px(x, y))) continue;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  if (x1 < 0) return full;
  const crop = [x0 / w, y0 / h, (x1 + 1 - x0) / w, (y1 + 1 - y0) / h];
  if (crop[2] > 0.995 && crop[3] > 0.995) return full;
  return { ar: (crop[2] * nw) / (crop[3] * nh), crop };
}
/* Картинка с обрезкой: внутренний svg смотрит только на рамку crop; картинка растянута на единичный квадрат,
   внешний масштаб возвращает ей родные пропорции */
const imgCropped = (l, b) => (l.crop
  ? `<svg x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" viewBox="${l.crop.join(' ')}" preserveAspectRatio="none"><image href="${l.src}" width="1" height="1" preserveAspectRatio="none"/></svg>`
  : `<image href="${l.src}" x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" preserveAspectRatio="xMidYMid meet"/>`);
/* Уже загруженные раньше картинки — обрезать один раз при открытии прототипа */
function trimStored() {
  const all = S.orders.flatMap((o) => (o.items || []).flatMap((it) => (it.prints || []).map((p) => ({ o, it, p }))));
  const todo = all.filter(({ p }) => p.logo?.kind === 'img' && !('crop' in p.logo));
  if (!todo.length) return;
  Promise.all(todo.map(({ it, p }) => new Promise((done) => {
    const img = new Image();
    img.onload = () => { Object.assign(p.logo, trimImage(img)); clampPrint(it, p); done(); };
    img.onerror = () => { p.logo.crop = null; done(); };
    img.src = p.logo.src;
  }))).then(() => { save(); if (typeof routeKeep === 'function') routeKeep(); });
}
/* По умолчанию — роль Ильи (директор): прототип показывают ему; другую роль выбирают в меню */
const role = () => (ROLES[S.role] ? S.role : 'director');
const me = () => ROLES[role()].me;
const isLead = () => role() === 'rop' || role() === 'director';
const canLaunch = () => role() === 'ms' || role() === 'director';
const canSee = (o) => isLead() || (role() === 'seller' ? o.mgr === me() : o.status !== 'draft');
const canEdit = (o) => o.status === 'draft' && (isLead() || (role() === 'seller' && o.mgr === me()));
const av = (u, cls = '') => `<i class="av ${cls}" data-u="${u}" aria-hidden="true">${USERS[u][0]}</i>`;
uid = Math.max(uid, ...S.orders.flatMap((o) => o.items.map((i) => Number(i.key.slice(1)) + 1)));
/* Заказ без изделий не открывается: такие сохранения остались от прежней ошибки удаления */
S.orders.forEach((o) => { if (!o.items.length) o.items.push(mkItem()); });
function save() {
  const imgs = {};
  const json = JSON.stringify(S, (k, v) => {
    if (!isImgLogo(v)) return v;
    if (!v.src) { const id = imgPending.get(v); if (id) imgs[id] = null; return id ? { ...v, src: `img:${id}` } : v; }
    const id = imgId(v.src);
    imgs[id] = v.src;
    return { ...v, src: `img:${id}` };
  });
  try { localStorage.setItem(KEY, json); } catch { toast('Не хватило места в браузере'); return; }
  /* Ничьи картинки не удаляем: заказ в localStorage могут вернуть из копии (откат, тесты), и ссылка оживёт.
     Дубли одной картинки и так хранятся одним экземпляром, а IndexedDB рассчитан на сотни мегабайт */
  const add = Object.keys(imgs).filter((k) => imgs[k] && !imgStored.has(k));
  if (!add.length) return;
  add.forEach((k) => imgStored.add(k));
  idbTx('readwrite', (st) => { add.forEach((k) => st.put(imgs[k], k)); })
    .catch(() => { add.forEach((k) => imgStored.delete(k)); toast('Картинка не сохранилась в браузере — после перезагрузки её не будет'); });
}

/* ── Расчёты ───────────────────────────────────────────────────────── */
const qtyOf = (it) => Object.values(it.sizes).reduce((a, n) => a + (Number(n) || 0), 0);
const qtyOrder = (o) => o.items.reduce((a, it) => a + qtyOf(it), 0);
const round5 = (n) => Math.round(n / 5) * 5;
const tierIdx = (q) => MARKUP_TIERS.reduce((a, t, i) => (q >= t ? i : a), 0);
/* Позиция прототипа → позиция Order v4 (factory.ts) для боевой формулы priceItem */
const PRICE_CAT = {
  skuCatalog: SKUS, fabricsCatalog: FABRICS, trimCatalog: R.TRIM_CATALOG_DEFAULT,
  usdRate: R.DEFAULT_USD_RATE, zonesCatalog: R.ZONES_CATALOG_DEFAULT,
};
const TEXTILE_CAT = { suppliers: R.SUPPLIERS_SEED, fabricsCatalog: FABRICS };
/* Цвета и эффект меняют цену: цвета — у шелкографии и флекса, эффект — только у шелкографии */
const MAX_COLORS = { silkscreen: 8, heat_transfer: 3 };
const colorsOf = (p) => (MAX_COLORS[p.tech] ? Math.min(p.colors || 1, MAX_COLORS[p.tech]) : 1);
const fxOf = (p) => (p.tech === 'silkscreen' && p.fx !== 'none' && p.fx || '');
const fxName = (f) => (f.key === 'none' ? 'Без эффекта' : f.label);
const pantoneCount = (p) => (p.pantone || '').split(/[,;\n]+/).filter((x) => x.trim()).length;
/* Выпадающий список: своя стрелка Lucide вместо системной */
const selectBox = (attrs, options) => `<span class="selbox"><select class="input" ${attrs}>${options}</select>${I.chev}</span>`;
function salesItem(it, atQty) {
  const color = colorName(it);
  const textile = R.textileOfColor(color, TEXTILE_CAT, it.fabric ?? '');
  return R.newSalesItem({
    kind: 'sku', sku_code: it.sku, fabric_code: it.fabric ?? '', extras: it.extras, packaging: it.pack,
    size_grid: { sizes: SIZES, rows: [{ color, sizes: atQty ? { M: atQty } : it.sizes }] },
    prints: it.prints.map((p) => R.newSalesPrint({ method: p.tech, zone: zoneName(it, p.zone), zone_id: zoneOf(it, p.zone).zid, width_mm: p.w, height_mm: hOf(p), textile, colors: colorsOf(p), special: fxOf(p) })),
    labels: it.labels.map(toSalesLabel),
  });
}
/* Разбор цены позиции; `atQty` — посчитать для другого тиража (шкала «от 200 шт — …») */
function priceOf(it, atQty) {
  if (!it.sku || it.fabric == null || it.color == null || !qtyOf(it)) return null;
  /* Обработки и брендовая бирка — свои у позиции: справочники для формулы собираются на позицию */
  const works = extrasFor(it);
  const cat = { ...PRICE_CAT, extrasCatalog: works.map((e) => (isHardwareExtra(e.code) ? { ...e, price: 0 } : e)), labelLibrary: libFor(it) };
  /* Большие размеры берут больше ткани: средняя надбавка на штуку позиции идёт в норму расхода модели */
  const q = atQty || qtyOf(it);
  const bigM = atQty ? 0 : Object.entries(BIG_SIZE_M).reduce((a, [sz, m]) => a + (it.sizes[sz] || 0) * m, 0) / q;
  const skus = bigM ? SKUS.map((s) => (s.code === it.sku ? { ...s, mainFabricUsage: (s.mainFabricUsage || 0) + bigM } : s)) : SKUS;
  /* Без округления: фурнитуру и «Доп» вышивки добавляем сами, потом — вверх до 5 ₽, как в бою */
  const rules = R.DEFAULT_PRICE_RULES;
  const pr = R.priceItem(salesItem(it, atQty), PRICES, { ...cat, skuCatalog: skus }, { ...rules, roundTo: 0.01 }, 0, 'none');
  if (!pr) return pr;
  const hw = works.filter((e) => isHardwareExtra(e.code) && it.extras.includes(e.code)).reduce((a, e) => a + hwPrice(e), 0);
  const prints = pr.prints.map((x, i) => {
    const p = it.prints[i];
    /* Вышивку позиции считаем формулой листа, а не боевой: нанесение в позиции — «на готовом» */
    if (x.method !== 'embroidery' || !p) return x;
    return { ...x, unit: embUnit({ width_mm: p.w, height_mm: hOf(p), mode: 'garment' }, p.embDop), tech: { kind: 'emb', stitches: Math.round(embStitches(p.w, hOf(p))) } };
  });
  const embAdj = prints.reduce((a, x, i) => a + (x.unit - pr.prints[i].unit) * x.qty, 0) / q;
  if (!pr.unit) return { ...pr, prints };
  const unit = Math.ceil((pr.unit + hw + embAdj) / rules.roundTo - 1e-9) * rules.roundTo;
  return { ...pr, prints, big_m: bigM, ...(hw ? { hw_unit: hw } : {}), calc_unit: unit, unit, total: Math.round(unit * q) };
}
const unitOf = (it, atQty) => priceOf(it, atQty)?.unit || null;
const totalOf = (it) => priceOf(it)?.total ?? 0;
const totalOrder = (o) => o.items.reduce((a, it) => a + totalOf(it), 0);
const steps = (it) => [
  { id: 'model', name: 'Модель', ok: !!it.flat && (it.mode !== 'custom' || !!it.customPic) },
  { id: 'fabric', name: 'Ткань и цвет', short: 'Ткань', ok: it.fabric != null && it.color != null && !colorIssue(it) },
  { id: 'sizes', name: 'Размеры и тираж', short: 'Размеры', ok: qtyOf(it) > 0 },
];
const itemReady = (it) => steps(it).every((s) => s.ok);
function checklist(o) {
  const c = o.client;
  const list = o.items.map((it, n) => ({ ok: itemReady(it), text: `Изделие ${n + 1}${it.sku ? ` — ${modelName(it)}` : ''} заполнено`, go: `#/o/${o.id}/item?item=${it.key}` }));
  const noLogo = o.items.find((it) => it.prints.some((p) => !hasArt(p)));
  list.push({ ok: !noLogo, text: 'Макеты загружены для всех нанесений', go: noLogo ? `#/o/${o.id}/item?item=${noLogo.key}&p=${noLogo.prints.findIndex((p) => !hasArt(p))}` : `#/o/${o.id}/item` });
  const bad = o.items.flatMap((it) => it.prints.map((p, i) => ({ it, i, issues: printIssues(it, p) }))).filter((x) => x.issues.length);
  list.push({ ok: !bad.length, text: bad.length ? `Размер и тираж нанесений: ${bad.length}&nbsp;${plural(bad.length, 'нарушение', 'нарушения', 'нарушений')}` : 'Нанесения в пределах техники', detail: bad[0]?.issues[0], go: bad.length ? `#/o/${o.id}/item?item=${bad[0].it.key}&p=${bad[0].i}` : `#/o/${o.id}/item` });
  /* Упаковка и кастомная бирка — только у тех, кто их выбрал */
  const noPack = o.items.find((it) => !packReady(it));
  if (o.items.some((it) => ['zip-print', 'other'].includes(it.pack))) list.push({ ok: !noPack, text: noPack ? (noPack.pack === 'other' ? 'Кастомная упаковка: нужно описание' : 'Брендированный ЗИП пакет: размер и макет') : 'Упаковка описана', go: `#/o/${o.id}/item${noPack ? `?item=${noPack.key}` : ''}` });
  const noPrice = o.items.find((it) => it.labels.some((l) => l.type === 'brand' && l.mat === 'custom' && brandPrice(l) == null));
  if (o.items.some((it) => it.labels.some((l) => l.type === 'brand' && l.mat === 'custom'))) list.push({ ok: !noPrice, text: noPrice ? 'Кастомная бирка: нужна цена' : 'Цена кастомной бирки указана', go: `#/o/${o.id}/item${noPrice ? `?item=${noPrice.key}` : ''}` });
  const miss = clientIssues(o);
  list.push({ ok: !['company', 'contact', 'phone', 'email', 'inn'].some((k) => miss.includes(k)), text: 'Клиент: компания, контакт, телефон, почта и ИНН', go: `#/o/${o.id}/client` });
  list.push({ ok: !['due', 'address', 'notes'].some((k) => miss.includes(k)), text: 'Срок сдачи, адрес и комментарий к заказу', go: `#/o/${o.id}/client` });
  list.push({ ok: o.pay !== 'none', text: 'Оплата отмечена', go: '#pay' });
  return list;
}
const rub = (n) => `${Math.round(n).toLocaleString('ru-RU')} ₽`;
/* Дата срока — день без времени: «2026-12-25» как полночь по UTC западнее Гринвича показала бы 24-е, а toISOString
   после полуночи по Москве дал бы вчерашний день. Считаем и пишем в местном времени */
function isoDay(d) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
const parseDay = (s) => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };
const dateRu = (s) => (s ? parseDay(s).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' }) : '—');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const initials = (s) => (s || 'Логотип').replace(/[«»"]/g, '').split(/\s+/).filter((w) => w.length > 2).slice(-1)[0]?.toUpperCase().slice(0, 10) || 'LOGO';

/* ── Иконки ─────────────────────────────────────────────────────────── */
/* Один набор на весь интерфейс — Lucide (lucide.dev, лицензия ISC): сетка 24, без заливки, currentColor, скруглённые
   концы и углы. Формы ERP (src/erp/components/icons.js) заменены по решению владельца 13.12: рисунки ERP слабее.
   Толщину и размер задаёт CSS (.ic: --icon-stroke и non-scaling-stroke, поэтому линия одна при любом размере).
   Рисунки холста (.gsvg) — не отсюда */
const IC = {
  /* навигация и шапка */
  sidebar: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/>',
  orders: '<rect width="8" height="4" x="8" y="2" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M12 11h4"/><path d="M12 16h4"/><path d="M8 11h.01"/><path d="M8 16h.01"/>',
  play: '<path d="M6 3l14 9-14 9z"/>',
  calculator: '<rect width="16" height="20" x="4" y="2" rx="2"/><path d="M8 6h8"/><path d="M16 14v4"/><path d="M16 10h.01"/><path d="M12 10h.01"/><path d="M8 10h.01"/><path d="M12 14h.01"/><path d="M8 14h.01"/><path d="M12 18h.01"/><path d="M8 18h.01"/>',
  shirt: '<path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z"/>',
  box: '<path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z"/><path d="M12 22V12"/><path d="m3.3 7 7.703 4.734a2 2 0 0 0 1.994 0L20.7 7"/><path d="m7.5 4.27 9 5.15"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  power: '<path d="M12 2v10"/><path d="M18.4 6.6a9 9 0 1 1-12.77.04"/>',
  menu: '<path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h16"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  filter: '<path d="M3 6h18"/><path d="M7 12h10"/><path d="M10 18h4"/>',
  board: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M8 7v7"/><path d="M12 7v4"/><path d="M16 7v9"/>',
  list: '<path d="M3 6h.01"/><path d="M3 12h.01"/><path d="M3 18h.01"/><path d="M8 6h13"/><path d="M8 12h13"/><path d="M8 18h13"/>',
  more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  /* действия */
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  minus: '<path d="M5 12h14"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  pencil: '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/>',
  copy: '<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/><path d="M15 12v6"/><path d="M12 15h6"/>',
  trash: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
  refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M17 8l-5-5-5 5"/><path d="M12 3v12"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M7 10l5 5 5-5"/><path d="M12 15V3"/>',
  file: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
  eye: '<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"/><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/><path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/><path d="m2 2 20 20"/>',
  help: '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
  grip: '<circle cx="9" cy="5" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="19" r="1"/>',
  /* стрелки и шевроны */
  chevronDown: '<path d="m6 9 6 6 6-6"/>',
  chevronRight: '<path d="m9 18 6-6-6-6"/>',
  chevronsUpDown: '<path d="m7 15 5 5 5-5"/><path d="m7 9 5-5 5 5"/>',
  arrowLeft: '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
  arrowRight: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  arrowUp: '<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>',
  arrowDown: '<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>',
  /* шапки плиток и разделов */
  user: '<circle cx="12" cy="7" r="4"/><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/>',
  calendar: '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>',
  truck: '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
  comment: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
  swatch: '<circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/>',
  ruler: '<path d="M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.41 2.41 0 0 1 0-3.4l2.6-2.6a2.41 2.41 0 0 1 3.4 0Z"/><path d="m14.5 12.5 2-2"/><path d="m11.5 9.5 2-2"/><path d="m8.5 6.5 2-2"/><path d="m17.5 15.5 2-2"/>',
  printer: '<path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6"/><rect x="6" y="14" width="12" height="8" rx="1"/>',
  scissors: '<circle cx="6" cy="6" r="3"/><path d="M8.12 8.12 12 12"/><path d="M20 4 8.12 15.88"/><circle cx="6" cy="18" r="3"/><path d="M14.8 14.8 20 20"/>',
  /* «Крой и пошив»: ножницы по пунктиру — Lucide scissors-line-dashed */
  cut: '<path d="M5.42 9.42 8 12"/><circle cx="4" cy="8" r="2"/><path d="m14 6-8.58 8.58"/><circle cx="4" cy="16" r="2"/><path d="M10.8 14.8 14 18"/><path d="M16 12h-2"/><path d="M22 12h-2"/>',
  /* «Обработки»: не ножницы, чтобы не путать с «Кроем» — Lucide sparkles */
  paintbrush: '<path d="m14.622 17.897-10.68-2.913"/><path d="M18.376 2.622a1 1 0 1 1 3.002 3.002L17.36 9.643a.5.5 0 0 0 0 .707l.944.944a2.41 2.41 0 0 1 0 3.408l-.944.944a.5.5 0 0 1-.707 0L8.354 7.348a.5.5 0 0 1 0-.707l.944-.944a2.41 2.41 0 0 1 3.408 0l.944.944a.5.5 0 0 0 .707 0z"/><path d="M9 8c-1.804 2.71-3.97 3.46-6.583 3.948a.507.507 0 0 0-.302.819l7.32 8.883a1 1 0 0 0 1.185.204C12.735 20.405 16 16.792 16 15"/>',
  sparkles: '<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/><path d="M20 3v4"/><path d="M22 5h-4"/><path d="M4 17v2"/><path d="M5 18H3"/>',
  tag: '<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r=".5" fill="currentColor"/>',
  checkCircle: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
  alert: '<circle cx="12" cy="12" r="10"/><path d="M12 8v4"/><path d="M12 16h.01"/>',
  lock: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  receipt: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M14 8H8"/><path d="M16 12H8"/><path d="M13 16H8"/>',
  wallet: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
};
const icon = (n, cls) => `<svg class="ic${cls ? ` ${cls}` : ''}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${IC[n]}</svg>`;
const hic = (n) => `<span class="hic" aria-hidden="true">${icon(n)}</span>`;
/* Короткие имена мест вызова — тот же словарь */
const I = Object.fromEntries(Object.entries({
  tick: 'check', search: 'search', filter: 'filter', board: 'board', dots: 'more', list: 'list', eye: 'eye', eyeoff: 'eyeOff', plus: 'plus', minus: 'minus',
  chev: 'chevronDown', menu: 'menu', doc: 'file', copy: 'copy', trash: 'trash', swap: 'refresh', upload: 'upload', download: 'download', help: 'help',
  edit: 'pencil', close: 'x', alert: 'alert',
}).map(([k, n]) => [k, icon(n)]));
/* Значки статичной разметки (index.html) — из того же словаря: <i data-ic="имя" class="…"> → svg с теми же классами */
document.querySelectorAll('i[data-ic]').forEach((el) => {
  const t = document.createElement('template');
  t.innerHTML = icon(el.dataset.ic, el.className);
  el.replaceWith(t.content);
});
const SEC_IC = { model: 'shirt', fabric: 'swatch', sizes: 'ruler', prints: 'printer', extras: 'sparkles', looks: 'paintbrush', labels: 'tag', tz: 'cut', pack: 'box' };

/* «Точные размеры» помнят, открыты ли, через перерисовки; раскрытие — мягкое появление */
document.addEventListener('toggle', (e) => {
  if (!e.target.classList?.contains('pexact')) return;
  ui.exactOpen = e.target.open;
  if (e.target.open && !calm()) M.animate(e.target.querySelectorAll('.psteps, .hint'), { opacity: [0, 1], y: [-6, 0] }, SPRING_GLIDE);
}, true);
/* ── Маршруты ──────────────────────────────────────────────────────── */
const app = document.getElementById('app');
const ui = { open: {}, secDone: {}, statW: {}, chips: {}, qtyW: {}, cgroup: {}, cq: {}, secItem: null, group: null, q: '', zoneView: 'front', sel: null, tried: false, marks: true };
function route() {
  rememberSwatches();
  /* Фокус на плитке ленты переживает перерисовку (например, после догрузки силуэта) */
  ui.focusTile ??= document.activeElement?.closest?.('.items .iw')?.dataset.key;
  const [path, query = ''] = location.hash.slice(1).split('?');
  const qs = new URLSearchParams(query);
  const parts = path.split('/').filter(Boolean);
  closeMenu();
  /* Состояние загрузки для показа: ?state=loading в адресе (до #) — скелет вместо данных */
  const loading = new URLSearchParams(location.search).get('state') === 'loading';
  app.toggleAttribute('aria-busy', loading);
  if (loading) {
    app.innerHTML = skeleton(parts[0] === 'o' ? 'order' : 'list');
  } else if (parts[0] === 'o') {
    const o = S.orders.find((x) => x.id === parts[1]);
    if (!o) { location.hash = '#/orders'; return; }
    if (canSee(o)) renderOrder(o, parts[2] || 'item', qs);
    else app.innerHTML = `${mtop()}<div class="card empty"><b>Заказ ${o.num} вам не виден</b>${role() === 'ms' ? 'Черновик видят его менеджер и руководство. К вам заказ придёт после отправки в работу.' : 'Это заказ другого менеджера. Чужие заказы видит только руководство.'}<p style="margin-top:16px"><a class="btn primary" href="#/orders">К списку заказов</a></p></div>`;
  } else if (parts[0] === 'calc') {
    renderCalc(qs);
  } else if (parts[0] === 'refs') {
    renderRefs(qs);
  } else {
    renderList(qs);
  }
  document.querySelectorAll('[data-count]').forEach((el) => {
    const mine = S.orders.filter(canSee);
    const n = el.dataset.count === 'all' ? mine.length : mine.filter((o) => o.status === el.dataset.count).length;
    el.textContent = n;
  });
  const navKey = ['calc', 'refs'].includes(parts[0]) ? parts[0] : parts[0] === 'orders' && qs.get('status') === 'ready' ? 'ready' : 'orders';
  document.querySelectorAll('[data-nav]').forEach((a) => (a.dataset.nav === navKey ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  const r = ROLES[role()];
  document.getElementById('u-av').textContent = USERS[r.me][0];
  document.getElementById('u-name').textContent = USERS[r.me];
  document.getElementById('u-role').textContent = EMAILS[r.me] || r.short || r.name;
  document.getElementById('pm-av').textContent = USERS[r.me][0];
  document.getElementById('pm-name').textContent = USERS[r.me];
  document.getElementById('pm-role').textContent = [EMAILS[r.me], r.short || r.name].filter(Boolean).join('\n');
  /* Имя кнопки начинается с видимого текста — голосовое управление находит её по имени человека */
  document.querySelector('.side .user').setAttribute('aria-label', `${USERS[r.me]}, ${r.short || r.name}. Меню профиля`);
  document.querySelectorAll('.side [data-act="new-order"]').forEach((b) => { b.hidden = role() === 'ms'; });
  typograph(app);
  afterRender();
}
window.addEventListener('hashchange', () => { ui.sel = null; ui.tried = false; route(); window.scrollTo({ top: 0 }); });
/* Скелет загрузки: та же сетка, что у экрана, плашки вместо текста. Читалке — одна фраза в .skmsg */
function skeleton(kind) {
  const rep = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
  const head = (wide) => `<div class="card lhead"><div class="phead skhead"><div class="ptitle">${wide ? '<span class="sk w1 sm"></span>' : ''}<span class="sk h1"></span><span class="sk w2 sm"></span></div><span class="sk ctl hm"></span><span class="sk ctl"></span></div></div>`;
  if (kind === 'list') {
    return `${mtop()}<div class="skpage" aria-hidden="true">${head(false)}
      <div class="card skrows">${rep(5, (i) => `<div class="skrow"><span class="sk dot"></span><span class="grow"><span class="sk ${i % 2 ? 'w2' : 'w3'}"></span><span class="sk w1 sm"></span></span><span class="sk w1 hm"></span><span class="sk w1 hm"></span><span class="sk w1"></span></div>`)}</div>
    </div><p class="skmsg" role="status">Загружаем заказы</p>`;
  }
  return `${mtop()}<div class="skpage" aria-hidden="true">${head(true)}
    <div class="work"><div class="col">
      <div class="card skitems">${rep(3, () => '<div class="skitem"><span class="sk th"></span><span class="grow"><span class="sk w2"></span><span class="sk w1 sm"></span></span></div>')}</div>
      <div class="card secs">${rep(6, (i) => `<div class="sksec"><span class="sk dot"></span><span class="sk ${i % 2 ? 'w1' : 'w2'}"></span></div>`)}</div>
    </div><div class="aside"><div class="card skaside"><span class="sk pic"></span><span class="sk w2"></span><span class="sk w3 sm"></span><span class="sk ctl full"></span></div></div></div>
  </div><p class="skmsg" role="status">Загружаем заказ</p>`;
}
const mtop = () => `<div class="mtop"><span class="mlogo" role="img" aria-label="Pinhead Order"></span><button type="button" class="iconbtn" aria-label="Меню" data-act="menu">${I.menu}</button></div>`;

/* ── Список заказов ────────────────────────────────────────────────── */
const COL_DOT = { draft: 'var(--dim)', ready: 'var(--violet)', production: 'var(--accent)', done: 'var(--ok)' };
/* Фильтры списка — по полям заказа: оплата, срок сдачи, дата сдачи. Сданные по умолчанию — за 30 дней */
const DUE_F = { late: 'Просрочен', week: 'Сдать за&nbsp;7&nbsp;дней', none: 'Без срока' };
const DONE_F = { 30: '30&nbsp;дней', 90: '3&nbsp;месяца', all: 'Всё время' };
const DONE_DEF = '30';
const daysLeft = (o) => (o.delivery.due ? Math.round((parseDay(o.delivery.due) - new Date().setHours(0, 0, 0, 0)) / 864e5) : null);
const DUE_TEST = {
  late: (o) => o.status !== 'done' && daysLeft(o) != null && daysLeft(o) < 0,
  week: (o) => o.status !== 'done' && daysLeft(o) != null && daysLeft(o) >= 0 && daysLeft(o) <= 7,
  none: (o) => o.status !== 'done' && daysLeft(o) == null,
};
function renderList(qs) {
  const ms = role() === 'ms';
  const seller = role() === 'seller';
  const pick = (k, dict, def = '') => (Object.hasOwn(dict, qs.get(k) ?? '') ? qs.get(k) : def);
  const f = {
    status: ms && qs.get('status') === 'draft' ? 'all' : qs.get('status') || 'all',
    mgr: !seller && SELLERS.includes(qs.get('mgr')) ? qs.get('mgr') : '',
    pay: pick('pay', PAY), due: pick('due', DUE_F), done: pick('done', DONE_F, DONE_DEF),
  };
  const { status, mgr } = f;
  const href = (over = {}) => {
    const v = { ...f, ...over };
    const p = new URLSearchParams();
    if (v.status !== 'all') p.set('status', v.status);
    if (v.mgr) p.set('mgr', v.mgr);
    if (v.pay) p.set('pay', v.pay);
    if (v.due) p.set('due', v.due);
    if (v.done !== DONE_DEF) p.set('done', v.done);
    return `#/orders${p.size ? `?${p}` : ''}`;
  };
  const q = ui.q.trim().toLowerCase();
  const seen = S.orders.filter(canSee);
  const doneFrom = f.done === 'all' ? 0 : new Date().setHours(0, 0, 0, 0) - Number(f.done) * 864e5;
  const by = {
    mgr: (o) => !mgr || o.mgr === mgr,
    pay: (o) => !f.pay || o.pay === f.pay,
    due: (o) => !f.due || DUE_TEST[f.due](o),
    done: (o) => o.status !== 'done' || (o.doneAt ?? o.updated) >= doneFrom,
  };
  const pass = (o, skip) => Object.entries(by).every(([k, t]) => k === skip || t(o));
  const mine = seen.filter((o) => pass(o));
  /* Что на экране, кроме фильтров меню: вкладка этапа и строка поиска */
  const inView = (o) => (status === 'all' || o.status === status) && (!q || `${o.num} ${o.client.company} ${o.client.contact}`.toLowerCase().includes(q));
  /* Числа в меню фильтров — сколько заказов покажет вариант на этой вкладке, с поиском и остальными фильтрами */
  const facet = (skip, test) => seen.filter((o) => inView(o) && pass(o, skip) && test(o)).length;
  const fcounts = {
    pay: Object.fromEntries(Object.keys(PAY).map((k) => [k, facet('pay', (o) => o.pay === k)])),
    due: Object.fromEntries(Object.keys(DUE_F).map((k) => [k, facet('due', DUE_TEST[k])])),
  };
  /* «Из M» — заказы этой вкладки у менеджера за выбранный период сданных, без оплаты, срока и поиска: найденные всегда входят в это число */
  const total = seen.filter((o) => (status === 'all' || o.status === status) && by.mgr(o) && by.done(o)).length;
  const active = [
    f.pay && ['pay', PAY[f.pay].name, { pay: '' }],
    f.due && ['due', DUE_F[f.due], { due: '' }],
    f.done !== DONE_DEF && ['done', `Сданы за&nbsp;${DONE_F[f.done].toLowerCase()}`, { done: DONE_DEF }],
  /* Подписи — свои константы с неразрывными пробелами (&nbsp;), поэтому вставляются без esc */
  ].filter(Boolean);
  const keepOpen = ui.fOpen;
  ui.fOpen = false;
  const list = mine
    .filter(inView)
    .sort((a, b) => b.updated - a.updated);
  const stages = Object.entries(STATUS).filter(([k]) => !ms || k !== 'draft');
  const counts = Object.fromEntries(Object.keys(STATUS).map((k) => [k, mine.filter((o) => o.status === k).length]));
  const chips = [['all', 'Все', mine.length], ...stages.map(([k, v]) => [k, v.group, counts[k]])];
  const sub = active.length
    ? `Найдено ${list.length} из&nbsp;${total} ${plural(total, 'заказа', 'заказов', 'заказов')}`
    : `${mine.length} ${plural(mine.length, 'заказ', 'заказа', 'заказов')}, ${seller ? `${counts.draft} в работе у вас` : `${counts.ready} ${plural(counts.ready, 'ждёт', 'ждут', 'ждут')} запуска`}`;
  const people = SELLERS.filter((u) => seen.some((o) => o.mgr === u));
  const board = S.view !== 'list';
  const cols = stages.filter(([k]) => status === 'all' || k === status);
  app.innerHTML = `${mtop()}
    <div class="card lhead">
      <div class="phead">
        <div class="ptitle"><h1>${status === 'ready' ? 'К запуску' : ROLES[role()].title}</h1><p>${sub}</p></div>
        <div class="ltools">
        <label class="search sm">${I.search}<input type="search" placeholder="Поиск" title="Номер заказа или клиент" value="${esc(ui.q)}" data-act="search" aria-label="Поиск заказов по номеру или клиенту" aria-keyshortcuts="/"></label>
        ${people.length > 1 ? `<details class="mgrsel"><summary class="${mgr ? 'on' : ''}">${mgr ? av(mgr, 'sm') : ''}<span>${mgr ? USERS[mgr] : 'Менеджеры'}</span>${I.chev}</summary>
          <div class="mmenu" role="group" aria-label="Менеджер"><a href="${href({ mgr: '' })}" ${mgr ? '' : 'aria-current="true"'}><span>Все менеджеры</span><small>${seen.length}</small></a>${people.map((u) => `<a href="${href({ mgr: u })}" ${mgr === u ? 'aria-current="true"' : ''}>${av(u, 'sm')}<span>${USERS[u]}</span><small>${seen.filter((o) => o.mgr === u).length}</small></a>`).join('')}</div></details>` : ''}
        ${filterMenu(f, href, active.length, keepOpen, fcounts)}
        <div class="seg" role="group" aria-label="Вид">
          <button type="button" aria-pressed="${board}" data-act="view" data-v="board" aria-label="Доска" title="Доска">${I.board}</button>
          <button type="button" aria-pressed="${!board}" data-act="view" data-v="list" aria-label="Список" title="Список">${I.list}</button>
        </div>
        </div>
        <button type="button" class="btn ghost" data-act="soon" data-what="Экспресс-расчёт">Экспресс-расчёт</button>
        ${ms ? '' : `<button type="button" class="btn primary" data-act="new-order">${I.plus} Новый заказ</button>`}
      </div>
      ${board && status === 'all' ? '' : `<div class="lbar"><nav class="stabs" aria-label="Этап">${chips.map(([k, n, c]) => `<a class="stab" href="${href({ status: k })}" ${status === k ? 'aria-current="true"' : ''}>${k === 'all' ? '' : `<span class="kdot" style="background:${COL_DOT[k]}"></span>`}${n}<small>${c}</small></a>`).join('')}</nav></div>`}
      ${active.length ? `<div class="fbar" role="group" aria-label="Выбранные фильтры">${active.map(([k, n, off]) => `<a class="fchip" href="${href(off)}" data-f="${k}" aria-label="Убрать фильтр: ${n}">${n}${I.close}</a>`).join('')}<a class="freset" href="${href({ pay: '', due: '', done: DONE_DEF })}">Сбросить</a></div>` : ''}
    </div>
    ${board && !list.length && (q || active.length) ? emptyFound(active.length, href, q) : board ? `<div class="board ${cols.length === 1 ? 'one' : ''}">${cols.map(([k, v]) => boardCol(k, v, list.filter((o) => o.status === k), q || active.length, cols.length > 1 && href({ status: 'done' }), DONE_F[f.done])).join('')}</div>`
    : list.length ? `
      <div class="card otwrap"><table class="otable"><thead><tr><th>Клиент</th>${seller ? '' : '<th class="hm hmg">Менеджер</th>'}<th class="hm">Оплата</th><th class="hm">Срок</th><th class="r hm hit">Изделий</th><th class="hm">Готовность</th><th class="r">Сумма</th></tr></thead><tbody>
      ${list.map((o) => `<tr data-go="#/o/${o.id}/item"><td><div class="client"><span class="th">${mini(o.items[0])}</span><div><b title="${esc(o.client.company || 'Без клиента')}"><a class="olink" href="#/o/${o.id}/item">${esc(o.client.company || 'Без клиента')}</a></b><small><span>${o.num}</span><span class="badge ${STATUS[o.status].cls}">${STATUS[o.status].name}</span></small></div></div></td>${seller ? '' : `<td class="hm hmg"><span class="kmgr">${av(o.mgr, 'sm')}${USERS[o.mgr]}</span></td>`}
        <td class="hm"><span class="badge ${PAY[o.pay].cls}">${PAY[o.pay].name}</span></td>
        <td class="hm nw ${o.status !== 'done' && daysLeft(o) < 0 && o.delivery.due ? 'tover' : ''}">${dateRu(o.delivery.due)}${o.status !== 'done' && o.delivery.due && daysLeft(o) < 0 ? `<small>просрочен на&nbsp;${-daysLeft(o)}&nbsp;${plural(-daysLeft(o), 'день', 'дня', 'дней')}</small>` : ''}</td><td class="r hm hit nw">${o.items.length}, ${qtyOrder(o)}&nbsp;шт</td><td class="hm">${progCell(o)}</td><td class="r"><b>${totalOrder(o) ? rub(totalOrder(o)) : '—'}</b></td></tr>`).join('')}
      </tbody></table></div>`
    : emptyFound(active.length, href, q)}`;
  ui.landed = null;
  if (keepOpen) {
    const [k, v] = keepOpen.split(':');
    app.querySelector(`.fopt[data-k="${k}"][data-v="${v}"]`)?.focus({ preventScroll: true });
  }
}
/* Пустой результат поиска и фильтров — одна строка на экран, а не по строке в каждой колонке */
const emptyFound = (filtered, href, searched) => `<div class="card empty"><b>Ничего не нашлось</b>${!filtered ? 'Проверьте номер или название клиента.' : `${searched ? 'Под поиск и&nbsp;выбранные фильтры' : 'Под выбранные фильтры'} заказов нет. <a href="${href({ pay: '', due: '', done: DONE_DEF })}" ${searched ? 'data-act="qreset"' : ''}>${searched ? 'Сбросить поиск и&nbsp;фильтры' : 'Сбросить фильтры'}</a>`}</div>`;
/* Меню «Фильтры»: группы вариантов ссылками в адрес; повторный выбор снимает фильтр. Меню остаётся открытым после выбора */
function filterMenu(f, href, n, open, counts) {
  const opt = (key, v, name, def = '') => {
    const on = f[key] === v;
    const c = counts[key]?.[v];
    return `<a class="fopt ${c === 0 && !on ? 'zero' : ''}" href="${href({ [key]: on ? def : v })}" ${on ? 'aria-current="true"' : ''} data-act="fpick" data-k="${key}" data-v="${v}">${name}${c == null ? '' : `<small>${c}</small>`}</a>`;
  };
  const grp = (id, title, body) => `<div class="fgrp" role="group" aria-labelledby="fg-${id}"><span class="fgt" id="fg-${id}">${title}</span><div class="fopts">${body}</div></div>`;
  return `<details class="mgrsel fsel" ${open ? 'open' : ''}><summary class="${n ? 'on' : ''}" aria-label="Фильтры${n ? `, выбрано ${n}` : ''}">${I.filter}<span>Фильтры</span>${n ? `<b class="fcount" aria-hidden="true">${n}</b>` : ''}${I.chev}</summary>
    <div class="mmenu fmenu">
      ${grp('pay', 'Оплата', Object.entries(PAY).map(([k, v]) => opt('pay', k, v.name)).join(''))}
      ${grp('due', 'Срок сдачи', Object.entries(DUE_F).map(([k, v]) => opt('due', k, v)).join(''))}
      ${grp('done', 'Сданные за', Object.entries(DONE_F).map(([k, v]) => opt('done', k, v, k)).join(''))}
    </div></details>`;
}
/* Готовность в таблице: черновик и «К запуску» — пункты чек-листа отправки, в производстве — пройденные цеха, сдан — всё */
function progCell(o) {
  const all = checklist(o);
  const [v, of, what] = o.status === 'done' ? [1, 1, 'заказ сдан'] : o.status === 'production' ? [o.shop + 1, SHOPS.length, `цех ${o.shop + 1} из ${SHOPS.length}`] : [all.filter((c) => c.ok).length, all.length, `готово ${all.filter((c) => c.ok).length} из ${all.length}`];
  const pct = Math.round((v / of) * 100);
  return `<span class="oprog" role="img" aria-label="Готовность ${pct}%, ${what}" title="${what}"><span class="oprog-bar"><i style="width:${pct}%"></i></span><span class="oprog-n">${pct}%</span></span>`;
}
const DONE_MAX = 5;
/* Пустая колонка говорит, что в ней нет заказов. Куда можно перенести карточку, показывают подсказки во время перетаскивания */
const COL_EMPTY = { draft: 'Черновиков нет', ready: 'Никто не ждёт запуска', production: 'В производстве пусто' };
function boardCol(k, v, all, q, doneHref, period) {
  const sum = all.reduce((a, o) => a + totalOrder(o), 0);
  /* Заказ без срока — в конце колонки */
  const due = (o) => (o.delivery.due ? parseDay(o.delivery.due).getTime() : Infinity);
  const cmp = (x, y) => (x === y ? 0 : x - y);
  const sorted = [...all].sort((a, b) => (k === 'done' ? cmp(due(b), due(a)) : cmp(due(a), due(b))));
  const l = k === 'done' && doneHref ? sorted.slice(0, DONE_MAX) : sorted;
  return `<section class="kcol" data-col="${k}" aria-labelledby="kc-${k}">
    <header class="khead"><span class="kdot" style="background:${COL_DOT[k]}"></span><h2 id="kc-${k}">${v.group}</h2><span class="kcount">${all.length}</span><span class="ksum">${sum ? rub(sum) : ''}</span></header>
    ${k === 'draft' && role() !== 'ms' ? `<button type="button" class="knew" data-act="new-order">${I.plus} Новый заказ</button>` : ''}
    <p class="khint" aria-hidden="true"></p>
    <div class="klist">${l.map(boardCard).join('') || `<p class="kempty">${q ? 'Здесь ничего не нашлось' : k === 'done' ? (period === DONE_F.all ? 'Сданных заказов нет' : `За&nbsp;${period.toLowerCase()} сданных нет`) : COL_EMPTY[k]}</p>`}</div>
    ${all.length > l.length ? `<a class="kall" href="${doneHref}">Все сданные, ${all.length}</a>` : ''}
  </section>`;
}
function boardCard(o) {
  const pics = o.items.filter((it) => it.flat);
  const shown = pics.slice(0, pics.length > 3 ? 2 : 3);
  const left = daysLeft(o);
  const over = o.status !== 'done' && left != null && left < 0;
  const late = o.status !== 'done' && left != null && left >= 0 && left <= 3;
  const todo = o.status === 'draft' ? checklist(o) : null;
  const ok = todo?.filter((c) => c.ok).length;
  const to = MOVES[o.status];
  return `<div class="kitem">
    <a class="kcard ${ui.landed === o.id ? 'landed' : ''}" href="#/o/${o.id}/item" data-order="${o.id}" draggable="false">
      <span class="ktop"><b>${esc(o.client.company || 'Без клиента')}</b></span>
      <span class="kmeta"><span class="num">${o.num}</span><span class="kdue ${over ? 'over' : late ? 'late' : ''}" ${over ? `title="Срок был ${dateRu(o.delivery.due)}"` : ''}>${o.status === 'done' ? 'сдан' : !o.delivery.due ? 'без срока' : over ? `просрочен на&nbsp;${-left}&nbsp;${plural(-left, 'день', 'дня', 'дней')}` : `до ${parseDay(o.delivery.due).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }).replace('.', '')}`}</span></span>
      <span class="kbody">${shown.length ? `<span class="kpics">${shown.map((it) => `<span>${mini(it)}</span>`).join('')}${pics.length > 3 ? `<span class="more">+${pics.length - 2}</span>` : ''}</span>` : ''}<span class="kqty"><b>${qtyOrder(o)}&nbsp;шт</b><small>${o.items.length} ${plural(o.items.length, 'изделие', 'изделия', 'изделий')}</small></span></span>
      ${todo ? `<span class="kprog kready"><span><b>${ok === todo.length ? 'Можно отправлять' : `Готово ${ok} из&nbsp;${todo.length}`}</b><small>${ok === todo.length ? 'всё заполнено' : `осталось ${todo.length - ok}`}</small></span><span class="kbar" role="img" aria-label="Готово ${ok} пунктов из ${todo.length}">${todo.map((c) => `<i class="${c.ok ? 'done' : ''}"></i>`).join('')}</span></span>` : ''}
      ${o.status === 'production' ? `<span class="kprog"><span><b>${SHOPS[o.shop]}</b><small>этап ${o.shop + 1} из&nbsp;${SHOPS.length}</small></span><span class="kbar" role="img" aria-label="Этап ${o.shop + 1} из ${SHOPS.length}: ${SHOPS[o.shop]}">${SHOPS.map((_, i) => `<i class="${i < o.shop ? 'done' : i === o.shop ? 'now' : ''}"></i>`).join('')}</span></span>` : ''}
      <span class="kfoot"><span class="kmoney"><b class="sum">${totalOrder(o) ? rub(totalOrder(o)) : '—'}</b><small class="kpay ${PAY[o.pay].cls}">${PAY[o.pay].name}</small></span>${role() === 'seller' ? '' : `<span class="kmgr" title="${USERS[o.mgr]}"><span>${USERS[o.mgr]}</span>${av(o.mgr, 'sm')}</span>`}</span>
    </a>
    ${to.length ? `<details class="kmv"><summary class="iconbtn" aria-label="Перенести ${o.num}" title="Перенести">${I.dots}</summary>
      <div class="kmenu" role="group" aria-label="Перенести в этап">${to.map((k) => { const why = moveBlock(o, k); return `<button type="button" data-act="move" data-id="${o.id}" data-to="${k}" ${why ? `aria-disabled="true" title="${esc(why)}"` : ''}><span class="kdot" style="background:${COL_DOT[k]}"></span><span>${STATUS[k].group}${why ? `<small>${why}</small>` : ''}</span></button>`; }).join('')}</div></details>` : ''}
  </div>`;
}
/* Перенос по этапам — те же переходы, что у кнопок заказа: вперёд по одному этапу, назад — только «К запуску» в черновик */
/* Кто что переносит: отправляет в работу менеджер заказа и руководство; запускает, возвращает и сдаёт МС или директор */
const MOVES = { draft: ['ready'], ready: ['draft', 'production'], production: ['done'], done: [] };
function moveBlock(o, to) {
  if (o.status === to) return '';
  if (MOVES[o.status].includes(to)) {
    if (to !== 'ready') return canLaunch() ? '' : to === 'draft' ? 'Возвращает менеджер сопровождения или директор' : 'Запускает и сдаёт менеджер сопровождения';
    if (!canEdit(o)) return 'Отправляет менеджер заказа';
    const todo = checklist(o).filter((c) => !c.ok).length;
    return todo ? `Осталось ${todo} ${plural(todo, 'пункт', 'пункта', 'пунктов')} до отправки` : '';
  }
  if (o.status === 'done') return 'Заказ уже сдан';
  if (o.status === 'production') return 'Заказ уже в цехах';
  return to === 'done' && o.status === 'ready' ? 'Сначала запуск в производство' : 'Сначала отправьте в работу';
}
const MOVED = { draft: 'вернулся в черновики', ready: 'отправлен в работу', production: 'запущен в производство', done: 'отмечен сданным' };
function moveOrder(o, to) {
  const why = moveBlock(o, to);
  if (why) { toast(why); return; }
  if (o.status === to) return;
  o.status = to;
  if (to === 'production') o.shop = 0;
  if (to === 'ready') o.sentAt = Date.now();
  if (to === 'draft') o.sentAt = null;
  o.doneAt = to === 'done' ? Date.now() : null;
  ui.landed = o.id;
  commit(o);
  toast(`${o.num} ${MOVED[to]}`);
  if (!canSee(o)) location.hash = '#/orders';
}
const plural = (n, a, b, c) => (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? b : c);

/* ── Рабочее место заказа ──────────────────────────────────────────── */
function renderOrder(o, tab, qs) {
  const item = o.items.find((i) => i.key === qs.get('item')) || o.items[0];
  const locked = !canEdit(o);
  /* Вкладок больше нет: заказ — один экран. Старые адреса: /design и ?p=N — панель нанесения,
     /client — панель «Клиент и сроки», /summary — колонка отправки справа */
  const pin = qs.has('p') ? Number(qs.get('p')) : null;
  if (pin != null && item.prints[pin] && !locked) openDrawer(item, pin);
  if (tab === 'client' && !locked) openClient();
  const toSend = tab === 'summary' || location.hash.endsWith('#send');
  if (tab !== 'item' || qs.has('p') || toSend) {
    qs.delete('p');
    qs.set('item', item.key);
    history.replaceState(null, '', `#/o/${o.id}/item?${qs}`);
  }
  const todo = checklist(o).filter((c) => !c.ok).length;
  const head = `${mtop()}
    <div class="card">
      <div class="phead">
        <div class="ptitle">
          <a class="back" href="#/orders">${icon('arrowLeft')}${ROLES[role()].title}</a>
          <h1 class="otitle">${esc(o.client.company || 'Новый клиент')} <span class="onum" title="Номер заказа">${o.num}</span></h1>
          <div class="ostate"><span class="ostat ${STATUS[o.status].cls}"><span class="dot"></span>${STATUS[o.status].name}</span>${locked ? `<span class="flag"${o.status === 'ready' ? ' title="Вернуть в черновик может МС"' : ''}>${icon('lock')}${o.sentAt ? `Отправлен ${dateRu(isoDay(new Date(o.sentAt)))}, правки закрыты` : 'Правки закрыты'}</span>` : ''}<span class="ofact">${o.items.length}&nbsp;${plural(o.items.length, 'изделие', 'изделия', 'изделий')}${qtyOrder(o) ? `, ${qtyOrder(o)}&nbsp;шт` : ''}</span>${role() === 'seller' ? '' : `<span class="kmgr" title="Менеджер заказа">${av(o.mgr, 'sm')}${USERS[o.mgr]}</span>`}${locked ? '' : `<span class="saved">${I.tick}Сохранено</span>`}</div>
        </div>
        <button type="button" class="btn ghost" data-act="kp">Скачать КП</button>
        ${locked ? `${canLaunch() && o.status === 'ready' ? `<button type="button" class="btn primary" data-act="move" data-id="${o.id}" data-to="production">Запустить в производство</button>` : canLaunch() && o.status === 'production' ? `<button type="button" class="btn primary" data-act="move" data-id="${o.id}" data-to="done">Отметить: заказ сдан</button>` : ''}` : `<button type="button" class="btn primary" data-act="to-send" ${todo ? `aria-disabled="true" title="Осталось ${todo} ${plural(todo, 'пункт', 'пункта', 'пунктов')}: нажмите, чтобы увидеть какие"` : ''}>Отправить в работу${todo ? ` <span class="count" aria-label="осталось ${todo}">${todo}</span>` : ''}</button>`}
      </div>
      ${orderDetails(o, locked)}
    </div>`;
  if (ui.drawerItem !== item.key) ui.drawer = false;
  const dScroll = ui.drawerSwap || ui.drawerIn ? 0 : app.querySelector('.dbody')?.scrollTop ?? 0;
  app.innerHTML = head + itemTab(o, item, locked);
  const dBody = app.querySelector('.dbody');
  if (dBody) dBody.scrollTop = dScroll;
  document.documentElement.classList.toggle('dopen', !!dBody);
  if (locked) app.querySelectorAll('.col input, .col textarea, .col select, .lockable input, .lockable textarea').forEach((el) => { el.disabled = true; });
  if (toSend) document.getElementById('send')?.scrollIntoView({ block: 'center' });
}

function itemsList(o, cur) {
  return `<div class="card items">
    <h2>Изделия заказа</h2>
    ${o.items.map((it) => `<div class="iw" data-key="${it.key}"><a class="item" href="#/o/${o.id}/item?item=${it.key}" ${it === cur ? 'aria-current="true"' : ''}>
      <span class="th">${mini(it)}</span>
      <span><b title="${esc(it.sku ? modelName(it) : 'Новое изделие')}">${it.sku ? modelName(it) : 'Новое изделие'}</b><small title="${esc([colorName(it), qtyOf(it) && `${qtyOf(it)} шт`, unitOf(it) && rub(totalOf(it)).replace(/&nbsp;/g, ' ')].filter(Boolean).join(', '))}">${qtyOf(it) ? `${qtyOf(it)}&nbsp;шт` : colorName(it) || 'не заполнено'}</small></span>
      ${itemReady(it) || !(qtyOf(it) || unitOf(it) || colorName(it)) ? '' : '<span class="st" role="img" aria-label="Не заполнены модель, ткань или тираж" title="Не заполнены модель, ткань или тираж"></span>'}
    </a>${o.status === 'draft' && o.items.length > 1 ? `<button type="button" class="idel" data-act="del-item" data-key="${it.key}" aria-label="Удалить ${esc(it.sku ? modelName(it) : 'новое изделие')}${colorName(it) ? `, ${esc(colorName(it))}` : ''}" title="Удалить изделие">${I.trash}</button>` : ''}</div>`).join('')}
    ${o.status === 'draft' ? `<button type="button" class="add${ui.addPacked ? ' packed' : ''}" id="add-item" data-act="add-item" aria-label="Добавить изделие" title="Добавить изделие"><span class="addp" aria-hidden="true">${I.plus}</span><span class="addl">Добавить изделие</span></button>` : ''}
  </div>`;
}

const REQUIRED_SECS = ['model', 'fabric', 'sizes'];
const statLabel = (state) => (state === 'ok' ? `${I.tick}Готово` : state === 'todo' ? 'Заполнить' : 'По&nbsp;желанию');
/* Картинка к обработке, бирке или упаковке: фото или макет. `to` — куда положить (lace, label, pack) */
function attachBox(to, v, title) {
  if (v?.src) return `<div class="attach"><img src="${v.src}" alt="${esc(title)}"><span class="aname" title="${esc(v.name)}">${esc(v.name || title)}</span>
    <span class="macts"><label class="iconbtn upl" title="Заменить">${I.swap}<input type="file" aria-label="Заменить: ${esc(title)}" accept="${ART_ACCEPT}" data-act="attach" data-to="${to}"></label><button type="button" class="iconbtn mdel" data-act="attach-del" data-to="${to}" aria-label="Убрать: ${esc(title)}" title="Убрать">${I.trash}</button></span></div>`;
  return `<label class="mdrop sm">${I.upload}<b>${title}</b><small>PNG, JPG, SVG или PDF до&nbsp;15&nbsp;МБ</small><input type="file" accept="${ART_ACCEPT}" data-act="attach" data-to="${to}"></label>`;
}
const zipArea = (it) => {
  const w = Number(it.packW) || 0;
  const h = Number(it.packH) || 0;
  return w && h ? { w: w - 2 * ZIP_GAP.side, h: h - ZIP_GAP.flap - ZIP_GAP.bottom } : null;
};
/* Брендированный ЗИП пакет: размер пакета → шаблон с полем печати; макет вписан в поле */
function zipBagBox(it) {
  const area = zipArea(it);
  /* Без размера рисуем шаблон в условной пропорции, без чисел */
  const W = Number(it.packW) || 200;
  const H = Number(it.packH) || 260;
  const fs = Math.max(W, H) / 22;
  const fx = ZIP_GAP.side; const fy = ZIP_GAP.flap;
  const fw = Math.max(0, W - 2 * ZIP_GAP.side); const fh = Math.max(0, H - ZIP_GAP.flap - ZIP_GAP.bottom);
  const art = it.packArt?.src ? `<image href="${it.packArt.src}" x="${fx}" y="${fy}" width="${fw}" height="${fh}" preserveAspectRatio="xMidYMid meet"/>` : '';
  const bad = area && (area.w <= 0 || area.h <= 0);
  const pad = fs * 1.2;
  return `<div class="xsub zip">
    <div class="zipsize" role="group" aria-labelledby="zip-l"><p class="label" id="zip-l">Размер пакета, мм</p>
      <div class="zipin"><label class="sr" for="zip-w">Ширина пакета, мм</label><input class="input" id="zip-w" inputmode="numeric" placeholder="Ширина" data-act="pack-size" data-k="packW" value="${esc(it.packW)}">
      <span aria-hidden="true">×</span><label class="sr" for="zip-h">Высота пакета, мм</label><input class="input" id="zip-h" inputmode="numeric" placeholder="Высота" data-act="pack-size" data-k="packH" value="${esc(it.packH)}"></div></div>
    <figure class="zipfig"><svg class="zipbag" viewBox="${-pad} ${-pad} ${W + 2 * pad} ${H + 2 * pad}" role="img" aria-label="Шаблон ЗИП пакета: поле печати с отступом 2 см слева, справа и снизу и 5 см от клапана">
      <rect class="bag" x="0" y="0" width="${W}" height="${H}" rx="${fs / 2}"/>
      <rect class="flap" x="0" y="0" width="${W}" height="${fs * 0.7}" rx="${fs / 2}"/>
      <rect class="safe" x="${fx}" y="${fy}" width="${fw}" height="${fh}"/>
      ${art}
      <text x="${W / 2}" y="${fy / 2 + fs * 0.6}" font-size="${fs}" text-anchor="middle">5 см от клапана</text>
      <text x="${fx / 2}" y="${fy + fh / 2}" font-size="${fs}" text-anchor="middle" transform="rotate(-90 ${fx / 2} ${fy + fh / 2})" dy="${fs * 0.35}">2 см</text>
      <text x="${W - fx / 2}" y="${fy + fh / 2}" font-size="${fs}" text-anchor="middle" transform="rotate(90 ${W - fx / 2} ${fy + fh / 2})" dy="${fs * 0.35}">2 см</text>
      <text x="${W / 2}" y="${H - ZIP_GAP.bottom / 2}" font-size="${fs}" text-anchor="middle" dy="${fs * 0.35}">2 см</text>
    </svg>
    <figcaption class="${bad ? 'err' : ''}">${!area ? 'Укажите размер пакета: посчитаем, какой макет поместится.' : bad ? 'Пакет меньше отступов: поле печати пустое. Проверьте размер.' : `Макет — до&nbsp;${area.w}&nbsp;×&nbsp;${area.h}&nbsp;мм. Печать шелкографией, отступы не&nbsp;нарушать.`}</figcaption></figure>
    ${attachBox('pack', it.packArt, 'Макет на пакет')}</div>`;
}
/* Упаковка описана: у брендированного ЗИП — размер и макет, у кастомной — описание */
const packReady = (it) => (it.pack === 'zip-print' ? !!(zipArea(it)?.w > 0 && zipArea(it)?.h > 0 && it.packArt?.src) : it.pack === 'other' ? !!it.packNote?.trim() : true);
/* Что выбрано, а цены нет: в цену позиции не входит — менеджер видит это под ценой */
function unpriced(it) {
  const brand = it.labels.find((l) => l.type === 'brand');
  return [
    ...it.looks.map(customName),
    ...(brand && brandPrice(brand) == null ? [labelText(brand).replace('Брендовая бирка', 'бирка')] : []),
    ...(it.pack === 'other' ? ['кастомная упаковка'] : []),
  ].map((x, i) => (i ? x.toLowerCase() : x));
}

function sec(id, n, title, chips, inner, opts = {}) {
  const open = ui.open[id] ?? opts.open ?? false;
  /* Статус раздела справа, у стрелки: «Готово», «Заполнить» (обязательный) или «По желанию».
     Статус сменился — новая плашка появляется движением */
  const state = opts.done ? 'ok' : REQUIRED_SECS.includes(id) ? 'todo' : 'later';
  const was = ui.secDone[`${ui.secItem}:${id}`];
  ui.secDone[`${ui.secItem}:${id}`] = state;
  return `<details class="card sec ${opts.done ? 'done' : ''}" data-fresh="${was && was !== state ? '1' : ''}" data-was="${was || ''}" id="sec-${id}" data-sec="${id}" ${open ? 'open' : ''}>
    <summary>
      ${hic(SEC_IC[id])}<span class="sh"><h3>${title}${opts.tag ? ` <span class="tag">${opts.tag}</span>` : ''}</h3><span class="chips" data-key="${ui.secItem}:${id}">${chips.length ? chips.map((c) => `<span class="chip">${c}</span>`).join('') : `<span class="chip empty">${opts.empty || 'Не заполнено'}</span>`}</span></span>
      <span class="sstat ${state}" data-key="${ui.secItem}:${id}"><span class="st">${statLabel(state)}</span></span>
      <span class="chev" aria-hidden="true">${I.chev}</span></summary>
    <div class="body"><div class="bin">${inner}</div></div></details>`;
}

/* Нанесения на вкладке «Изделие»: место — плитка зоны со стандартным размером («Стандарты Pinhead»), техника —
   чипами с ценой за штуку боевой формулой (priceItem) на тираже позиции. Двигать и менять размер — на холсте панели нанесения */
const PRINT_ISSUES = ['emb_low_qty', 'screen_low_qty', 'print_too_big'];
function techPrice(it, p, tech) {
  const pr = priceOf({ ...it, prints: [{ ...p, tech }] });
  return { unit: pr?.prints[0]?.unit || null, notes: (pr?.issues ?? []).filter((x) => PRINT_ISSUES.includes(x)) };
}
/* Чипы техник нанесения: цена этой техники для этого макета на тираже позиции и пометки о пределах */
function techChips(it, p, i) {
  const z = zoneOf(it, p.zone);
  const chip = (x) => {
    const alt = techPrice(it, p, x.id);
    const on = x.id === p.tech;
    const fit = on && subbed(p) ? null : R.methodSizeIssue(x.id, p.w, hOf(p));
    const small = fit?.kind === 'min' && minFix(p, x.id);
    const off = small ? `${small.side} ${small.now}&nbsp;мм, нужно от&nbsp;${small.min}` : fit || alt.notes.includes('print_too_big') ? `больше ${x.size.maxW}&nbsp;×&nbsp;${x.size.maxH}&nbsp;мм` : '';
    const low = alt.notes.some((n) => n.endsWith('_low_qty'));
    const sub = off ? '' : alt.unit ? `+${rub(alt.unit)}${low ? '<span class="warnt">, мал тираж</span>' : ''}` : '—';
    /* Условия техники — внутри выбранной строки, второй строкой под названием */
    const conds = on ? [x.hint, subbed(p) ? 'на&nbsp;подряде, размер без предела' : `размер до&nbsp;${x.size.maxW}&nbsp;×&nbsp;${x.size.maxH}&nbsp;мм`] : [];
    const say = `${x.name}: ${off ? `не подходит по размеру, ${off.replace(/&nbsp;/g, ' ')}` : alt.unit ? `плюс ${rub(alt.unit)} за штуку${low ? ', тираж меньше порога' : ''}` : 'нет цены'}${on ? `. Условия: ${conds.join(', ').replace(/&nbsp;/g, ' ')}` : ''}`;
    return `<button type="button" class="group tch" id="pt-${i}-${x.id}" aria-pressed="${on}" aria-label="${say}" data-act="ptech" data-i="${i}" data-id="${x.id}"><span class="rdot" aria-hidden="true"></span><span class="tname"><b>${x.name}</b>${off ? `<span class="tcond errt">${off}</span>` : ''}${conds.map((c) => `<span class="tcond">${c}</span>`).join('')}</span><small>${sub}</small></button>`;
  };
  return `<div class="groups techs" role="group" aria-label="Техника: ${z.name}" data-pill="tech${i}"><span class="gpill" aria-hidden="true"></span>${TECHS.map(chip).join('')}</div>`;
}
/* Что не так с нанесением: размер вне рамки техники, малый тираж (тексты прода), нет макета */
function printNotes(it, p, i) {
  const lim = sizeLimit(it, p);
  const cur = techPrice(it, p, p.tech);
  const inks = pantoneCount(p);
  return [
    MAX_COLORS[p.tech] && inks > colorsOf(p) ? `<p class="pwarn">Pantone указано ${inks}, а&nbsp;в&nbsp;цене цветов: ${colorsOf(p)}. Проверьте поле «Цветов».</p>` : '',
    ...printIssues(it, p).map((x) => {
      const grow = minFix(p, p.tech);
      const name = techName(p.tech);
      const fix = p.w > lim.maxW ? `<button type="button" class="pfix" data-act="pfit" data-i="${i}">Уменьшить до&nbsp;${lim.maxW}&nbsp;мм</button>`
        : grow ? `<button type="button" class="pfix" data-act="pgrow" data-i="${i}">Увеличить ${grow.side === 'высота' ? 'высоту' : 'ширину'} до&nbsp;${grow.min}&nbsp;мм</button>` : '';
      const head = grow ? `Мелко для ${name}` : `Крупно для ${name}`;
      const body = x.replace(/^Техника «[^»]+»: /, '');
      return `<div class="perr" role="alert"><span class="pico" aria-hidden="true">${I.alert}</span><span class="ptxt"><b>${head}</b><span>${body[0].toUpperCase()}${body.slice(1)}</span></span>${fix}</div>`;
    }),
    ...cur.notes.filter((n) => ISSUE_LABELS[n] && n !== 'print_too_big').map((n) => `<p class="pwarn">${ISSUE_LABELS[n]}</p>`),
  ].join('');
}
/* Под техникой — то, что нужно цеху именно для неё: где делаем (вышивка, DTG), Pantone (техники с плашечными цветами
   по профилю), номера ниток (вышивка). Комментарий к нанесению — у любой техники, в ТЗ он есть всегда */
/* Pantone — у плашечных техник профиля; у вышивки цвет задают номера ниток */
const hasPantone = (tech) => !!R.PRINT_METHOD_PROFILES[tech]?.pantone && tech !== 'embroidery';
const NOTE_HINT = {
  dtf: 'Например: остальные макеты аналогично, размер меняется по размеру изделия',
  heat_transfer: 'Вид флекса. Список видов появится в справочнике',
};
function techFields(it, p, i) {
  const tn = techName(p.tech);
  const seg = SUB_TECHS.includes(p.tech) ? `<div class="pfrow"><span class="pk" id="psub-l">Где делаем</span>
    <div class="groups wrap pseg" role="group" aria-labelledby="psub-l" data-pill="sub${i}"><span class="gpill" aria-hidden="true"></span>${[['0', 'У нас'], ['1', 'На подряде']].map(([v, n]) => `<button type="button" class="group" id="psub-${v}" aria-pressed="${subbed(p) === (v === '1')}" data-act="psub" data-v="${v}">${n}</button>`).join('')}</div></div>
    <p class="hint">${subbed(p) ? `${tn} у&nbsp;подрядчика: предела размера нет, прототип его не&nbsp;проверяет.` : `${tn} в&nbsp;нашем цехе: до&nbsp;${techOf(p.tech).size.maxW}&nbsp;×&nbsp;${techOf(p.tech).size.maxH}&nbsp;мм.`}</p>` : '';
  const field = (k, label, hint) => `<div class="field"><label for="pf-${k}">${label}</label><input class="input" type="text" id="pf-${k}" data-act="pfield" data-k="${k}" value="${esc(p[k] || '')}" autocomplete="off" spellcheck="false" aria-describedby="pf-${k}-h"><span class="hint" id="pf-${k}-h">${hint}</span></div>`;
  const pantone = hasPantone(p.tech) ? field('pantone', 'Pantone', 'Номера цветов через запятую.') : '';
  const colors = MAX_COLORS[p.tech] ? `<div class="fields"><div class="field"><label for="pf-colors">Цветов</label>${selectBox('id="pf-colors" data-act="pselect" data-k="colors"', Array.from({ length: MAX_COLORS[p.tech] }, (_, n) => `<option${colorsOf(p) === n + 1 ? ' selected' : ''}>${n + 1}</option>`).join(''))}</div>
    ${p.tech === 'silkscreen' ? `<div class="field"><label for="pf-fx">Эффект</label>${selectBox('id="pf-fx" data-act="pselect" data-k="fx"', R.SCREEN_FX.map((f) => `<option value="${f.key}"${(fxOf(p) || 'none') === f.key ? ' selected' : ''}>${f.label}</option>`).join(''))}</div>` : ''}</div>` : '';
  const dop = p.tech === 'embroidery' ? `<div class="pfrow"><span class="pk" id="pdop-l">Доп</span>
    <div class="groups wrap pseg" role="group" aria-labelledby="pdop-l" data-pill="dop${i}"><span class="gpill" aria-hidden="true"></span>${EMB_DOP.map(([v, n]) => `<button type="button" class="group" id="pdop-${v || 'none'}" aria-pressed="${(p.embDop || '') === v}" data-act="pdop" data-v="${v}">${n}</button>`).join('')}</div></div>
    <p class="hint">Велкро или&nbsp;клеевая основа — плюс ${EMB_DOP_RUB}&nbsp;₽ к&nbsp;вышивке. Минимум за&nbsp;вышивку на&nbsp;готовом изделии — ${EMB_MIN.garment}&nbsp;₽.</p>` : '';
  const threads = p.tech === 'embroidery' ? field('threads', 'Нитки', 'Номера по&nbsp;каталогу ниток подбирает менеджер. Каталог подключим позже.') : '';
  const open = !!p.note || ui.noteOpen === p;
  const note = open ? `<div class="field"><label for="pf-note">Комментарий к&nbsp;нанесению</label><textarea class="input" id="pf-note" data-act="pfield" data-k="note" placeholder="${NOTE_HINT[p.tech] ?? 'Что важно цеху: отступ меньше 20 мм, особенности макета'}">${esc(p.note || '')}</textarea><span class="hint">Попадёт в&nbsp;ТЗ строкой этого нанесения.</span></div>` : '';
  return `${seg}${dop}${colors}${pantone}${threads}${note}`;
}
const logoThumb = (it, p) => `<span class="lg ${p.logo ? '' : 'none'}" style="${p.logo ? `background:${colorHex(it)};${p.logo.kind === 'text' ? `color:${p.logo.color};font-size:var(--fs-thumb)` : ''}` : ''}">${p.logo ? logoInner(p.logo) : I.upload}</span>`;
/* Строка нанесения в разделе: что, где, сколько стоит и что не так. Нажатие открывает панель правки справа */
function printLine(it, p, i, locked) {
  const z = zoneOf(it, p.zone);
  const cur = techPrice(it, p, p.tech);
  const flags = [
    printIssues(it, p).length || cur.notes.includes('print_too_big') ? '<span class="pflag err">вне пределов</span>' : '',
    cur.notes.some((n) => n.endsWith('_low_qty')) ? '<span class="pflag warn">мал тираж</span>' : '',
    p.logo ? '' : '<span class="pflag warn">нет макета</span>',
  ].join('');
  const tag = locked ? 'div' : `button type="button" data-act="popen" data-i="${i}" aria-label="${z.name}: изменить нанесение"`;
  return `<${tag} class="pline" id="pc-${i}" data-zone="${p.zone}">
    ${logoThumb(it, p)}
    <span class="pt"><b>${z.name}</b><small>${techName(p.tech)}${subbed(p) ? ', подряд' : ''}, ${p.w}&nbsp;×&nbsp;${hOf(p)}&nbsp;мм</small>${flags ? `<span class="pflags">${flags}</span>` : ''}</span>
    <span class="pr"><b>${cur.unit ? `+${rub(cur.unit)}` : '—'}</b><small>за&nbsp;штуку</small></span>
    ${locked ? '' : `<span class="go" aria-hidden="true">${I.chev}</span>`}
  </${locked ? 'div' : 'button'}>`;
}
function printsSection(o, it, locked) {
  if (!it.flat) return '<p class="label">Сначала выберите модель: места нанесения зависят от неё.</p>';
  const n = it.prints.length;
  if (!n) return locked ? '<p class="label">Без нанесений.</p>' : `<div class="pempty">
    <p><b>Нанесений пока нет</b><span>Бланк без принта&nbsp;— тоже нормальный заказ. Места, макеты и&nbsp;технику выберете в&nbsp;редакторе.</span></p>
    <button type="button" class="btn primary" data-act="pedit">${I.plus}Добавить нанесение</button></div>`;
  const pr = priceOf(it);
  const sum = pr?.prints.reduce((a, x) => a + x.unit, 0);
  const days = R.leadDaysOf(it.prints.map((p) => p.tech));
  /* Нанесения — одним блоком: строки через разделитель, внизу итог и вход в редактор */
  return `<div class="pgroup">
    <div class="pcards">${it.prints.map((p, i) => printLine(it, p, i, locked)).join('')}</div>
    <div class="pfoot">
      <p class="ptotal"><span>${sum ? `<b class="nw">+${rub(sum)} за&nbsp;штуку</b> за&nbsp;` : ''}${n}&nbsp;${plural(n, 'нанесение', 'нанесения', 'нанесений')}</span>${days ? `<small>Срок по&nbsp;технике до&nbsp;${days}&nbsp;раб.&nbsp;дн.</small>` : ''}</p>
      ${locked ? '' : `<button type="button" class="btn ghost sm" data-act="pedit">${I.edit} Открыть редактор</button>`}
    </div></div>`;
}
/* Подпись шага в панели нанесения: номер, после заполнения — галочка */
const stepLabel = (n, name, ok) => `<span class="label dstep"><span class="snum ${ok ? 'ok' : ''}" aria-hidden="true">${ok ? I.tick : n}</span>${name}${ok ? '<span class="sr">, готово</span>' : ''}</span>`;
const ART_ACCEPT = '.pdf,.ai,.svg,.png,.jpg,.jpeg,.webp,application/pdf,image/*';
/* Макет: пустой — зона «перетащите или выберите», загруженный — превью с кнопками-иконками «Заменить» и «Убрать» */
function artBlock(it, p) {
  if (!p.logo) return `<label class="mdrop" data-drop="1">${I.upload}<b>Перетащите файл или выберите</b><small>PDF, AI, SVG, PNG от&nbsp;300&nbsp;dpi, шрифты в&nbsp;кривых</small><input type="file" id="pm-drop" accept="${ART_ACCEPT}" data-act="upload"></label>
    <button type="button" class="lnk" data-act="text-logo">Или логотип текстом</button>${ui.pdf?.total > 1 && ui.pdf.order === cur().o?.id ? `<button type="button" class="lnk" data-act="pdfpick">Или страница из&nbsp;«${esc(ui.pdf.name)}»</button>` : ''}`;
  const name = p.logo.name || (p.logo.kind === 'text' ? `Текст «${p.logo.text}»` : 'Макет');
  return `<div class="mfile" data-drop="1">${logoThumb(it, p)}<b class="mname" title="${esc(name)}">${esc(name)}</b>
    <span class="macts"><label class="iconbtn upl" title="Заменить макет">${I.swap}<input type="file" aria-label="Заменить макет" accept="${ART_ACCEPT}" data-act="upload"></label><button type="button" class="iconbtn" id="pm-dup" data-act="ldup" data-i="${it.prints.indexOf(p)}" aria-label="Дублировать макет на это место" title="Дублировать">${I.copy}</button><button type="button" class="iconbtn mdel" id="pm-del" data-act="logo-del" aria-label="Убрать макет" title="Убрать макет">${I.trash}</button></span></div>`;
}
/* Плавный переход окна лупы: viewBox от прежнего к новому за 280 мс; при reduced motion — сразу */
function animateZoom() {
  const from = ui.zoomFrom?.split(' ').map(Number);
  ui.zoomFrom = null;
  const svg = app.querySelector('.drawer .canvas svg');
  if (!from || !svg || calm()) return;
  const to = svg.getAttribute('viewBox').split(' ').map(Number);
  const t0 = performance.now();
  const step = (now) => {
    const t = Math.min(1, (now - t0) / 280);
    const e = 1 - (1 - t) ** 3;
    if (!svg.isConnected) return;
    svg.setAttribute('viewBox', from.map((v, j) => v + (to[j] - v) * e).join(' '));
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
/* Меню копии — под кнопкой копии, в пределах холста */
function placeCopyMenu() {
  const m = app.querySelector('.cmenu');
  const b = app.querySelector('.canvas .pcopy .pbdot');
  if (!m || !b) return;
  const box = m.parentElement.getBoundingClientRect();
  const r = b.getBoundingClientRect();
  m.style.left = `${Math.max(8, Math.min(r.left - box.left, box.width - m.offsetWidth - 8))}px`;
  m.style.top = `${Math.min(r.bottom - box.top + 6, box.height - m.offsetHeight - 8)}px`;
}
/* «Копия на другое место»: свободные места обоих видов; копия берёт макет, технику, ширину, поворот и отражение */
function copyMenu(it) {
  const free = ['front', 'back'].flatMap((v) => zonesFor(it.flat, v)).filter((z) => !it.prints.some((p) => p.zone === z.id));
  return `<div class="cmenu" role="menu" aria-label="Копия на другое место">${free.length
    ? free.map((z, k) => `<button type="button" role="menuitem" id="cm-${k}" data-act="pcopy" data-z="${z.id}">${zoneName(it, z.id)}</button>`).join('')
    : '<p>Свободных мест нет</p>'}</div>`;
}
/* Панель правки нанесения справа (на телефоне — лист снизу): холст вида с этим нанесением, макет, техника,
   расположение и цена. Вкладки «Дизайн» нет — вся правка нанесения здесь: перетаскивание, ручка размера, стрелки */
/* Слои места: несколько макетов на одном месте — список сверху вниз, как в редакторах: верхний в списке лежит
   на изделии поверх остальных (рисуется последним). Строка выбирает слой, стрелки меняют порядок */
function layersBlock(it, p) {
  const ks = it.prints.flatMap((x, k) => (x.zone === p.zone ? [k] : []));
  const rows = [...ks].reverse().map((k, n) => {
    const x = it.prints[k];
    const name = x.logo ? x.logo.name || (x.logo.kind === 'text' ? `Текст «${x.logo.text}»` : 'Макет') : 'Нет макета';
    const on = k === ui.sel;
    const acts = on ? `<span class="macts">${x.logo ? `<label class="iconbtn upl" title="Заменить макет">${I.swap}<input type="file" aria-label="Заменить макет: ${esc(name)}" accept="${ART_ACCEPT}" data-act="upload"></label>` : ''}${x.logo ? `<button type="button" class="iconbtn" id="ldup-${k}" data-act="ldup" data-i="${k}" aria-label="Дублировать слой: ${esc(name)}" title="Дублировать слой">${I.copy}</button>` : ''}<button type="button" class="iconbtn mdel" id="ldel-${k}" data-act="ldel" data-i="${k}" aria-label="Удалить слой: ${esc(name)}" title="Удалить слой">${I.trash}</button></span>` : '';
    return `<li class="lrow${on ? ' on' : ''}" data-k="${k}">
      <button type="button" class="lgrip" id="lg-${k}" data-k="${k}" aria-label="Порядок слоя «${esc(name)}», ${n + 1} из ${ks.length}. Тащите или стрелками вверх и вниз" title="Тащите, чтобы поменять порядок">${icon('grip')}</button>
      <button type="button" class="lpick" id="ly-${k}" data-act="popen" data-i="${k}" aria-current="${on}">${logoThumb(it, x)}<span class="lname"><b title="${esc(name)}">${esc(name)}</b><small>${techName(x.tech)}, ${x.w}&nbsp;мм</small></span></button>${acts}
    </li>`;
  }).join('');
  const done = ks.every((k) => it.prints[k].logo);
  return `<div class="dblock layers">${stepLabel(1, 'Макет', done).replace(/<\/span>$/, `<small class="lcnt">${ks.length} ${plural(ks.length, 'слой', 'слоя', 'слоёв')}</small></span>`)}
    <ol class="lrows" aria-label="Слои, верхний — первым">${rows}</ol>
    ${p.logo ? '' : `<div class="lart">${artBlock(it, p)}</div>`}
    <button type="button" class="pmore" id="pm-more" data-act="pmore">${I.plus}Добавить слой</button></div>`;
}
/* Порядок слоёв: верх списка — верхний слой. Новый порядок строк (сверху вниз) раскладываем по тем же
   позициям массива, что занимало это место: последний в массиве рисуется поверх */
function setLayerOrder(it, topDown) {
  const slots = [...topDown].sort((a, b) => a - b);
  const keep = it.prints[ui.sel];
  const moved = [...topDown].reverse().map((k) => it.prints[k]);
  slots.forEach((slot, n) => { it.prints[slot] = moved[n]; });
  ui.sel = it.prints.indexOf(keep);
}
/* Тащим слой за точки (Motion): строка приподнимается и едет за курсором, соседи на пружине расступаются,
   открывая место; отпустили — строка пружиной садится в это место, и только потом новый порядок пишется в заказ */
function layerCommit(row, order) {
  const { o, it } = cur();
  const keep = it.prints[Number(row.dataset.k)];
  setLayerOrder(it, order);
  ui.focusAfter = `lg-${it.prints.indexOf(keep)}`;
  commit(o);
}
document.addEventListener('pointerdown', (e) => {
  const grip = e.target.closest?.('.lgrip');
  if (!grip || e.button > 0) return;
  e.preventDefault();
  grip.focus({ preventScroll: true });
  const list = grip.closest('.lrows');
  const rows = [...list.children];
  const row = grip.closest('.lrow');
  const from = rows.indexOf(row);
  const step = row.offsetHeight;
  const y0 = e.clientY;
  const still = calm();
  const shifts = new Map();
  let to = from;
  let dy = 0;
  grip.setPointerCapture(e.pointerId);
  list.classList.add('dragging');
  row.classList.add('lift');
  if (!still) M.animate(row, { scale: 1.02 }, SPRING_FAST);
  const move = (ev) => {
    dy = Math.max(-from * step, Math.min((rows.length - 1 - from) * step, ev.clientY - y0));
    to = Math.max(0, Math.min(rows.length - 1, from + Math.round(dy / step)));
    M.animate(row, { y: dy }, { duration: 0 });
    rows.forEach((r, n) => {
      if (r === row) return;
      const shift = from < to && n > from && n <= to ? -step : from > to && n < from && n >= to ? step : 0;
      if (shifts.get(r) === shift) return;
      shifts.set(r, shift);
      M.animate(r, { y: shift }, still ? { duration: 0 } : SPRING);
    });
  };
  const up = () => {
    grip.removeEventListener('pointermove', move);
    grip.removeEventListener('pointerup', up);
    grip.removeEventListener('pointercancel', up);
    const order = rows.map((r) => Number(r.dataset.k));
    order.splice(to, 0, ...order.splice(from, 1));
    const land = M.animate(row, { y: (to - from) * step, scale: 1 }, still ? { duration: 0 } : SPRING);
    land.then(() => {
      list.classList.remove('dragging');
      row.classList.remove('lift');
      if (to !== from) layerCommit(row, order);
    });
  };
  grip.addEventListener('pointermove', move);
  grip.addEventListener('pointerup', up);
  grip.addEventListener('pointercancel', up);
});
/* Стрелки на точках: строка и сосед меняются местами на пружине, потом — новый порядок */
document.addEventListener('keydown', (e) => {
  const grip = e.target.closest?.('.lgrip');
  if (!grip || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') || grip.dataset.busy) return;
  e.preventDefault();
  const rows = [...grip.closest('.lrows').children];
  const row = grip.closest('.lrow');
  const from = rows.indexOf(row);
  const to = from + (e.key === 'ArrowUp' ? -1 : 1);
  if (to < 0 || to >= rows.length) return;
  const order = rows.map((r) => Number(r.dataset.k));
  order.splice(to, 0, ...order.splice(from, 1));
  if (calm()) { layerCommit(row, order); return; }
  grip.dataset.busy = '1';
  const step = row.offsetHeight * (to - from);
  M.animate(rows[to], { y: -step }, SPRING);
  M.animate(row, { y: step }, SPRING).then(() => layerCommit(row, order));
});
function printDrawer(o, it) {
  const i = ui.sel;
  /* Без выбранного нанесения (i = -1) панель открыта на виде: холст с «+», настройки — после «+» */
  const p = it.prints[i];
  const z = p && zoneOf(it, p.zone);
  const t = p && techOf(p.tech);
  const cur = p && techPrice(it, p, p.tech);
  const notes = p && printNotes(it, p, i);
  const pr = priceOf(it);
  /* Строка мест изделия: отмеченные открывают своё нанесение, пунктирные «+» добавляют место */
  const places = ['front', 'back'].flatMap((v) => zonesFor(it.flat, v)).map((zz) => {
    const ks = it.prints.flatMap((x, k) => (x.zone === zz.id ? [k] : []));
    const k0 = ks.includes(i) ? i : ks[ks.length - 1];
    return ks.length
      ? `<button type="button" class="group" id="dp-${k0}" aria-pressed="${ks.includes(i)}" data-act="popen" data-i="${k0}"${ks.length > 1 ? ` aria-label="${zoneName(it, zz.id)}: ${ks.length} ${plural(ks.length, 'слой', 'слоя', 'слоёв')}"` : ''}>${zoneName(it, zz.id)}${ks.length > 1 ? `<span class="lcount" aria-hidden="true">${ks.length}</span>` : ''}</button>`
      : `<button type="button" class="group zadd" data-act="zone" data-z="${zz.id}" aria-label="Добавить нанесение: ${zoneName(it, zz.id)}">${I.plus}${zoneName(it, zz.id)}</button>`;
  }).join('');
  const others = `<div class="groups dprints" role="group" aria-label="Места нанесения" data-pill="dprint"><span class="gpill" aria-hidden="true"></span>${places}</div>`;
  return `<div class="dscrim" data-act="pclose"></div>
  <section class="drawer" role="dialog" aria-modal="true" aria-labelledby="dr-t">
    <header class="dhead">
      <h2 id="dr-t">Нанесения</h2>
      <button type="button" class="iconbtn" id="dr-x" data-act="pclose" aria-label="Закрыть панель">${I.close}</button>
    </header>
    ${others}
    <div class="dbody">
      <div class="dstage">
        <div class="dcanvas">
        <div class="canvas">${garmentSvg(it, ui.zoneView, 'edit')}</div>
          ${ui.copyMenu && p ? copyMenu(it) : ''}
          <div class="dzoom" role="group" aria-label="Масштаб">
            <button type="button" id="dz-m" data-act="zoom" data-d="-1" aria-label="Отдалить"${ui.zoom ? '' : ' aria-disabled="true"'}>${I.minus}</button>
            <button type="button" id="dz-0" data-act="zoom" data-d="0" aria-label="Масштаб ${ZOOMS[ui.zoom || 0] * 100}%, показать изделие целиком"${ui.zoom ? '' : ' aria-disabled="true"'}>${ZOOMS[ui.zoom || 0] * 100}%</button>
            <button type="button" id="dz-p" data-act="zoom" data-d="1" aria-label="Приблизить${p ? ' к макету' : ''}"${ui.zoom === ZOOMS.length - 1 ? ' aria-disabled="true"' : ''}>${I.plus}</button></div>
          <button type="button" class="dlook" id="dr-look" data-act="marks" title="${ui.marks ? 'Убрать размеры и места, чтобы увидеть изделие как в жизни' : 'Вернуть размеры и места нанесения'}">${ui.marks ? `${I.eyeoff} Скрыть разметку` : `${I.eye} Показать разметку`}</button></div>
</div>
      <div class="dside">
      ${!p ? `<div class="dblock"><span class="label">Нанесение не выбрано</span><p class="hint">Отметьте место в&nbsp;строке сверху или нажмите «+» на&nbsp;изделии&nbsp;— появятся макет, техника и&nbsp;расположение. Мест можно выбрать сколько угодно.</p></div>` : `
      ${it.prints.filter((x) => x.zone === p.zone).length > 1 ? layersBlock(it, p) : `<div class="dblock">${stepLabel(1, 'Макет', !!p.logo)}${artBlock(it, p)}${p.logo ? `<button type="button" class="pmore" id="pm-more" data-act="pmore">${I.plus}Ещё макет на&nbsp;это место</button>` : ''}</div>`}
      <div class="dblock">${stepLabel(2, 'Техника', !printIssues(it, p).length && !cur.notes.includes('print_too_big')).replace(/<\/span>$/, `${p.note || ui.noteOpen === p ? '' : `<button type="button" class="pnotebtn" id="pn-open" data-act="pnote" aria-label="Добавить комментарий к нанесению" title="Комментарий к нанесению">${icon('comment')}<span>Комментарий</span></button>`}</span>`)}
        ${techChips(it, p, i)}${notes ? `<div class="pnotes">${notes}</div>` : ''}<div class="pfields">${techFields(it, p, i)}</div></div>
      <div class="dblock">${stepLabel(3, 'Расположение', !printIssues(it, p).length)}<div id="place">${placeBlock(it, p)}</div></div>`}
      </div>
    </div>
    <footer class="dfoot">
      <dl class="dsum">${p ? `<dt>Это нанесение</dt><dd>${cur.unit ? `+${rub(cur.unit)} за&nbsp;штуку` : '—'}</dd>` : ''}
        ${pr?.unit ? `<dt>Цена позиции за&nbsp;штуку</dt><dd><b>${rub(pr.unit)}</b></dd><dt class="dtotal">Итог за&nbsp;тираж, ${qtyOf(it)}&nbsp;шт</dt><dd class="dtotal">${rub(pr.total)}</dd>` : ''}</dl>
      ${pr?.unit ? `<p class="dsumline" aria-hidden="true">${p && cur.unit ? `<span>+${rub(cur.unit)} за&nbsp;штуку</span>` : ''}<span>позиция <b>${rub(pr.unit)}</b></span></p>` : ''}
      <div class="dacts">${p ? `<button type="button" class="btn ghost" data-act="pdel" data-i="${i}">Удалить</button>` : ''}<button type="button" class="btn primary" data-act="pclose">Готово</button></div>
    </footer>
  </section>`;
}
function itemTab(o, it, locked) {
  ui.secItem = it.key;
  const st = steps(it);
  const firstTodo = st.find((s) => !s.ok)?.id;
  const def = (id) => (id === firstTodo);
  const q = qtyOf(it);
  /* Открытый раздел «Модель» — сразу каталог: выбранная модель отмечена, замена в один клик.
     У выбранной модели каталог открывается на её группе */
  const sku = skuOf(it.sku);
  if (sku && ui.groupItem !== it.key) { ui.group = sku.category; ui.groupItem = it.key; }
  const groupSkus = SKUS.filter((s) => !ui.group || s.category === ui.group);
  const groups = [[null, 'Все', SKUS.length], ...CATS.map((c) => [c.id, c.name, SKUS.filter((s) => s.category === c.id).length]).filter(([, , n]) => n)];
  /* «от» — getSkuFromPrice прода: ставка наценки самой большой ступени тиража */
  const fromPrice = (s) => R.getSkuFromPrice(R.PRICES, s, null, FABRICS, R.TRIM_CATALOG_DEFAULT, R.DEFAULT_USD_RATE);
  const skuTile = (s) => {
    const f = flatOfSku(s);
    const on = it.sku === s.code;
    return f
      ? `<button type="button" class="tile" data-act="pick" data-f="${s.code}" aria-pressed="${on}"><span class="pic"><img src="${FLAT(f)}" alt="" loading="lazy">${on ? `<span class="picked" aria-hidden="true">${I.tick}</span>` : ''}</span><b>${s.name}</b><small>${s.code}, от&nbsp;${rub(fromPrice(s))}</small></button>`
      : `<button type="button" class="tile" aria-disabled="true" title="Нет силуэта в справочнике флэтов"><span class="pic nopic">Нет силуэта</span><b>${s.name}</b><small>${s.code}, от&nbsp;${rub(fromPrice(s))}</small></button>`;
  };
  const custom = it.mode === 'custom';
  const model = locked ? `<div class="chosen"><span class="pic"><img src="${custom && it.customPic?.src ? it.customPic.src : FLAT(it.flat)}" alt=""></span><div><b>${modelName(it)}</b><p>${it.sku}, ${CATS.find((c) => c.id === sku.category)?.name}${custom ? ', основа для расчёта' : ''}</p></div></div>`
    : `<div class="seg modeseg" role="group" aria-label="Режим модели"><button type="button" data-act="mode" data-v="base" aria-pressed="${!custom}">База</button><button type="button" data-act="mode" data-v="custom" aria-pressed="${custom}">Кастом</button></div>
       ${custom ? `<p class="label">Кастом: изделие делаем по&nbsp;вашему превью. Ниже — вид изделия и&nbsp;модель как основа: от&nbsp;неё ткань, размерная сетка, места нанесения и&nbsp;цена.</p>
       ${attachBox('preview', it.customPic, 'Превью изделия')}` : ''}
       <div class="groups" role="group" aria-label="Группы изделий"><span class="gpill" aria-hidden="true"></span>${groups.map(([k, n, c]) => `<button type="button" class="group" aria-pressed="${ui.group === k}" data-act="group" data-k="${k ?? ''}">${n} <small>${c}</small></button>`).join('')}</div>
       ${ui.group ? `<div class="grid">${groupSkus.map(skuTile).join('')}</div>` : LAYERS.map(([name, ids]) => `<h4 class="layer">${name}</h4><div class="grid">${SKUS.filter((x) => ids.includes(x.category)).map(skuTile).join('')}</div>`).join('')}`;
  /* Ткань и цвет: ступени плотности — по категории модели (fabricDensity.ts), ткани — из каталога для категории,
     палитра — у поставщика ткани */
  const fab = fabricOf(it);
  const dGroups = sku ? densityGroups(it) : null;
  const tierKey = it.tier ?? (fab ? R.densityTier(sku.category, fab.density) ?? 'standard' : (dGroups?.find((g) => g.tier === 'standard') ?? dGroups?.[0])?.tier);
  const fabricList = dGroups ? dGroups.find((g) => g.tier === tierKey)?.fabrics ?? [] : sku ? fabricsFor(it) : [];
  const pickedColor = colorName(it) || null;
  const palette = paletteOf(it);
  const missCount = palette.filter((c) => c.miss).length;
  const issue = colorIssue(it);
  const fabric = !sku ? '<p class="label">Сначала выберите модель: ткани зависят от неё.</p>' : `
    ${dGroups && dGroups.length > 1 ? `<div class="groups" role="group" aria-label="Плотность ткани" data-pill="tier"><span class="gpill" aria-hidden="true"></span>${dGroups.map((g) => `<button type="button" class="group" aria-pressed="${tierKey === g.tier}" data-act="tier" data-i="${g.tier}">${R.TIER_LABELS[g.tier]} <small>${g.range.replace(' ', '&nbsp;')}</small></button>`).join('')}</div>` : ''}
    <div class="fabrics">${fabricList.map((f) => {
      const on = it.fabric === f.code;
      return `<button type="button" class="ftile" aria-pressed="${on}" data-act="fabric" data-i="${f.code}">${on ? `<span class="picked" aria-hidden="true">${I.tick}</span>` : ''}<b>${f.name.replace(/(\d)-/g, '$1‑')}</b><span class="mix">${f.composition}</span><span class="fmeta"><span class="gsm">${f.density}&nbsp;г/м²</span>${f.supplier}</span></button>`;
    }).join('')}</div>
    <div class="colors">
      <p class="label" id="color-l">Цвет${pickedColor ? `: <b>${pickedColor}</b>` : ''}${palette.length ? `<span class="from">палитра «${supplierOf(it)?.name}», ${palette.length}&nbsp;цветов</span>` : ''}</p>
      ${issue ? `<p class="cwarn" role="status">${pickedColor}: ${issue}. Выберите другой цвет</p>` : ''}
      ${colorPicker(it, palette)}
      ${missCount ? `<p class="cnote">Нет в&nbsp;${fab.density}&nbsp;г/м²: ${palette.filter((c) => c.miss).map((c) => `${c.name} (есть в&nbsp;${R.colorDensitiesText(c)}&nbsp;г/м²)`).join(', ')}</p>` : ''}
    </div>`;
  /* Размеры: клетка на размер с −/+; под сеткой — шкала ступеней наценки и цена за штуку на следующей ступени */
  const nextStep = MARKUP_TIERS.find((t) => t > q);
  const unitNow = unitOf(it);
  const unitNext = nextStep && unitOf(it, nextStep);
  const qtyNote = !q ? `Цена падает с тиражом ступенями: ${SCALE_TIERS.join(', ')}&nbsp;шт`
    : !unitNow ? `Следующая ступень цены — от&nbsp;${nextStep}&nbsp;шт`
    : nextStep ? `Сейчас <span class="nw">${rub(unitNow)}/шт</span>, от&nbsp;${nextStep}&nbsp;шт&nbsp;— <span class="nw">${rub(unitNext)}/шт</span>, ещё&nbsp;${nextStep - q}&nbsp;шт`
    : `<span class="nw">${rub(unitNow)}/шт</span>&nbsp;— самая низкая ступень`;
  const sizes = `<div class="sizes">${sizesFor(it).map((s) => `<div class="size ${it.sizes[s] ? 'has' : ''}${s === ONE ? ' one' : ''}">
      <label for="sz-${s.replace(' ', '')}">${sizeLabel(s)}</label>
      <input id="sz-${s.replace(' ', '')}" inputmode="numeric" placeholder="0" value="${it.sizes[s] || ''}" data-act="size" data-s="${s}" aria-describedby="qty-total">
      <span class="step"><button type="button" data-act="size-step" data-s="${s}" data-d="-1" aria-label="${sizeLabel(s)}: меньше на 1" ${it.sizes[s] ? '' : 'disabled'}>${I.minus}</button><button type="button" data-act="size-step" data-s="${s}" data-d="1" aria-label="${sizeLabel(s)}: больше на 1">${I.plus}</button></span>
    </div>`).join('')}</div>
    <div class="qtybar">
      <div class="qtyhead"><span id="qty-total">Тираж: <b>${q}&nbsp;шт</b></span><span class="qtydisc">${qtyNote}</span></div>
      <div class="qtrack" aria-hidden="true"><i style="width:${scalePos(q).toFixed(2)}%" data-key="${it.key}"></i>${SCALE_TIERS.map((t) => `<span class="qmark ${q >= t ? 'on' : ''}" style="left:${scalePos(t).toFixed(2)}%"><em>${t}</em></span>`).join('')}</div>
    </div>
    ${unitOf(it) ? `<details class="tdet ipc"><summary>Цена позиции: ${rub(unitOf(it))} за&nbsp;шт</summary>${priceCard(it, true)}</details>` : ''}`;
  const prints = printsSection(o, it, locked);
  /* Обработки — свои у изделия, из калькулятора; цена идёт в себестоимость изделия, на неё ложатся накладные и наценка */
  const works = extrasFor(it);
  const has = (c) => it.extras.includes(c);
  const lace = has(LACE) ? `<div class="xsub"><p class="label">Шнур</p>
      <div class="field"><label for="lace-n">Описание шнура</label><textarea class="input" id="lace-n" data-act="xnote" data-k="laceNote" placeholder="Форма, ширина, длина, цвет, наконечники">${esc(it.laceNote)}</textarea><span class="hint">Видов шнура в&nbsp;справочнике нет: опишите словами и&nbsp;приложите фото с&nbsp;сайта поставщика или с&nbsp;телефона.</span></div>
      ${attachBox('lace', it.laceImg, 'Фото шнура')}</div>` : '';
  const grom = works.find((e) => isGrommet(e.code) && has(e.code));
  const grommet = grom ? `<div class="xsub"><p class="label" id="grom-l">${grom.name}: только круглые, цвет</p>
      <div class="seg" role="group" aria-labelledby="grom-l">${GROMMET_COLORS.map((c) => `<button type="button" aria-pressed="${(it.grommet ?? 'black') === c.id}" data-act="grommet" data-id="${c.id}">${c.name}</button>`).join('')}</div>
      ${it.grommet === 'other' ? `<div class="field"><label for="grom-c">Цвет люверсов</label><input class="input" id="grom-c" data-act="xnote" data-k="grommetOther" value="${esc(it.grommetOther)}" placeholder="Например, под цвет изделия"><span class="hint">Люверсы заказывают с&nbsp;покраской в&nbsp;нужный цвет.</span></div>` : ''}</div>` : '';
  const extras = works.length ? `<div class="opts">${works.map((e) => `<button type="button" class="opt" aria-pressed="${has(e.code)}" data-act="extra" data-id="${esc(e.code)}"><span class="box">${has(e.code) ? I.tick : ''}</span><span><b>${e.name}</b><small>${hwNote(e)}</small></span></button>`).join('')}</div>${lace}${grommet}`
    : `<p class="label">${sku ? 'У этой модели обработок в&nbsp;калькуляторе нет.' : 'Сначала выберите модель: обработки у&nbsp;каждого изделия свои.'}</p>`;
  /* Дополнительная кастомизация — варка, напыление, дистресс готового изделия */
  const looksList = customsFor(it);
  const looks = `<div class="opts">${looksList.map((c) => `<button type="button" class="opt" aria-pressed="${it.looks.includes(c.id)}" data-act="look" data-id="${c.id}"><span class="box">${it.looks.includes(c.id) ? I.tick : ''}</span><span><b>${c.name}</b><small>цена не&nbsp;задана</small></span></button>`).join('')}</div>
    ${it.looks.length ? `<div class="field"><label for="looks-n">Как сделать</label><textarea class="input" id="looks-n" data-act="xnote" data-k="looksNote" placeholder="Цвет и степень варки, места напыления и дистресса">${esc(it.looksNote)}</textarea><span class="hint">Цены на&nbsp;эти работы пока нет: в&nbsp;цену позиции не&nbsp;входят, уточните у&nbsp;технолога.</span></div>` : ''}`;
  /* Бирки: брендовая — вид с фиксированной ценой или «Кастом»; остальные — библиотека бирок (seeds.ts) */
  const labelOf = (type) => it.labels.find((l) => l.type === type);
  const priceNote = (price) => (price == null ? 'цена не&nbsp;задана' : price ? `+${rub(price)} за&nbsp;штуку` : 'без доплаты');
  const labelOpt = (type, variant, name, price, on) => `<button type="button" class="opt" aria-pressed="${on}" data-act="label" data-type="${type}" data-v="${variant}">${variant ? '<span class="radio"></span>' : `<span class="box">${on ? I.tick : ''}</span>`}<span><b>${name}</b><small>${priceNote(price)}</small></span></button>`;
  const brand = labelOf('brand');
  const brandBox = `<div class="lkind"><p class="label">Брендовая бирка</p>
    <div class="opts">${BRAND_KINDS.map((b) => `<button type="button" class="opt" aria-pressed="${brand?.mat === b.id}" data-act="brand" data-id="${b.id}"><span class="radio"></span><span><b>${b.name}</b><small>${b.id === 'custom' ? 'цена вручную' : priceNote(BRAND_PRICE[b.id])}</small></span></button>`).join('')}</div>
    ${brand ? `<div class="xsub">
      ${brand.mat === 'custom' ? `<div class="field"><label for="brand-p">Цена бирки, ₽ за&nbsp;штуку</label><input class="input" id="brand-p" inputmode="decimal" data-act="brand-price" value="${esc(brand.price)}" aria-describedby="brand-ph" ${brandPrice(brand) == null ? 'aria-invalid="true"' : ''}><span class="hint" id="brand-ph">${brandPrice(brand) == null ? 'Укажите цену: без неё бирка не&nbsp;войдёт в&nbsp;цену позиции.' : 'Войдёт в&nbsp;цену позиции.'}</span></div>`
        : BRAND_PRICE[brand.mat] == null ? '<p class="hint">Цена этого вида ещё не&nbsp;задана: в&nbsp;цену позиции бирка пока не&nbsp;входит.</p>' : ''}
      ${attachBox('label', brand.img, 'Макет или картинка бирки')}
      <div class="field"><label for="brand-n">Комментарий к&nbsp;бирке</label><textarea class="input" id="brand-n" data-act="brand-note" placeholder="Размер, цвет, где пришить">${esc(brand.note)}</textarea></div>
    </div>` : ''}</div>`;
  const labels = brandBox + LIB.kinds.filter((k) => k.active !== false && k.type !== 'brand').map((k) => {
    const cur = labelOf(k.type);
    const vs = k.variants.filter((v) => v.active !== false);
    if (!vs.length) return `<div class="lkind">${labelOpt(k.type, '', k.name, labelPrice({ type: k.type }), !!cur)}</div>`;
    return `<div class="lkind"><p class="label">${k.name}</p><div class="opts">${vs.map((x) => labelOpt(k.type, x.id, x.name, labelPrice({ type: k.type, variant: x.id }), cur?.variant === x.id)).join('')}</div></div>`;
  }).join('');
  const packNote = (p) => (p.price ? `+${rub(p.price)} за&nbsp;штуку${p.key === 'zip-print' ? ', шелкография' : ''}` : p.price === 0 ? 'без доплаты' : 'цена не&nbsp;задана');
  const packs = `<div class="opts">${PACKS.map((p) => `<button type="button" class="opt" aria-pressed="${it.pack === p.key}" data-act="pack" data-id="${p.key}"><span class="radio"></span><span><b>${p.name}</b><small>${packNote(p)}</small></span></button>`).join('')}</div>
    ${it.pack === 'zip-print' ? zipBagBox(it) : ''}
    ${it.pack === 'other' ? `<div class="xsub">
      <div class="field"><label for="pack-n">Описание упаковки <span class="req">обязательно</span></label><textarea class="input" id="pack-n" data-act="xnote" data-k="packNote" aria-required="true" aria-describedby="pack-nh" placeholder="Что за упаковка, из чего, у кого заказываем">${esc(it.packNote)}</textarea><span class="hint" id="pack-nh">Тубусы, коробки и другая упаковка. Цены нет: её считают по&nbsp;описанию.</span></div>
      ${attachBox('pack', it.packArt, 'Макет упаковки')}</div>` : ''}`;
  const tz = `<div class="field"><label for="tzn">Особенности кроя и пошива</label><textarea class="input" id="tzn" data-act="notes" placeholder="Например: удлинить рукав на 3 см, двойная строчка по низу">${esc(it.notes)}</textarea><span class="hint">Попадёт в ТЗ отдельной строкой для цеха.</span></div>`;

  return `<div class="work">
    <div class="col">
      ${itemsList(o, it)}
      ${itemPreview(o, it, locked)}
      <div class="card secs">
      ${sec('model', 1, 'Модель', it.sku ? [modelName(it), it.sku] : [], model, { done: st[0].ok, open: def('model') || !it.sku, empty: 'Выберите модель' })}
      ${sec('fabric', 2, 'Ткань и цвет', [fab && `${fab.name}, ${fab.density} г/м²`, pickedColor].filter(Boolean), fabric + (sku ? stdHelp('fabric', 'Ткань и палитра') : ''), { done: st[1].ok, open: def('fabric'), empty: 'Не выбраны' })}
      ${sec('sizes', 3, 'Размеры и тираж', q ? [`${q} шт`, ...SIZES.filter((s) => it.sizes[s]).map((s) => `${sizeLabel(s)} ${it.sizes[s]}`)] : [], sizes, { done: st[2].ok, open: def('sizes'), empty: 'Тираж не задан' })}
      ${sec('prints', 4, 'Нанесения', it.prints.map((p) => `${zoneName(it, p.zone)}, ${techName(p.tech)}`), prints, { done: it.prints.length > 0, empty: 'Без нанесений' })}
      ${sec('extras', 5, 'Обработки', it.extras.map((c) => esc(extraText(it, c))), extras, { done: it.extras.length > 0, empty: 'Без обработок' })}
      ${looksList.length ? sec('looks', 6, 'Дополнительная кастомизация', it.looks.map(customName), looks, { done: it.looks.length > 0, empty: 'Без кастомизации' }) : ''}
      ${sec('labels', looksList.length ? 7 : 6, 'Бирки', it.labels.map(labelText), labels, { done: it.labels.length > 0, empty: 'Без бирок' })}
      ${sec('tz', looksList.length ? 8 : 7, 'Крой и пошив для ТЗ', it.notes ? ['Есть особенности'] : [], tz, { done: !!it.notes, empty: 'Как в модели' })}
      ${sec('pack', looksList.length ? 9 : 8, 'Упаковка позиции', [packName(it.pack)], packs, { done: packReady(it) && it.pack !== 'none', empty: 'Без упаковки' })}
      </div>
    </div>
    ${orderSide(o, it, locked)}
  </div>
  ${ui.drawer && !locked && (it.prints[ui.sel] || ui.sel === -1) ? printDrawer(o, it) : ''}
  ${ui.cdrawer && !locked ? clientDrawer(o) : ''}`;
}

/* Срок — как в КП прода (kpDocument.ts): наибольший по техникам нанесения, METHOD_LEAD_DAYS */
function leadHint(o) {
  const d = R.leadDaysOf(o.items.flatMap((it) => it.prints.map((p) => p.tech)));
  return d ? `Ориентировочный срок по технике нанесения — ${d}&nbsp;${plural(d, 'рабочий день', 'рабочих дня', 'рабочих дней')}` : '';
}
const STD_TIPS = {
  fabric: [`Плотность «Стандарт»: футболки, лонгсливы и поло — 180–215&nbsp;г/м², худи, свитшоты, штаны — 320–360&nbsp;г/м².`, 'Палитра — у поставщика ткани: у тканей Медас — Медастекс, у остальных — Коттонпром.'],
};
/* Подсказки раздела — строкой-кнопкой в конце его тела */
const stdHelp = (step, title) => `<div class="sectips"><button type="button" class="btn ghost sm tipbtn" popovertarget="tips-${step}">${I.help} Подсказки</button>
  <div class="tipspop" id="tips-${step}" popover="manual"><h3>${title}</h3>
  <ul class="tips">${STD_TIPS[step].map((t) => `<li>${t}</li>`).join('')}</ul>
  <button type="button" class="btn ghost sm" data-act="help">Помощь менеджера</button></div></div>`;
/* Окно подсказок встаёт под свою кнопку, левым краем к ней, и не выходит за экран; координаты страницы — прокручивается вместе с ней */
document.addEventListener('toggle', (e) => {
  const pop = e.target;
  if (!pop.classList?.contains('tipspop') || e.newState !== 'open') return;
  const r = document.querySelector(`[popovertarget="${pop.id}"]`).getBoundingClientRect();
  const w = pop.offsetWidth;
  pop.style.left = `${scrollX + Math.min(Math.max(16, r.left), innerWidth - w - 16)}px`;
  pop.style.top = `${scrollY + r.bottom + 8}px`;
}, true);

/* ── Изделие на холсте: SVG в единицах флэта, разметка — в мм ─────── */
let svgUid = 0;
function printBox(G, z, p) {
  const w = p.w / G.mm;
  const h = hOf(p) / G.mm;
  if (z.type === 'sleeve') {
    const s = sleeveAxis(G, z.side);
    const d = p.y / G.mm + h / 2;
    const cx = s.A[0] + s.u[0] * d;
    const cy = s.A[1] + s.u[1] * d;
    const deg = (Math.atan2(s.u[1], s.u[0]) * 180) / Math.PI - 90;
    const rot = G.hemDeg != null ? G.hemDeg * -z.side : deg > 90 ? deg - 180 : deg <= -90 ? deg + 180 : deg;
    return { x: cx - w / 2, y: cy - h / 2, w, h, cx, cy, rot: rot + (p.rot || 0), s };
  }
  const x = G.cx + p.x / G.mm - w / 2;
  const y = G.neckY + p.y / G.mm;
  return { x, y, w, h, cx: x + w / 2, cy: y + h / 2, rot: p.rot || 0 };
}
const rectAt = (b, cls, extra = '') => `<rect class="${cls}" x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="${Math.min(b.w, b.h) * 0.06}"${extra}/>`;
function logoSvg(p, b) {
  if (p.logo && p.flip) {
    const [sx, sy] = p.flip === 'h' ? [-1, 1] : [1, -1];
    return `<g transform="translate(${b.cx} ${b.cy}) scale(${sx} ${sy}) translate(${-b.cx} ${-b.cy})">${logoSvg({ ...p, flip: null }, b)}</g>`;
  }
  if (!p.logo) return `${rectAt(b, 'nolg')}<text class="nolgt" x="${b.cx}" y="${b.cy}" font-size="${Math.min(b.h * 0.4, b.w * 0.16)}" text-anchor="middle" dominant-baseline="central">нет макета</text>`;
  if (p.logo.kind === 'img') return imgCropped(p.logo, b);
  const ink = textInk(p.logo.text);
  const k = b.h / ink.h;
  const sx = b.w / ink.w;
  return `<text class="lgt" x="${b.x + ink.left * sx}" y="${b.y + ink.asc * k}" font-size="${100 * k}" textLength="${ink.adv * sx}" lengthAdjust="spacingAndGlyphs" style="fill:${p.logo.color}">${esc(p.logo.text)}</text>`;
}
function pill(x, y, text, fs, anchor = 'middle') {
  const w = [...text].length * fs * 0.58 + fs * 0.9;
  const x0 = anchor === 'middle' ? x - w / 2 : anchor === 'end' ? x - w : x;
  return `<g class="pill"><rect x="${x0}" y="${y - fs * 0.78}" width="${w}" height="${fs * 1.56}" rx="${fs * 0.78}"/><text x="${x0 + w / 2}" y="${y}" font-size="${fs}" text-anchor="middle" dominant-baseline="central">${text}</text></g>`;
}
/* Размерные и выносные линии — без подложки; на тёмной ткани они светлые (класс dark у холста) */
const dimLine = (x1, y1, x2, y2) => `<line class="dim" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" marker-start="url(#MK)" marker-end="url(#MK)"/>`;
const extLine = (x1, y1, x2, y2) => `<line class="ext" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
/* clear — у макета кнопки правки: размерная линия отступа отходит дальше, мимо корзины */
function marksSvg(it, G, p, fs, clear = false) {
  const z = ZONE(p.zone);
  const pb = printBox(G, z, p);
  const { v, h } = offsets(G, z, p);
  /* Размерные линии — до краёв повёрнутого макета */
  const e = rotExt(p);
  const b = { ...pb, x: pb.cx - e.hw / G.mm, y: pb.cy - e.hh / G.mm, w: (2 * e.hw) / G.mm, h: (2 * e.hh) / G.mm };
  if (z.type === 'sleeve') {
    /* От края рукава вдоль оси: от нижнего края макета до манжеты */
    const { A, u, lenMm } = b.s;
    const out = z.side < 0 ? [-u[1], u[0]] : [u[1], -u[0]];
    const at = (mm) => [A[0] + (u[0] * mm) / G.mm, A[1] + (u[1] * mm) / G.mm];
    const E = at(e.cy + e.hh);
    const C = at(lenMm);
    const k = fs * 1.6;
    const cuff = extLine(C[0] - out[0] * k * 1.3, C[1] - out[1] * k * 1.3, C[0] + out[0] * k, C[1] + out[1] * k);
    const label = pill((E[0] + C[0]) / 2 + out[0] * fs * 2.2, (E[1] + C[1]) / 2 + out[1] * fs * 2.2, `${v.mm} мм`, fs);
    return `${cuff}${dimLine(E[0] + out[0] * fs * 0.6, E[1] + out[1] * fs * 0.6, C[0] + out[0] * fs * 0.6, C[1] + out[1] * fs * 0.6)}${label}`;
  }
  const hemY = G.neckY + G.hemMm / G.mm;
  const refY = v.from === 'hem' ? hemY : v.from === 'placket' ? G.neckY + G.placketMm / G.mm : G.neckY;
  const edgeY = v.from === 'hem' ? b.y + b.h : b.y;
  /* Вертикальная стрелка: у левой груди — снаружи, у сдвинутого влево макета — со стороны центра, не на рукаве */
  const right = z.id === 'lchest' || p.x < -5;
  const gap = clear ? fs * 2.8 : fs * 0.9;
  const ax = right ? b.x + b.w + gap : b.x - gap;
  const tip = ax + (right ? fs * 0.5 : -fs * 0.5);
  const vert = `${extLine(G.cx, refY, tip, refY)}${extLine(b.x + (right ? b.w : 0), edgeY, tip, edgeY)}${dimLine(ax, refY, ax, edgeY)}${pill(tip, (refY + edgeY) / 2, `${v.mm} мм${v.from === 'neck' ? '' : ` ${v.name}`}`, fs, right ? 'start' : 'end')}`;
  /* Горизонтальная — под макетом, а у макета, отмеренного от низа, — над ним: под ним стрелка до низа */
  const below = v.from === 'hem' ? b.y - (clear ? fs * 3.4 : fs * 1.4) : b.y + b.h + (clear ? fs * 3.4 : fs * 1.4);
  const up = v.from === 'hem' ? -1 : 1;
  if (h.from === 'mid') return `${vert}${extLine(G.cx, refY, G.cx, below - up * fs * 0.8)}${pill(G.cx, below, 'по центру', fs * 0.86)}`;
  /* От чего меряем по ширине и до какого края макета */
  const [x0, x1] = h.from === 'side'
    ? [G.cx + (h.side * seamRoomMm(G, p)) / G.mm, h.side > 0 ? b.x + b.w : b.x]
    : [G.cx, h.from === 'shift' ? b.cx : h.side > 0 ? b.x : b.x + b.w];
  const tick = h.from === 'side' ? extLine(x0, below - fs * 1.2, x0, below + fs * 0.4) : extLine(G.cx, refY, G.cx, below + fs * 0.4);
  const text = h.mm < 0 ? `−${-h.mm} мм` : `${h.mm} мм${h.from === 'side' || h.from === 'zip' ? ` ${h.name.replace(/ (справа|слева)$/, '')}` : ''}`;
  return `${vert}${tick}${dimLine(x0, below, x1, below)}${pill((x0 + x1) / 2, below + up * fs * 1.3, text, fs)}`;
}
/* Поворот в −180…180°, у 0, ±90 и 180 — магнит 4° */
function snapRot(r) {
  const v = ((((r + 180) % 360) + 360) % 360) - 180;
  const near = [-180, -90, 0, 90, 180].find((x) => Math.abs(v - x) <= 4);
  return near == null ? Math.round(v) : near === -180 ? 180 : near;
}
/* Ширина с шагом 10 мм в пределах техники и зоны. Левый верхний угол стоит на месте, у рукава — центр */
function resizePrint(it, p, w) {
  const nw = Math.min(Math.max(10, Math.round(w / 10) * 10), sizeLimit(it, p).maxW);
  if (ZONE(p.zone).type === 'sleeve') p.y += (p.w - nw) / arOf(p.logo) / 2;
  else p.x += (nw - p.w) / 2;
  p.w = nw;
  return clampPrint(it, p);
}
/* Кнопки выбранного макета, как в конструкторе Studio: поворот сверху на «ножке», корзина справа сверху,
   размер справа снизу. Стоят у повёрнутых углов, но сами не поворачиваются. upx — единиц флэта в пикселе экрана */
function handleSvg(p, b, upx) {
  const a = (b.rot * Math.PI) / 180;
  const at = (lx, ly) => [b.cx + lx * Math.cos(a) - ly * Math.sin(a), b.cy + lx * Math.sin(a) + ly * Math.cos(a)];
  const out = 10 * upx;
  /* Видно 20 px; место для пальца — 44 px, для мыши — 30 px, чтобы не перехватывать перетаскивание самого макета */
  const hit = matchMedia('(pointer: coarse)').matches ? 22 : 15;
  const [hx, hy] = at(b.w / 2 + out, b.h / 2 + out);
  const [tx, ty] = at(0, -b.h / 2);
  const [rx, ry] = at(0, -b.h / 2 - 26 * upx);
  const [dx, dy] = at(b.w / 2 + out, -b.h / 2 - out);
  const [cx, cy] = at(-b.w / 2 - out, -b.h / 2 - out);
  const [fx, fy] = at(-b.w / 2 - out, b.h / 2 + out);
  const flipName = { h: 'Отразить по вертикали', v: 'Убрать отражение' }[p.flip] ?? 'Отразить по горизонтали';
  const mode = drag && ui.sel === drag.i ? drag.mode : null;
  const fs = 13 * upx;
  const label = mode === 'size' ? pill(hx + 8 * upx, hy + 22 * upx, `${p.w} × ${hOf(p)} мм`, fs, 'start')
    : mode === 'rot' ? pill(rx + 20 * upx, ry, `${Math.round(p.rot || 0)}°`, fs, 'start') : '';
  const btn = (cls, x, y, act, name, icon) => `<g class="pbtn ${cls}" data-act="${act}" role="button" aria-label="${name}"><title>${name}</title>
    <circle class="pbhit" cx="${x}" cy="${y}" r="${hit * upx}"/><circle class="pbdot" cx="${x}" cy="${y}" r="${10 * upx}"/>
    <g transform="translate(${x - 6 * upx} ${y - 6 * upx}) scale(${(12 * upx) / 24})">${icon}</g></g>`;
  return `<line class="pstem" x1="${tx}" y1="${ty}" x2="${rx}" y2="${ry}"/>
    ${btn('prot', rx, ry, 'rotate', 'Повернуть', '<path d="M21 12a9 9 0 1 1-2.64-6.36L21 8"/><path d="M21 3v5h-5"/>')}
    ${btn('ptrash', dx, dy, 'pcut', 'Удалить нанесение', '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/>')}
    ${p.logo ? btn('pcopy', cx, cy, 'pcopymenu', 'Копия на другое место', '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2M14 11v6M11 14h6"/>') : ''}
    ${p.logo ? btn(`pflip${p.flip ? ' on' : ''}`, fx, fy, 'pflip', flipName, '<path d="M12 3v18"/><path d="M8 7 3 12l5 5V7Z"/><path d="M16 7l5 5-5 5V7Z"/>') : ''}
    ${btn('rsz', hx, hy, 'resize', 'Изменить размер', '<path d="M5 5 19 19M5 5h5M5 5v5M14 19h5M19 19v-5"/>')}${label}`;
}
function printSvg(it, G, p, i, edit, frames, clip, upx) {
  const z = zoneOf(it, p.zone);
  const b = printBox(G, z, p);
  const sel = edit && ui.sel === i;
  const tr = b.rot ? ` transform="rotate(${b.rot.toFixed(1)} ${b.cx} ${b.cy})"` : '';
  const frame = sel && frames ? rectAt(b, 'selbox') : edit ? rectAt(b, 'hit') : '';
  /* Заливка выбора режется швом вместе с макетом, пунктирная рамка — нет: видно, что часть макета под рукавом */
  const fill = sel && frames ? rectAt(b, 'selfill') : '';
  const handle = sel && frames ? handleSvg(p, b, upx) : '';
  const attrs = edit ? ` class="pr${sel ? ' sel' : ''}" id="pr-${i}" tabindex="0" role="button" data-act="sel-print" data-i="${i}" aria-label="${esc(`${z.name}: ${p.w} × ${hOf(p)} мм, ${placeText(it, p)}. Стрелки клавиатуры двигают макет на 5 мм, плюс и минус меняют ширину на 10 мм`)}"` : '';
  const logo = clip && z.type !== 'sleeve' ? `<g clip-path="url(#${clip})">${fill}${logoSvg(p, b)}</g>` : fill + logoSvg(p, b);
  return `<g${attrs}><g${tr}>${frame}${logo}</g>${handle}</g>`;
}
/* near — рамка выбранного макета с запасом под его кнопки: подпись и «+» свободного места рядом с ней прячутся,
   чтобы не наползать на кнопки; рамка места остаётся, и место по-прежнему можно нажать */
function addSvg(it, G, z, fs, near) {
  const p = clampPrint(it, { zone: z.id, tech: R.DEFAULT_PRINT_METHOD, ...z.def, logo: null });
  const b = printBox(G, z, p);
  const crowded = near && b.x < near.x + near.w && b.x + b.w > near.x && b.y < near.y + near.h && b.y + b.h + fs * 3 > near.y;
  const tr = b.rot ? ` transform="rotate(${b.rot.toFixed(1)} ${b.cx} ${b.cy})"` : '';
  return `<g class="zadd" tabindex="0" role="button" data-act="zone" data-z="${z.id}" aria-label="${zoneName(it, z.id)} — добавить нанесение"><title>${zoneName(it, z.id)}</title>
    <g${tr}>${rectAt(b, 'zbox')}${crowded ? '' : `<text class="zplus" x="${b.cx}" y="${b.cy}" font-size="${fs * 1.4}" text-anchor="middle" dominant-baseline="central">+</text>`}</g>
    ${crowded ? '' : `<text class="zname" x="${b.cx}" y="${b.y + b.h + fs * (z.type === 'sleeve' ? 2.4 : 1.1)}" font-size="${fs * 0.8}" text-anchor="middle">${zoneName(it, z.id)}</text>`}</g>`;
}
/* mode: plain — только изделие; edit — холст с зонами и перетаскиванием; marks — разметка без правки; tz — разметка всегда */
/* Масштаб холста кнопками «−» и «+», как в Studio: ступени 100–400 %. Окно — вокруг выбранного макета этого вида,
   без него — вокруг середины изделия. Окно считается один раз на ступень, нанесение и вид и не ездит за макетом, пока его тащат */
const ZOOMS = [1, 1.5, 2, 3, 4];
function zoomBox(it, G, view, pad) {
  const full = { x: -pad, y: -pad, w: G.W + 2 * pad, h: G.H + 2 * pad, k: 1 };
  const k = ZOOMS[ui.zoom || 0];
  if (k === 1) return full;
  const key = zoomKey(it, view, k);
  if (ui.zoomAt?.key === key) return ui.zoomAt.vb;
  const p = it.prints[ui.sel];
  const on = p && viewOf(p.zone) === view;
  if (ui.zoomAt?.view === view) ui.zoomFrom = app.querySelector('.drawer .canvas svg')?.getAttribute('viewBox');
  const b = on ? printBox(G, ZONE(p.zone), p) : { cx: G.W / 2, cy: G.H / 2 };
  const w = full.w / k;
  const h = full.h / k;
  const x = Math.min(Math.max(b.cx - w / 2, full.x), full.x + full.w - w);
  const y = Math.min(Math.max(b.cy - h / 2, full.y), full.y + full.h - h);
  ui.zoomAt = { key, view, full, vb: { x, y, w, h, k } };
  return ui.zoomAt.vb;
}
/* Окно лупы помнится на ступень, нанесение и вид: перемещение и колесо правят именно его */
function zoomKey(it, view, k) {
  const p = it.prints[ui.sel];
  return `${it.key}:${p && viewOf(p.zone) === view ? ui.sel : '-'}:${view}:${k}`;
}
/* Окно не выходит за изделие с полями */
const clampVb = (vb, full) => ({ ...vb, x: Math.min(Math.max(vb.x, full.x), full.x + full.w - vb.w), y: Math.min(Math.max(vb.y, full.y), full.y + full.h - vb.h) });
/* Фрагмент изделия вокруг одного нанесения для ТЗ: макет, линия отсчёта и подписи размеров. Кадр 4:3;
   подписи масштабируются вместе с кадром, поэтому запас под них заложен долей ширины кадра */
function cropBox(G, p, fs0, full) {
  const z = ZONE(p.zone);
  const b = printBox(G, z, p);
  const [hw, hh] = b.rot ? [Math.max(b.w, b.h) / 2, Math.max(b.w, b.h) / 2] : [b.w / 2, b.h / 2];
  /* В кадре — и то, от чего отмерен отступ: шов горловины, низ изделия или край рукава */
  const { v, h: side } = offsets(G, z, p);
  const ref = z.type === 'sleeve' ? [b.s.A[0] + (b.s.u[0] * b.s.lenMm) / G.mm, b.s.A[1] + (b.s.u[1] * b.s.lenMm) / G.mm]
    : [G.cx, v.from === 'hem' ? G.neckY + G.hemMm / G.mm : G.neckY];
  const xs = [b.cx - hw, b.cx + hw, ref[0], ...(side?.from === 'side' ? [G.cx + (side.side * seamRoomMm(G, p)) / G.mm] : [])];
  const ys = [b.cy - hh, b.cy + hh, ref[1]];
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const need = (Math.max(x1 - x0, ((y1 - y0) * 4) / 3) * 1.15) / (1 - (20 * fs0) / full.w);
  const w0 = Math.min(full.w, Math.max(full.w * 0.45, need));
  const h = Math.min(full.h, (w0 * 3) / 4);
  const w = (h * 4) / 3;
  /* Кадр не прижимается к краю изделия: рукав у края остаётся в центре кадра, за краем — фон */
  return { x: (x0 + x1) / 2 - w / 2, y: (y0 + y1) / 2 - h / 2, w, h, k: full.w / w };
}
/* opt.only — номер нанесения: кадр вокруг него и только его размеры (карточка ТЗ). Режим sheet — лист размещения:
   все нанесения без размеров, с номерами карточек */
function garmentSvg(it, view = 'front', mode = 'plain', opt = {}) {
  const flat = it.flat || 'tshirt-regular';
  const G = geo(flat, view);
  const id = `gs${++svgUid}`;
  const hex = colorHex(it);
  const href = FLAT(flat, view);
  const fs0 = Math.max(G.W, G.H) * (matchMedia('(max-width: 700px)').matches ? 0.036 : 0.026); // на телефоне холст узкий — подписи крупнее
  const pad = fs0 * 2.2;
  const edit = mode === 'edit';
  const full = { x: -pad, y: -pad, w: G.W + 2 * pad, h: G.H + 2 * pad, k: 1 };
  const vb = edit ? zoomBox(it, G, view, pad) : opt.only != null && it.prints[opt.only] ? cropBox(G, it.prints[opt.only], fs0, full) : full;
  /* Под лупой подписи и стрелки уменьшаются вместе с приближением — на экране они того же размера */
  const fs = fs0 / vb.k;
  const marks = mode === 'tz' || ((mode === 'edit' || mode === 'marks') && ui.marks);
  const shown = it.flat ? it.prints.map((p, i) => ({ p, i })).filter(({ p, i }) => viewOf(p.zone) === view && (opt.only == null || i === opt.only)) : [];
  const taken = shown.map(({ p }) => printBox(G, ZONE(p.zone), p));
  const free = (z) => {
    const b = printBox(G, z, clampPrint(it, { zone: z.id, tech: R.DEFAULT_PRINT_METHOD, ...z.def, logo: null }));
    return !taken.some((t) => b.x < t.x + t.w && t.x < b.x + b.w && b.y < t.y + t.h && t.y < b.y + b.h);
  };
  const ps = it.prints[ui.sel];
  const sb = edit && ps && viewOf(ps.zone) === view ? printBox(G, ZONE(ps.zone), ps) : null;
  const pad2 = fs * 3;
  /* Повёрнутый макет — квадрат по большей стороне, чтобы покрыть углы с кнопками; сверху запас больше — ножка поворота */
  const [sw, sh] = sb ? (sb.rot ? [Math.max(sb.w, sb.h), Math.max(sb.w, sb.h)] : [sb.w, sb.h]) : [0, 0];
  const nearSel = sb && { x: sb.cx - sw / 2 - pad2, y: sb.cy - sh / 2 - pad2 * 1.5, w: sw + 2 * pad2, h: sh + pad2 * 2.5 };
  const adds = edit && marks ? zonesFor(flat, view).filter((z) => !it.prints.some((p) => p.zone === z.id) && free(z)).map((z) => addSvg(it, G, z, fs, nearSel)).join('') : '';
  const box = app.querySelector('.canvas');
  const upx = box?.clientWidth ? Math.max(vb.w / box.clientWidth, vb.h / box.clientHeight) : fs / 14;
  const prints = shown.map(({ p, i }) => printSvg(it, G, p, i, edit, marks, (G.seam || G.body) && `${id}c`, upx)).join('');
  /* В редакторе размеры — только у выбранного нанесения: подписи соседей налезают друг на друга */
  const dimsOf = edit ? shown.filter(({ i }) => i === ui.sel) : shown;
  const nums = mode === 'sheet' ? shown.map(({ p, i }) => { const b = printBox(G, ZONE(p.zone), p); return `<g class="pnum"><circle cx="${b.x}" cy="${b.y}" r="${fs * 0.95}"/><text x="${b.x}" y="${b.y}" font-size="${fs * 1.1}" text-anchor="middle" dominant-baseline="central">${i + 1}</text></g>`; }).join('') : '';
  const dims = marks ? dimsOf.map(({ p }) => marksSvg(it, G, p, fs, edit)).join('').replaceAll('#MK', `#${id}a`) : '';
  const label = it.flat ? `${modelName(it)}, ${view === 'front' ? 'перед' : 'спина'}${shown.length ? `: ${shown.map(({ p }) => `${lowerFirst(zoneName(it, p.zone))} — ${placeText(it, p)}`).join('; ')}` : ''}` : 'Модель не выбрана';
  return `<svg class="gsvg${vb.k > 1 ? ' zoomed' : ''}${isDark(it) ? ' dark' : ''}" viewBox="${vb.x} ${vb.y} ${vb.w} ${vb.h}" ${edit ? 'role="group"' : 'role="img"'} aria-label="${esc(label)}" ${it.flat ? '' : 'style="opacity:.3"'}>
    <defs><mask id="${id}m" style="mask-type:alpha" maskUnits="userSpaceOnUse" x="0" y="0" width="${G.W}" height="${G.H}"><image href="${href}" width="${G.W}" height="${G.H}"/></mask>
    <marker id="${id}a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="${fs * 0.5}" markerHeight="${fs * 0.5}" markerUnits="userSpaceOnUse" orient="auto-start-reverse"><path class="mk" d="M1 1L9 5L1 9"/></marker>${G.seam ? `<clipPath id="${id}c">${G.seam.d.map((d) => `<path d="${d}"/>`).join('')}</clipPath>` : G.body ? `<clipPath id="${id}c"><polygon points="${G.body.map((pt) => pt.join(',')).join(' ')}"/></clipPath>` : ''}</defs>
    <rect width="${G.W}" height="${G.H}" fill="${hex}" mask="url(#${id}m)"/><image href="${href}" width="${G.W}" height="${G.H}" style="mix-blend-mode:multiply"/>
    ${adds}${prints}${dims}${nums}</svg>`;
}
const garmentStage = (it, view = 'front') => `<div class="stage">${garmentSvg(it, view, 'plain')}</div>`;
const mini = (it) => { const f = it?.flat || 'tshirt-regular'; const hex = it ? colorHex(it) : '#FFFFFF'; return `<span class="mini" style="--flat:url(${FLAT(f)});--garment:${hex};${it?.flat ? '' : 'opacity:.3'}"><span class="fill"></span><img src="${FLAT(f)}" alt=""></span>`; };
const logoStyle = (l, z) => (l?.kind === 'text' ? `color:${l.color};font-size:${z && z.w < 15 ? 7 : 12}px` : '');
const logoInner = (l) => (!l ? '' : l.kind === 'img' ? (l.crop ? `<svg viewBox="0 0 ${l.ar} 1" style="max-width:100%;max-height:100%" aria-hidden="true">${imgCropped(l, { x: 0, y: 0, w: l.ar, h: 1 })}</svg>` : `<img src="${l.src}" alt="" style="max-width:100%;max-height:100%;object-fit:contain">`) : esc(l.text));

/* Цена позиции — из чего складывается цена за штуку и как получается итог. Карточка «Изделия» */
function priceCard(it, bare = false) {
  const pr = priceOf(it);
  const q = qtyOf(it);
  if (!pr?.unit) return `<div class="card block"><h3>Цена позиции</h3><p class="note">${pr?.issues.includes('fabric_not_found') ? ISSUE_LABELS.fabric_not_found : 'Цена появится, когда будут модель, ткань, цвет и тираж.'}</p></div>`;
  /* Разбор боевой формулы: изделие = (ткань + отделка + пошив + обработки) × накладные × наценка ступени, сверху — нанесения по своим ступеням, бирки и упаковка; цена за штуку — вверх до 5 ₽ */
  const printsUnit = pr.prints.reduce((a, x) => a + x.unit * x.qty, 0) / q;
  const garment = pr.unit - printsUnit - pr.labels_unit - pr.pack_unit - (pr.hw_unit ?? 0);
  const from = MARKUP_TIERS[tierIdx(q)];
  const notes = pr.issues.filter((x) => ISSUE_LABELS[x]).map((x) => `<p class="pnote">${ISSUE_LABELS[x]}</p>`).join('');
  return `${bare ? '' : '<div class="card block"><h3>Цена позиции</h3>'}
    <dl class="price">
      <dt>Изделие${it.extras.some((c) => !isHardwareExtra(c)) ? ' с обработками' : ''}</dt><dd>${rub(garment)}</dd>
      ${pr.hw_unit ? `<dt>Фурнитура, без наценки</dt><dd>+${rub(pr.hw_unit)}</dd>` : ''}
      ${pr.prints.length ? `<dt>${pr.prints.length} ${plural(pr.prints.length, 'нанесение', 'нанесения', 'нанесений')}</dt><dd>+${rub(printsUnit)}</dd>` : ''}
      ${pr.labels_unit ? `<dt>Бирки</dt><dd>+${rub(pr.labels_unit)}</dd>` : ''}
      ${pr.pack_unit ? `<dt>Упаковка</dt><dd>+${rub(pr.pack_unit)}</dd>` : ''}
      <dt class="sub">Цена за штуку</dt><dd class="sub">${rub(pr.unit)}</dd>
      <dt>Тираж</dt><dd>× ${q}&nbsp;шт</dd>
      <dt class="tot">Итого за тираж</dt><dd class="tot">${rub(pr.total)}</dd>
    </dl>
    <p class="pnote">Наценка — по&nbsp;ступени тиража ${q >= from ? `от&nbsp;${from}&nbsp;шт` : `до&nbsp;${from}&nbsp;шт`}, цена за штуку округлена вверх до&nbsp;5&nbsp;₽.</p>${notes}
    ${unpriced(it).length ? `<p class="pnote">Без цены, в&nbsp;итог не&nbsp;вошло: ${unpriced(it).join(', ')}.</p>` : ''}
  ${bare ? '' : '</div>'}`;
}

/* Пиктограмма шаблона: силуэт изделия и место макета на нём (перед — глубокая горловина, спина — мелкая) */
const TEE = (neck) => `M11 5 6 7 2 12l3.5 3L8 13v15h16V13l2.5 2 3.5-3-4-5-5-2c-1 ${neck}-9 ${neck}-10 0Z`;
function tplPic(kind) {
  const back = kind === 'back' || kind === 'centerBack';
  const mark = {
    chest: '<rect x="11" y="11" width="10" height="6" rx="1"/>',
    heart: '<rect x="18.5" y="10" width="4" height="3.5" rx=".8"/>',
    back: '<rect x="10" y="10" width="12" height="9" rx="1"/>',
    sleeveL: '<rect x="24.6" y="8.6" width="3.2" height="3" rx=".7" transform="rotate(38 26.2 10.1)"/>',
    sleeveR: '<rect x="4.2" y="8.6" width="3.2" height="3" rx=".7" transform="rotate(-38 5.8 10.1)"/>',
    center: '<path class="tax" d="M16 8v19"/><rect x="13" y="13" width="6" height="5" rx="1"/>',
    centerBack: '<path class="tax" d="M16 8v19"/><rect x="13" y="13" width="6" height="5" rx="1"/>',
  }[kind];
  return `<svg class="tplpic" viewBox="0 0 32 32" aria-hidden="true"><path class="tee" d="${TEE(back ? 1.2 : 3.4)}"/>${mark}</svg>`;
}
/* Шаблоны места — «Стандарты Pinhead» прода (presetOps.ts: PRESET_WIDTH_MM, STANDARD_PLACEMENT, подписи panelOps.presetsFor).
   Шаблон ставит место и ширину; «По центру» только сдвигает на ось, размер прежний */
function placeTemplates(it, p) {
  const z = ZONE(p.zone);
  const garment = !ZONE_OF_CAT[catOf(it)];
  const std = (name, pic, d, more) => ({ name, pic, x: d.x, y: d.y, w: d.w, note: `${d.w}&nbsp;мм`, full: `${d.w} мм, ${more}` });
  const fromNeck = (d) => `${d.y} мм от шва горловины`;
  const heart = ZONE('lchest').def;
  const list = [
    ...(garment && z.id === 'chest' ? [std('Центр груди', 'chest', z.def, fromNeck(z.def)), std('На сердце', 'heart', heart, fromNeck(heart))] : []),
    ...(garment && z.id === 'back' ? [std('Центр спины', 'back', z.def, fromNeck(z.def))] : []),
    ...(z.id === 'lchest' ? [std('На сердце', 'heart', heart, fromNeck(heart))] : []),
    ...(z.type === 'sleeve' ? [std('Лого на рукаве', z.side > 0 ? 'sleeveL' : 'sleeveR', z.def, 'по центру рукава')] : []),
    ...(z.type === 'big' || z.id === 'neck' ? [{ name: 'По центру', pic: viewOf(p.zone) === 'back' ? 'centerBack' : 'center', x: 0, note: 'размер прежний', full: 'сдвиг на ось изделия, размер прежний' }] : []),
  ];
  const hit = (t) => Math.round(p.x) === t.x && (t.y === undefined || (Math.round(p.y) === t.y && p.w === t.w));
  const exact = list.some((t) => t.y !== undefined && hit(t));
  return list.map((t) => ({ ...t, on: hit(t) && (t.y !== undefined || !exact) }));
}
/* Расположение: цифры правятся «−» и «+» (отступ и сдвиг — шаг 5 мм, ширина — 10 мм), тащить на холсте — по-прежнему */
/* Расположение: отступ и сдвиг — стрелками (шаг 5 мм: стрелка двигает макет, а не число — отсчёт может идти от низа),
   ширина — «−» и «+» по 10 мм, поворот — по 5°; тащить на холсте — по-прежнему */
function placeBlock(it, p) {
  const z = ZONE(p.zone);
  const G = geo(it.flat, viewOf(p.zone));
  const { v, h } = offsets(G, z, p);
  const lim = sizeLimit(it, p);
  const sleeve = z.type === 'sleeve';
  const row = (k, label, val, [less, more], [icLess, icMore] = ['minus', 'plus']) => `<div class="pstep"><span class="pk" id="pk-${k}">${label}</span>
    <span class="stepper" role="group" aria-labelledby="pk-${k}">
      <button type="button" id="ps-${k}-m" data-act="pstep" data-k="${k}" data-d="-1" aria-label="${less}">${icon(icLess)}</button>
      <output aria-live="polite">${val}</output>
      <button type="button" id="ps-${k}-p" data-act="pstep" data-k="${k}" data-d="1" aria-label="${more}">${icon(icMore)}</button></span></div>`;
  const hLabel = !h ? '' : { mid: 'Сдвиг от центра', shift: 'Сдвиг от центра', center: 'Край от центра', zip: 'От молнии', side: `От бокового шва ${h.side > 0 ? 'справа' : 'слева'}` }[h.from];
  const hVal = !h ? '' : h.from === 'mid' ? 'центр' : h.from === 'shift' ? `${h.mm}&nbsp;мм ${h.side > 0 ? 'вправо' : 'влево'}` : h.mm < 0 ? `заходит на&nbsp;${-h.mm}&nbsp;мм` : `${h.mm}&nbsp;мм`;
  const tpls = placeTemplates(it, p);
  return `${tpls.length ? `<div class="tpls" role="group" aria-label="Шаблон места">${tpls.map((t, n) => `<button type="button" class="tpl" id="tpl-${n}" data-act="ptpl" data-n="${n}" aria-pressed="${t.on}" aria-label="${t.name}: ${t.full}" title="${t.full}">${tplPic(t.pic)}<span class="tplt"><b>${t.name}</b><small>${t.note}</small></span></button>`).join('')}</div>` : ''}
  <details class="pexact" id="pexact"${ui.exactOpen || String(ui.focusAfter).startsWith('ps-') ? ' open' : ''}>
    <summary><span class="pxh"><b>Точные размеры</b><small>${[`${v.mm}&nbsp;мм ${v.name}`, h ? offText(h).replace(/ (мм|на) /g, '&nbsp;$1&nbsp;') : '', `ширина ${p.w}&nbsp;мм`, Math.round(p.rot || 0) ? `поворот ${Math.round(p.rot)}°` : ''].filter(Boolean).join(', ')}</small></span>${I.chev}</summary>
  <div class="psteps">
    ${row('y', `Отступ ${v.name}`, `${v.mm}&nbsp;мм`, sleeve ? ['Выше, к плечу, на 5 мм', 'Ниже, к краю рукава, на 5 мм'] : ['Выше на 5 мм', 'Ниже на 5 мм'], ['arrowUp', 'arrowDown'])}
    ${h ? row('x', hLabel, hVal, ['Левее на 5 мм', 'Правее на 5 мм'], ['arrowLeft', 'arrowRight']) : ''}
    ${row('w', 'Ширина', `${p.w}&nbsp;мм`, ['Уже на 10 мм', 'Шире на 10 мм'])}
    ${row('r', 'Поворот', `${Math.round(p.rot || 0)}°`, ['Против часовой на 5°', 'По часовой на 5°'])}
    </div>
    <p class="hint">Высота ${hOf(p)}&nbsp;мм&nbsp;— по пропорции макета, ширина до&nbsp;${lim.maxW}&nbsp;мм.${usesPlacket(G, z, p) ? ` Макет шире 100&nbsp;мм&nbsp;— отступ считаем от низа ${G.placketName}.` : ''}${v.from === 'neck' && G.top ? ` От шва горловины&nbsp;— не меньше ${NECK_MIN}&nbsp;мм; нужно ближе&nbsp;— напишите в&nbsp;комментарии к&nbsp;нанесению.` : ''}${v.from === 'hem' ? ' Макет ниже середины изделия&nbsp;— отступ считаем от&nbsp;низа до&nbsp;нижнего края макета.' : ''}</p>
  </details>`;
}
/* ── Заказ одним экраном ─────────────────────────────────────────── */
/* Клиент и сроки — второй строкой шапки заказа: четыре плитки «Клиент», «Срок сдачи», «Доставка», «Комментарий для цехов».
   В черновике плитка — кнопка: открывает панель «Заказ и клиент», панель растёт из неё. Не хватает обязательного — подпись оранжевым */
function orderDetails(o, locked) {
  const c = o.client;
  const d = o.delivery;
  const miss = (what) => `<span class="tmiss">${what}</span>`;
  const deliv = { pickup: 'Самовывоз', courier: 'Курьер', tk: 'Транспортная компания' }[d.method];
  const days = d.due ? Math.round((parseDay(d.due) - new Date().setHours(0, 0, 0, 0)) / 864e5) : null;
  const dd = (n) => `${n}&nbsp;${plural(n, 'день', 'дня', 'дней')}`;
  const left = days == null ? '' : days < 0 ? `<span class="tmiss"><b>${dd(-days)}</b><br>просрочен</span>` : days === 0 ? '<b>сегодня</b><br>сдача' : days === 1 ? '<b>завтра</b><br>сдача' : `<b>${dd(days)}</b><br>до&nbsp;сдачи`;
  const extra = [c.email && esc(c.email), c.inn && `ИНН&nbsp;${esc(c.inn)}`].filter(Boolean);
  const tile = (cls, ic, label, value, sub) => {
    const body = `<span class="otl">${hic(ic)}<span class="otn">${label}</span></span><span class="otb"><span class="otv">${value}</span>${sub ? `<span class="ots">${sub}</span>` : ''}</span>`;
    return `<span class="otile ${cls}">${body}</span>`;
  };
  return `<section class="oclient" aria-label="Клиент и сроки">
    ${locked ? '<div class="otiles">' : '<button type="button" class="otiles" id="ot-client" data-act="client-open">'}
      ${tile('ot-who', 'user', 'Клиент', c.contact ? esc(c.contact) : miss('Контакт не&nbsp;указан'), [c.phone ? esc(phoneMask(c.phone)) : miss('телефон<br>не&nbsp;указан'), ...extra].join('<br>'))}
      ${tile('ot-due', 'calendar', 'Срок сдачи', d.due ? dateRu(d.due) : miss('Не&nbsp;указан'), left)}
      ${tile('ot-dlv', 'truck', 'Доставка', deliv, d.method !== 'pickup' ? (d.address ? esc(d.address) : miss('адрес не&nbsp;указан')) : '')}
      ${tile('ot-note', 'comment', 'Комментарий', o.notes ? `<span class="otclamp">${esc(o.notes)}</span>` : '<span class="otnone">Нет</span>')}
      ${locked ? '</div>' : `<span class="otpen">${icon('pencil')}<span class="sr">, изменить</span></span></button>`}
  </section>`;
}

/* Шапка превью — действия выбранного изделия: ТЗ и удаление (удалить можно, пока изделий больше одного) */
function itemPreview(o, it, locked) {
  const view = (v, name) => {
    const n = it.prints.filter((p) => viewOf(p.zone) === v).length;
    const inner = `${garmentStage(it, v)}<span class="tvlab"><b>${name}</b>${n ? `<small>${n}&nbsp;${plural(n, 'нанесение', 'нанесения', 'нанесений')}</small>` : ''}</span>`;
    return locked || !it.flat ? `<div class="tview">${inner}</div>` : `<button type="button" class="tview" id="tv-${v}" data-act="tview" data-v="${v}" aria-label="${name}: ${n ? 'править нанесения' : 'поставить нанесение'}">${inner}</button>`;
  };
  const q = qtyOf(it);
  const name = it.sku ? modelName(it) : 'Новое изделие';
  return `<section class="card oprev" aria-label="Превью: ${it.sku ? modelName(it) : 'модель не выбрана'}">
    <div class="ophead">
      <h2><span>${name}</span><small>${[colorName(it), q && `${q}&nbsp;шт`].filter(Boolean).join(', ') || 'не заполнено'}</small></h2>
      <div class="opacts">
        <button type="button" class="btn ghost sm" data-act="tz" data-key="${it.key}" title="${itemReady(it) ? 'PDF для цехов соберётся при отправке в работу' : 'Заполните модель, ткань и тираж, тогда ТЗ соберётся целиком'}">${I.doc} Открыть ТЗ</button>
        ${!locked && o.items.length > 1 ? `<button type="button" class="iconbtn opdel" data-act="del-item" aria-label="Удалить изделие" title="Удалить изделие">${I.trash}</button>` : ''}
      </div>
    </div>
    <div class="tviews">${view('front', 'Перед')}${view('back', 'Спина')}</div>
  </section>`;
}

/* Колонка справа — одна карточка «Итог»: сумма заказа, оплата, что осталось до отправки и кнопка.
   Выполненные пункты чек-листа не показываем; разбор цены — по раскрытию */
function orderSide(o, it, locked) {
  const todo = checklist(o).filter((c) => !c.ok);
  const total = totalOrder(o);
  const n = o.items.length;
  const share = PAY[o.pay].share;
  const payNote = o.pay === 'none' ? 'Запуск без оплаты — только с&nbsp;разрешения руководителя'
    : o.pay === 'post' ? 'Оплата после сдачи заказа, разрешение руководителя не&nbsp;нужно'
    : share === 1 ? `Оплачено ${rub(total)}` : `До запуска ${rub(total * share)}, после сдачи ${rub(total * (1 - share))}`;
  const send = locked ? `<div class="sent"><span class="big">${I.tick}</span><h2>${STATUS[o.status].name}</h2><p>${o.status === 'ready' ? (canLaunch() ? 'Проверьте ТЗ и оплату, затем запустите заказ в производство или верните менеджеру.' : 'ТЗ ушло менеджеру сопровождения. Он проверит заказ и запустит его в производство. Нужна правка — попросите его вернуть заказ в черновик.') : o.status === 'production' ? 'Заказ в цехах. Статусы этапов видны в разделе «Производство».' : 'Заказ сдан клиенту.'}</p>
      ${canLaunch() && o.status === 'ready' ? `<button type="button" class="btn primary" data-act="move" data-id="${o.id}" data-to="production">Запустить в производство</button><button type="button" class="btn ghost" data-act="move" data-id="${o.id}" data-to="draft">Вернуть менеджеру</button>` : canLaunch() && o.status === 'production' ? `<button type="button" class="btn primary" data-act="move" data-id="${o.id}" data-to="done">Отметить: заказ сдан</button>` : ''}<a class="btn ${canLaunch() && o.status !== 'done' ? 'ghost' : 'primary'}" href="#/orders">К списку заказов</a></div>`
    : '';
  /* Сверху — готовность к отправке: полоса и только незакрытые пункты; закрытые не показываем */
  const all = checklist(o);
  const ready = `<div class="tready">
      <div class="trhead">${hic('checkCircle')}<span class="label" id="tr-h">${todo.length ? 'Готово к&nbsp;отправке' : 'Всё готово'}</span><span class="trnum"><span class="trn"><span class="trv">${all.length - todo.length}</span></span>&nbsp;из&nbsp;${all.length}</span></div>
      <div class="trbar" role="progressbar" aria-labelledby="tr-h" aria-valuemin="0" aria-valuemax="${all.length}" aria-valuenow="${all.length - todo.length}"><i style="width:${(((all.length - todo.length) / all.length) * 100).toFixed(1)}%"></i></div>
      ${todo.length ? `<ul class="tlist">${all.map((c, i) => [c, i]).filter(([c]) => !c.ok).map(([c, i]) => `<li data-i="${i}"><button type="button" class="trow${c.detail ? ' bad' : ''}" data-act="go" data-href="${c.go}"><span class="c" aria-hidden="true">${c.detail ? I.alert : ''}</span><span class="tt">${c.text}${c.detail ? `<small>${c.detail.replace(/ (×|—|мм)/g, '&nbsp;$1').replace(/× /g, '×&nbsp;')}</small>` : ''}</span>${icon('chevronRight', 'go')}</button></li>`).join('')}</ul>`
        : '<p class="note ok">ТЗ соберётся в&nbsp;PDF при&nbsp;отправке.</p>'}
    </div>`;
  return `<aside class="aside" aria-label="Итог заказа">
    <section class="card total" id="send" aria-label="Итог заказа">
      ${locked ? send : ready}
      <div class="tpay" id="pay" data-pay="${o.pay}"><span class="phead2">${hic('wallet')}<span class="label" id="pay-l">Оплата</span><span class="pnow">${PAY[o.pay].name}</span></span>
        <div class="pswitch" role="radiogroup" aria-labelledby="pay-l" aria-describedby="pay-note" style="--i:${Object.keys(PAY).indexOf(o.pay)}" ${locked ? 'aria-disabled="true"' : ''}>
          <span class="pthumb" aria-hidden="true"></span>
          ${Object.entries(PAY).map(([k, v]) => `<button type="button" role="radio" aria-checked="${o.pay === k}" tabindex="${o.pay === k ? 0 : -1}" data-v="${k}" class="${o.pay === k ? 'on' : ''}" aria-label="${v.name}" ${locked ? 'disabled' : ''}><span aria-hidden="true">${v.short}</span></button>`).join('')}
        </div>
        <p class="hint" id="pay-note">${payNote}</p>
      </div>
      ${it ? `<div class="titem"><span class="label">Цена изделия</span>${unitOf(it)
        ? `<span class="tival"><b>${rub(unitOf(it))}</b>&nbsp;за&nbsp;шт</span><small>${modelName(it)}, ${qtyOf(it)}&nbsp;шт на&nbsp;${rub(totalOf(it))}</small>`
        : '<small>Появится, когда будут модель, ткань, цвет и&nbsp;тираж</small>'}</div>` : ''}
      <div class="tbox">
        <div class="tsumrow"><span class="tkhead">${hic('receipt')}<span class="label">Итого</span></span><span class="tkval"><b class="tsum">${total ? rub(total) : '—'}</b><small>${n}&nbsp;${plural(n, 'изделие', 'изделия', 'изделий')}<br>${qtyOrder(o)}&nbsp;шт</small></span></div>
        ${locked ? '' : `<button type="button" class="btn primary block" data-act="send" ${todo.length ? 'aria-disabled="true"' : ''}>Отправить в работу</button>`}
      </div>
    </section>
  </aside>`;
}

/* Телефон РФ маской +7 (XXX) XXX-XX-XX: «8…» и «9…» приводятся к «7…», лишние цифры отбрасываются */
const phoneDigits = (v) => { const d = String(v ?? '').replace(/\D/g, ''); return (d[0] === '8' ? `7${d.slice(1)}` : d[0] === '9' ? `7${d}` : d).slice(0, 11); };
function phoneMask(v) {
  const d = phoneDigits(v);
  if (!d) return '';
  const n = d.slice(1);
  return `+7${n && ` (${n.slice(0, 3)}`}${n.length > 3 ? `) ${n.slice(3, 6)}` : ''}${n.length > 6 ? `-${n.slice(6, 8)}` : ''}${n.length > 8 ? `-${n.slice(8, 10)}` : ''}`;
}
const phoneFull = (v) => phoneDigits(v).length === 11;
/* Все поля панели «Заказ и клиент» обязательны; почта и ИНН — ещё и по формату. Порядок — как в панели */
const clientIssues = (o) => {
  const { client: c, delivery: d } = o;
  return [
    ['company', !c.company], ['contact', !c.contact], ['phone', !phoneFull(c.phone)],
    ['email', !c.email || !!emailErr(c.email)], ['inn', !c.inn || !!innErr(c.inn)],
    ['due', !d.due], ['address', d.method !== 'pickup' && !d.address], ['notes', !o.notes?.trim()],
  ].filter(([, bad]) => bad).map(([k]) => k);
};
const innErr = (v) => ([10, 12].includes(v.length) ? '' : 'ИНН: 10 цифр у&nbsp;организации или 12 у&nbsp;ИП');
const emailErr = (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? '' : 'Нужен адрес вида name@company.ru');
/* Панель «Заказ и клиент» — та же оболочка, что у нанесения, в одну колонку */
function clientDrawer(o) {
  const c = o.client;
  const d = o.delivery;
  const f = (id, label, val, opts = {}) => {
    const partial = opts.type === 'tel' && val && !phoneFull(val);
    /* Формат (ИНН, почта) проверяется, как только поле покинули: экран перерисовывается на change */
    const fmt = (val && opts.check?.(val)) || '';
    const bad = (ui.tried && opts.req && !val) || (ui.tried && partial) || !!fmt;
    return `<div class="field ${opts.wide ? 'wide' : ''}"><label for="${id}">${label}${opts.req ? ' *' : ''}</label>
      <input class="input" id="${id}" ${opts.type ? `type="${opts.type}"` : ''} ${opts.type === 'tel' ? 'inputmode="tel" autocomplete="tel" maxlength="18"' : ''} ${opts.attrs ?? ''} value="${esc(val)}" data-act="client" data-k="${id}" ${opts.ph ? `placeholder="${opts.ph}"` : ''} ${bad ? `aria-invalid="true" aria-describedby="${id}-e"` : ''}>
      ${bad ? `<span class="ferr" id="${id}-e">${partial ? 'Введите номер полностью' : fmt || 'Заполните поле'}</span>` : opts.hint ? `<span class="hint">${opts.hint}</span>` : ''}</div>`;
  };
  return `<div class="dscrim" data-act="pclose"></div>
  <section class="drawer narrow" role="dialog" aria-modal="true" aria-labelledby="dr-t">
    <header class="dhead"><h2 id="dr-t">Заказ и клиент</h2>
      <button type="button" class="iconbtn" id="dr-x" data-act="pclose" aria-label="Закрыть панель">${I.close}</button></header>
    <div class="dbody">
      <div class="dblock"><h3 class="dsec">Клиент</h3>
        <div class="fields">
          ${f('company', 'Компания или имя', c.company, { req: true, wide: true, ph: 'ООО «Ромашка»' })}
          ${f('contact', 'Контактное лицо', c.contact, { req: true })}
          ${f('phone', 'Телефон', c.phone && phoneMask(c.phone), { req: true, type: 'tel', ph: '+7 (___) ___-__-__' })}
          ${f('email', 'Почта', c.email, { req: true, type: 'email', check: emailErr })}
          ${f('inn', 'ИНН', c.inn, { req: true, hint: 'Нужен для счёта и КП', check: innErr, attrs: 'inputmode="numeric" maxlength="12" autocomplete="off"' })}
        </div>
      </div>
      <div class="dblock"><h3 class="dsec">Сроки и доставка</h3>
        <div class="seg solid dmethod" role="radiogroup" aria-label="Доставка">${[['pickup', 'Самовывоз'], ['courier', 'Курьер'], ['tk', 'ТК', 'Транспортная компания']].map(([k, n, full]) => `<button type="button" role="radio" aria-checked="${d.method === k}" data-act="method" data-v="${k}" ${full ? `aria-label="${full}" title="${full}"` : ''}>${n}</button>`).join('')}</div>
        <div class="fields">
          ${f('due', 'Срок сдачи', d.due, { req: true, type: 'date', hint: leadHint(o) })}
          ${d.method === 'pickup' ? '<div class="field"><label>Адрес</label><span class="hint" style="padding-top:12px">Склад Pinhead, Москва</span></div>' : f('address', 'Адрес доставки', d.address, { req: true })}
          ${((bad) => `<div class="field wide"><label for="notes">Комментарий к&nbsp;заказу и&nbsp;упаковке *</label><textarea class="input" id="notes" data-act="order-notes" placeholder="Например: упаковать по размерам, клиент заберёт частями" ${bad ? 'aria-invalid="true" aria-describedby="notes-e"' : ''}>${esc(o.notes)}</textarea>${bad ? '<span class="ferr" id="notes-e">Заполните поле</span>' : ''}</div>`)(ui.tried && !o.notes?.trim())}
        </div>
      </div>
    </div>
    <footer class="dfoot"><div class="dacts"><button type="button" class="btn primary" data-act="pclose">Готово</button></div></footer>
  </section>`;
}
/* ── Документы: ТЗ и КП ────────────────────────────────────────────── */
/* Кнопка, открывшая окно: при закрытии фокус возвращается на неё */
let modalOpener = null;
/* Кнопка, которой открыли окно: мышью кнопка не всегда получает фокус (Safari), поэтому запоминаем нажатие */
let modalSource = null;
/* Где нажали: панели открываются перерисовкой, и сама кнопка к началу анимации уже заменена — храним её место */
let press = null;
document.addEventListener('click', (e) => {
  modalSource = e.target.closest?.('button, a, [data-act]') ?? null;
  press = modalSource ? { rect: modalSource.getBoundingClientRect(), at: performance.now() } : null;
}, true);
const freshPress = () => (press && performance.now() - press.at < 1000 ? press.rect : null);
/* Окна и панели вырастают из кнопки, которой их открыли, и при закрытии сжимаются обратно в неё.
   Масштаб общий по двум осям — текст не сплющивается; кнопки нет на экране — обычное появление */
const SPRING_GROW = { type: 'spring', stiffness: 380, damping: 34 };
/* Закрытие — чуть спокойнее открытия */
const SPRING_SHRINK = { type: 'spring', stiffness: 300, damping: 32 };
function growFrom(box, b) {
  if (!b?.width || b.bottom < 0 || b.top > innerHeight) return null;
  const d = box.getBoundingClientRect();
  return { x: b.left + b.width / 2 - (d.left + d.width / 2), y: b.top + b.height / 2 - (d.top + d.height / 2), scale: Math.max(b.width / d.width, b.height / d.height) };
}
const fromButton = (box, btn) => (btn?.isConnected ? growFrom(box, btn.getBoundingClientRect()) : null);
/* Возвращает место кнопки (с прокруткой на тот момент) — чтобы закрыть обратно в него, даже если кнопку перерисовали */
function growIn(box) {
  const rect = freshPress();
  const from = growFrom(box, rect);
  press = null;
  if (!from) return null;
  M.animate(box, { x: [from.x, 0], y: [from.y, 0], scale: [from.scale, 1] }, SPRING_GROW);
  M.animate(box, { opacity: [0, 1] }, { duration: 0.12 });
  return { rect, sy: scrollY };
}
/* Куда сжаться: кнопка на экране или место, откуда выросли (сдвинутое на прокрутку с тех пор) */
function shrinkTo(box, btn, origin) {
  const shifted = origin && new DOMRect(origin.rect.x, origin.rect.y + origin.sy - scrollY, origin.rect.width, origin.rect.height);
  const to = fromButton(box, btn) ?? (shifted ? growFrom(box, shifted) : null);
  if (!to) return null;
  const move = M.animate(box, { x: to.x, y: to.y, scale: to.scale }, SPRING_SHRINK);
  /* Конец — когда погасло: пружина ещё доводит последние пиксели, а невидимое окно держало бы фокус */
  const fade = M.animate(box, { opacity: 0 }, { duration: 0.22, delay: 0.12 });
  /* Остановить можно обе: повторное открытие посреди закрытия не должно спорить с пружиной сжатия */
  box.shrinkMove = move;
  return fade;
}
/* Куда вернуть фокус: пункт меню профиля к закрытию окна уже скрыт — берём кнопку профиля;
   мобильное меню к тому времени уехало — берём кнопку «Меню» */
function openerFor(el) {
  const t = el?.closest?.('#pmenu') ? pmBtn : el;
  if (t?.closest?.('#side') && matchMedia('(max-width:1024px)').matches) return app.querySelector('[data-act=menu]') ?? t;
  return t;
}
function modal(html, cls = '') {
  const layer = document.getElementById('layer');
  const fresh = !layer.querySelector('.modal');
  if (fresh) modalOpener = openerFor(modalSource?.isConnected ? modalSource : document.activeElement);
  layer.innerHTML = `<div class="modal" data-act="modal-bg"><div class="dialog${cls ? ` ${cls}` : ''}" role="dialog" aria-modal="true" aria-labelledby="dlg-t">${html}</div></div>`;
  typograph(layer);
  layer.querySelector('input, button')?.focus();
  if (calm() || !fresh) return;
  const dialog = layer.querySelector('.dialog');
  M.animate(layer.querySelector('.modal'), { opacity: [0, 1] }, { duration: 0.2 });
  if (!growIn(dialog)) M.animate(dialog, { opacity: [0, 1], y: [12, 0], scale: [0.97, 1] }, SPRING);
}
function closeModal() {
  const layer = document.getElementById('layer');
  const m = layer.querySelector('.modal');
  if (!m || m.dataset.closing) return;
  const btn = modalOpener;
  if (btn?.isConnected) btn.focus({ preventScroll: true });
  modalOpener = null;
  const gone = () => { if (layer.firstElementChild === m) layer.innerHTML = ''; };
  if (calm()) { gone(); return; }
  m.dataset.closing = '1';
  m.style.pointerEvents = 'none';
  const dialog = m.querySelector('.dialog');
  const shrunk = shrinkTo(dialog, btn);
  if (shrunk) { M.animate(m, { opacity: 0 }, { duration: 0.3 }); shrunk.then(gone); return; }
  M.animate(dialog, { opacity: 0, y: 8, scale: 0.97 }, SPRING_FAST);
  M.animate(m, { opacity: 0 }, { duration: 0.16 }).then(gone);
}
/* Картинки к обработкам, бирке и упаковке — в ТЗ рядом, с подписью */
function tzAttach(it) {
  const brand = it.labels.find((l) => l.type === 'brand');
  const list = [[it.mode === 'custom' && it.customPic, 'Превью кастомного изделия'], [it.laceImg, 'Шнур'], [brand?.img, 'Брендовая бирка'], [it.packArt, packName(it.pack)]].filter(([v]) => v?.src);
  return list.length ? `<div class="tzatts">${list.map(([v, t]) => `<figure class="tzatt"><img src="${v.src}" alt=""><figcaption>${t}<small title="${esc(v.name)}">${esc(v.name)}</small></figcaption></figure>`).join('')}</div>` : '';
}
/* Превью ТЗ по разделам настоящего PDF: шапка, изделие и полотно, лист размещения, лист на каждое нанесение, бирки и прочее */
function tzDoc(o, it) {
  const n = o.items.indexOf(it) + 1;
  const views = ['front', 'back'].filter((v) => v === 'front' || it.prints.some((p) => viewOf(p.zone) === v));
  const missing = it.prints.filter((p) => !p.logo).map((p) => lowerFirst(zoneName(it, p.zone)));
  const sizes = SIZES.filter((s) => it.sizes[s]);
  const row = (k, v, sub = '') => `<dt>${k}</dt><dd>${v}${sub ? `<small>${sub}</small>` : ''}</dd>`;
  modal(`<div class="tzhead"><div><span class="label"><span class="nobr">${o.num}</span>, ТЗ&nbsp;${n} из&nbsp;${o.items.length}</span><h2 id="dlg-t">${it.sku ? modelName(it) : 'Новое изделие'}</h2></div><button type="button" class="iconbtn" data-act="close" aria-label="Закрыть">${I.close}</button></div>
    <dl class="tzfacts">
      <div><dt>Срок сдачи</dt><dd>${dateRu(o.delivery.due)}</dd></div>
      <div><dt>Количество</dt><dd>${qtyOf(it)}&nbsp;шт</dd></div>
      <div><dt>Упаковка</dt><dd>${packName(it.pack)}</dd></div>
      <div><dt>Клиент</dt><dd>${esc(o.client.company || '—')}</dd></div>
    </dl>
    <section class="tzsec" aria-labelledby="tz-gar"><h3 id="tz-gar">Изделие и&nbsp;полотно</h3>
      <dl class="tzrows">
        ${row('Модель', it.sku ? `${modelName(it)}, ${it.sku}` : '—')}
        ${row('Ткань', fabricName(it) || '—', fabricSpec(it))}
        ${row('Цвет', it.color != null ? `<span class="tzsw" style="background:${colorHex(it)}"></span>${colorName(it)}, ${it.color}` : '—')}
        <dt>Размеры</dt><dd>${sizes.length ? `<div class="tzsizes"><table><thead><tr>${sizes.map((s) => `<th scope="col">${sizeLabel(s)}</th>`).join('')}<th scope="col">Всего</th></tr></thead><tbody><tr>${sizes.map((s) => `<td>${it.sizes[s]}</td>`).join('')}<td><b>${qtyOf(it)}</b></td></tr></tbody></table></div>` : '<p class="tzempty">Размеры не&nbsp;заполнены</p>'}</dd>
      </dl>
    </section>
    <section class="tzsec" aria-labelledby="tz-pl"><h3 id="tz-pl">Лист размещения</h3>
      ${missing.length ? `<p class="flag warn">${icon('alert')}<span>Нет макета: ${missing.join(', ')}. Загрузите до&nbsp;отправки в&nbsp;работу.</span></p>` : ''}
      ${it.flat ? `<div class="tzpics">${views.map((v) => `<figure class="stage"><figcaption>${v === 'front' ? 'Перед' : 'Спина'}</figcaption>${garmentSvg(it, v, 'sheet')}</figure>`).join('')}</div>` : '<p class="tzempty">Модель не&nbsp;выбрана, размещение не&nbsp;построено</p>'}
    </section>
    <section class="tzsec" aria-labelledby="tz-pr"><h3 id="tz-pr">Нанесения${it.prints.length ? `, ${it.prints.length}` : ''}</h3>
      ${it.prints.length ? `<div class="tzps">${it.prints.map((p, i) => {
        const z = ZONE(p.zone);
        const { v, h } = offsets(geo(it.flat, viewOf(p.zone)), z, p);
        const name = p.logo ? p.logo.name || (p.logo.kind === 'text' ? `Текст «${p.logo.text}»` : 'Макет') : '';
        return `<article class="tzp" aria-labelledby="tz-p${i}">
          ${it.flat ? `<figure class="tzcrop">${garmentSvg(it, viewOf(p.zone), 'tz', { only: i })}</figure>` : ''}
          <div class="tzpi"><h4 id="tz-p${i}"><span class="tznum" aria-hidden="true">${i + 1}</span>${zoneName(it, p.zone)}</h4>
            <dl class="tzrows">
              ${row('Техника', `${techName(p.tech)}${SUB_TECHS.includes(p.tech) ? (subbed(p) ? ', на подряде' : ', наш цех') : ''}`)}
              ${MAX_COLORS[p.tech] ? row('Цветов', colorsOf(p)) : ''}
              ${fxOf(p) ? row('Эффект', fxName(R.SCREEN_FX.find((f) => f.key === fxOf(p)))) : ''}
              ${hasPantone(p.tech) && p.pantone ? row('Pantone', esc(p.pantone)) : ''}
              ${p.tech === 'embroidery' && p.threads ? row('Нитки', esc(p.threads)) : ''}
              ${p.tech === 'embroidery' && p.embDop ? row('Доп', EMB_DOP.find(([v]) => v === p.embDop)[1]) : ''}
              ${row('Размер макета', `${p.w} × ${hOf(p)}&nbsp;мм`)}
              ${row('Отступ', `${v.mm}&nbsp;мм ${v.name}`)}
              ${h ? row('По ширине', offText(h)) : ''}
              ${p.rot ? row('Поворот', `${Math.round(p.rot)}°`) : ''}
              ${p.flip ? row('Отражение', p.flip === 'h' ? 'по горизонтали' : 'по вертикали') : ''}
              ${row('Комментарий', p.note ? esc(p.note) : '—')}
            </dl>
            ${p.logo ? `<div class="tzart">${logoThumb(it, p)}<span title="${esc(name)}">${esc(name)}</span></div>` : '<p class="tzmiss">Макет не&nbsp;загружен</p>'}
          </div></article>`;
      }).join('')}</div>` : '<p class="tzempty">Нанесений нет</p>'}
    </section>
    <section class="tzsec" aria-labelledby="tz-etc"><h3 id="tz-etc">Обработки, бирки, пошив</h3>
      <dl class="tzrows">
        ${row('Обработки', it.extras.map((c) => esc(extraText(it, c))).join(', ') || 'нет')}
        ${it.looks.length ? row('Доп. кастомизация', it.looks.map(customName).join(', '), esc(it.looksNote)) : ''}
        ${row('Бирки', it.labels.map(labelText).join('; ') || 'нет', esc(it.labels.find((l) => l.type === 'brand')?.note))}
        ${row('Упаковка', packName(it.pack), it.pack === 'zip-print' && zipArea(it) ? `Пакет ${it.packW}&nbsp;×&nbsp;${it.packH}&nbsp;мм, макет до&nbsp;${zipArea(it).w}&nbsp;×&nbsp;${zipArea(it).h}&nbsp;мм, шелкография` : it.pack === 'other' ? esc(it.packNote) : '')}
        ${it.notes ? row('Крой и пошив', esc(it.notes)) : ''}
      </dl>
      ${tzAttach(it)}
    </section>
    <p class="note">В ТЗ для цеха нет цен. PDF собирается при&nbsp;отправке заказа в&nbsp;работу.</p>
    <div class="foot"><button type="button" class="btn primary" data-act="close">Понятно</button></div>`, 'tzdoc');
}
function kpDoc(o) {
  modal(`<div style="display:flex;justify-content:space-between;gap:12px;align-items:flex-start"><div><span class="label">Коммерческое предложение, <span class="nobr">${o.num}</span></span><h2 id="dlg-t">${esc(o.client.company || 'Клиент')}</h2></div><button type="button" class="iconbtn" data-act="close" aria-label="Закрыть">${I.close}</button></div>
    <table class="lines kplines"><thead><tr><th>Изделие</th><th class="r">Тираж</th><th class="r">Сумма</th></tr></thead><tbody>
    ${o.items.map((it) => `<tr><td><div class="kpitem">${it.flat ? `<div class="kpviews">${['front', 'back'].filter((v) => v === 'front' || it.prints.some((p) => viewOf(p.zone) === v)).map((v) => `<div class="stage">${garmentSvg(it, v, 'plain')}</div>`).join('')}</div>` : ''}<div>${it.sku ? modelName(it) : 'Новое изделие'}${it.color != null ? `<small>${colorName(it)}</small>` : ''}${it.prints.length ? `<small>${it.prints.map((p) => `${techName(p.tech)}: ${lowerFirst(zoneName(it, p.zone))}`).join('; ')}</small>` : ''}</div></div></td><td class="r">${qtyOf(it)}&nbsp;шт<small>${unitOf(it) ? `по ${rub(unitOf(it))}` : ''}</small></td><td class="r">${unitOf(it) ? rub(totalOf(it)) : '—'}</td></tr>`).join('')}
    </tbody><tfoot><tr><td colspan="2">Итого</td><td class="r">${rub(totalOrder(o))}</td></tr></tfoot></table>
    ${R.leadDaysOf(o.items.flatMap((it) => it.prints.map((p) => p.tech))) ? `<p class="note">${leadHint(o)}.</p>` : ''}
    <div class="foot"><button type="button" class="btn ghost" data-act="close">Закрыть</button><button type="button" class="btn primary" data-act="kp-pdf">${I.download} Скачать PDF</button></div>`, 'kpdoc');
}
/* КП файлом без окна печати: окно КП → картинка → страницы A4. jsPDF и html2canvas грузятся по первому нажатию.
   Изделия рисуются отдельно: html2canvas не умеет маску SVG, которой красится ткань */
let pdfLibs = null;
const script = (src) => new Promise((ok, bad) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => bad(new Error(src)); document.head.append(s); });
const pdfReady = () => (pdfLibs ??= Promise.all(['vendor/jspdf.umd.min.js', 'vendor/html2canvas.min.js'].map(script)).catch((e) => { pdfLibs = null; throw e; }));
const dataUrl = (blob) => new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(blob); });
const SVG_STYLE = ['fill', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-dasharray', 'opacity', 'mix-blend-mode', 'font-family', 'font-size', 'font-weight', 'display', 'visibility'];
async function svgPng(svg) {
  const { width, height } = svg.getBoundingClientRect();
  const copy = svg.cloneNode(true);
  /* В SVG-картинке нет CSS страницы и внешних файлов: стили — в атрибуты, силуэт и макеты — внутрь data URL */
  const from = [svg, ...svg.querySelectorAll('*')];
  [copy, ...copy.querySelectorAll('*')].forEach((el, i) => { const cs = getComputedStyle(from[i]); el.setAttribute('style', SVG_STYLE.map((k) => `${k}:${cs.getPropertyValue(k)}`).join(';')); });
  await Promise.all([...copy.querySelectorAll('image')].map(async (im) => { const h = im.getAttribute('href'); if (h && !h.startsWith('data:')) im.setAttribute('href', await dataUrl(await (await fetch(h)).blob())); }));
  copy.setAttribute('width', width); copy.setAttribute('height', height);
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
  await img.decode();
  const c = document.createElement('canvas');
  c.width = width * 2; c.height = height * 2;
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  const out = new Image();
  out.src = c.toDataURL('image/png');
  out.style.cssText = `width:${width}px;height:${height}px;display:block`;
  return out;
}
async function kpPdf(btn, o) {
  if (btn.dataset.busy) return;
  btn.dataset.busy = '1';
  btn.setAttribute('aria-disabled', 'true');
  const label = btn.innerHTML;
  btn.textContent = 'Собираю PDF…';
  const dialog = btn.closest('.dialog');
  const host = document.createElement('div');
  try {
    await pdfReady();
    const copy = dialog.cloneNode(true);
    copy.querySelectorAll('.foot, [data-act=close]').forEach((x) => x.remove());
    const pics = await Promise.all([...dialog.querySelectorAll('svg.gsvg')].map(svgPng));
    copy.querySelectorAll('svg.gsvg').forEach((s, i) => s.replaceWith(pics[i]));
    /* Ширина листа A4 при 96 dpi; вне экрана, без тени и ограничений окна */
    host.style.cssText = 'position:fixed;left:-10000px;top:0;width:794px';
    copy.style.cssText = 'width:794px;max-width:none;max-height:none;overflow:visible;box-shadow:none;border-radius:0;transform:none;opacity:1';
    host.append(copy);
    document.body.append(host);
    const canvas = await window.html2canvas(copy, { scale: 2, backgroundColor: getComputedStyle(dialog).backgroundColor, logging: false });
    const pdf = new window.jspdf.jsPDF({ unit: 'pt', format: 'a4' });
    const [pw, ph] = [pdf.internal.pageSize.getWidth(), pdf.internal.pageSize.getHeight()];
    const slice = Math.floor((canvas.width * ph) / pw);
    for (let y = 0; y < canvas.height; y += slice) {
      const part = document.createElement('canvas');
      part.width = canvas.width; part.height = Math.min(slice, canvas.height - y);
      part.getContext('2d').drawImage(canvas, 0, -y);
      if (y) pdf.addPage();
      pdf.addImage(part.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, pw, (part.height * pw) / part.width);
    }
    pdf.save(`КП ${o.num}${o.client.company ? ` ${o.client.company.replace(/[\\/:*?"<>|«»]/g, '')}` : ''}.pdf`);
  } catch {
    toast('Не получилось собрать PDF. Нажмите ещё раз');
  } finally {
    host.remove();
    delete btn.dataset.busy;
    btn.removeAttribute('aria-disabled');
    btn.innerHTML = label;
  }
}
function roleDialog() {
  modal(`<h2 id="dlg-t">Кто смотрит прототип</h2>
    <div class="roles">${Object.entries(ROLES).map(([k, r]) => `<button type="button" class="opt" aria-pressed="${role() === k}" data-act="set-role" data-role="${k}">${av(r.me)}<span><b>${k === 'director' ? `${USERS[r.me]}, ${r.name.toLowerCase()}` : r.name}</b><small>${r.sees}</small></span></button>`).join('')}</div>
    <p class="note">Заказы общие для всех ролей, данные и цены — для примера. Цеха в этот раздел не заходят: они работают в «Производстве».</p>
    <div class="foot"><button type="button" class="btn ghost" data-act="reset" style="margin-right:auto">Вернуть примеры</button><button type="button" class="btn ghost" data-act="close">Закрыть</button></div>`);
}
function newOrderDialog() {
  modal(`<h2 id="dlg-t">Новый заказ</h2>
    <div class="field"><label for="nc">Клиент *</label><input class="input" id="nc" placeholder="Компания или имя" autocomplete="off"><span class="ferr" id="nc-e" hidden>Укажите клиента</span></div>
    <div class="field"><label for="np">Контактное лицо</label><input class="input" id="np" placeholder="Имя, можно позже"></div>
    <div class="foot"><button type="button" class="btn ghost" data-act="close">Отмена</button><button type="button" class="btn primary" data-act="create">Создать и выбрать изделие</button></div>`);
}

/* ── Действия ──────────────────────────────────────────────────────── */
function cur() {
  const [path, query = ''] = location.hash.slice(1).split('?');
  const id = path.split('/')[2];
  const o = S.orders.find((x) => x.id === id);
  if (!o) return {};
  const key = new URLSearchParams(query).get('item');
  return { o, it: o.items.find((i) => i.key === key) || o.items[0] };
}
function commit(o, keepScroll = true) {
  ui.dirty = false;
  o.updated = Date.now();
  save();
  const y = window.scrollY;
  const focusId = document.activeElement?.id;
  route();
  if (keepScroll) window.scrollTo({ top: y });
  /* Перерисовка сама поставила фокус (новое место, крестик панели) — его не перебиваем */
  if (focusId && document.activeElement === document.body) { const el = document.getElementById(focusId); if (el) { el.focus(); if (['text', 'search', 'tel', 'url', 'textarea'].includes(el.type)) el.setSelectionRange(el.value.length, el.value.length); } }
}
function openSection(id) {
  ui.open[id] = true;
  const el = document.getElementById(`sec-${id}`);
  if (!el) return;
  setSec(el, true);
  el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  el.querySelector('summary').focus({ preventScroll: true });
}
const toggle = (arr, v) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
/* Свёрнутое меню — полоса значков (только шире 1024 px); выбор помнит браузер отдельно от данных прототипа */
function setFold(min) {
  document.documentElement.classList.toggle('side-min', min);
  const b = document.querySelector('.fold');
  const label = min ? 'Развернуть меню' : 'Свернуть меню';
  b.setAttribute('aria-expanded', String(!min)); b.setAttribute('aria-label', label); b.title = label;
  // в свёрнутом виде подпись пункта — во всплывающей подсказке
  document.querySelectorAll('.side .nav > *').forEach((el) => (min ? (el.title = el.querySelector('.lbl').textContent) : el.removeAttribute('title')));
  try { localStorage.setItem('pinhead-proto-side', min ? '1' : '0'); } catch { /* без памяти — только до перезагрузки */ }
}
setFold((() => { try { return localStorage.getItem('pinhead-proto-side') === '1'; } catch { return false; } })());
/* Тема: атрибут на <html> ставит скрипт в <head> до отрисовки; здесь — переключатель в меню */
/* Смена темы: новая тема расходится кругом от тумблера (View Transition + Motion), ручка едет пружиной и разворачивается с полпути */
let themeWant = null;
function setTheme(dark) {
  const sw = document.querySelector('[data-act=theme-toggle]');
  themeWant = dark;
  /* Применяет последнюю выбранную тему: отложенный колбэк перехода не вернёт старую после второго нажатия */
  const apply = () => {
    if (themeWant) document.documentElement.dataset.theme = 'dark'; else delete document.documentElement.dataset.theme;
    sw?.setAttribute('aria-checked', String(themeWant));
  };
  const track = sw?.querySelector('.track');
  if (calm() || !track) { apply(); } else {
    const knob = track.firstElementChild;
    knob.themeAnim?.stop();
    knob.themeAnim = M.animate(knob, { x: dark ? track.clientWidth - track.clientHeight : 0 }, SPRING_THEME);
    const root = document.documentElement;
    if (document.startViewTransition && !root.classList.contains('theme-vt')) {
      root.classList.add('theme-vt');
      const vt = document.startViewTransition(apply);
      vt.ready.then(() => {
        const r = track.getBoundingClientRect();
        const [cx, cy] = [r.left + r.width / 2, r.top + r.height / 2];
        const far = Math.hypot(Math.max(cx, innerWidth - cx), Math.max(cy, innerHeight - cy)) * THEME_REVEAL_OVER;
        M.animate(root, { clipPath: [`circle(0px at ${cx}px ${cy}px)`, `circle(${far}px at ${cx}px ${cy}px)`] }, { ...THEME_REVEAL, pseudoElement: '::view-transition-new(root)' });
      }).catch(() => { /* браузер пропустил переход (вкладка скрыта): тема уже применена без круга */ });
      vt.finished.finally(() => root.classList.remove('theme-vt'));
    } else apply();
  }
  try { localStorage.setItem('pinhead-proto-theme', dark ? 'dark' : 'light'); } catch { /* без памяти — до перезагрузки */ }
}
document.querySelector('[data-act=theme-toggle]')?.setAttribute('aria-checked', String(document.documentElement.dataset.theme === 'dark'));
/* Меню профиля вырастает из кнопки профиля и сжимается обратно. Над кнопкой; в свёрнутом меню — справа от неё */
const pm = document.getElementById('pmenu');
const pmBtn = document.querySelector('.side .user');
const pmShown = () => pm.matches(':popover-open') && !pm.classList.contains('closing');
function setPm(open, quiet = false) {
  if (open === pmShown()) return;
  pmBtn.setAttribute('aria-expanded', String(open));
  pm.anim?.stop(); pm.shrinkMove?.stop();
  if (open) {
    pm.classList.remove('closing');
    pm.showPopover();
    const b = pmBtn.getBoundingClientRect();
    const rail = document.documentElement.classList.contains('side-min') && innerWidth > 1024;
    pm.style.left = `${rail ? b.right + 8 : Math.max(8, b.left - 4)}px`;
    pm.style.bottom = `${innerHeight - (rail ? b.bottom : b.top - 8)}px`;
    pm.querySelector('[role=menuitem]').focus({ preventScroll: true });
    if (calm()) return;
    const from = growFrom(pm, b);
    if (from) pm.anim = M.animate(pm, { x: [from.x, 0], y: [from.y, 0], scale: [from.scale, 1], opacity: [0, 1] }, SPRING_GROW);
    return;
  }
  const done = () => { pm.hidePopover(); pm.classList.remove('closing'); pm.style.transform = ''; pm.style.opacity = ''; };
  if (calm() || quiet) { done(); if (!quiet) pmBtn.focus(); return; }
  pm.classList.add('closing');
  pm.anim = shrinkTo(pm, pmBtn, null);
  if (!pm.anim) { done(); return; }
  pm.anim.then(() => { if (pm.classList.contains('closing')) done(); });
  pmBtn.focus();
}
document.addEventListener('click', (e) => { if (pmShown() && !pm.contains(e.target) && !pmBtn.contains(e.target)) setPm(false); });
/* Стрелки, Home и End ходят по пунктам меню профиля по кругу (шаблон menu); Escape — в общем обработчике слоёв */
document.addEventListener('keydown', (e) => {
  if (!pmShown() || !pm.contains(e.target)) return;
  const items = [...pm.querySelectorAll('[role=menuitem]')].filter((x) => !x.hidden);
  const i = items.indexOf(e.target);
  const to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: items.length - 1 }[e.key];
  if (to == null) return;
  e.preventDefault();
  items[(to + items.length) % items.length].focus();
});
addEventListener('resize', () => { const inside = pm.contains(document.activeElement); setPm(false, true); if (inside) pmBtn.focus({ preventScroll: true }); });
/* Мобильное меню: выезжает пружиной, повторное нажатие посреди движения разворачивает его с текущей точки */
function setMenu(open) {
  const side = document.getElementById('side');
  const scrim = document.getElementById('scrim');
  if (open === side.classList.contains('open') && !side.classList.contains('closing')) return;
  side.menuAnim?.stop(); scrim.menuAnim?.stop();
  /* Фокус идёт за меню: открыли — на первый пункт, закрыли изнутри — обратно на кнопку «Меню» */
  const focusAfter = () => {
    if (open) side.querySelector('.nav a, .nav button:not([hidden])')?.focus({ preventScroll: true });
    else if (side.contains(document.activeElement)) app.querySelector('[data-act=menu]')?.focus({ preventScroll: true });
  };
  if (calm()) { side.classList.toggle('open', open); scrim.classList.toggle('open', open); focusAfter(); return; }
  focusAfter();
  /* Меню справа: уезжает за правый край и чуть сжимается к углу кнопки «Меню» (transform-origin — в CSS) */
  const off = side.offsetWidth + 16;
  const small = 0.94;
  const was = side.classList.contains('open') ? new DOMMatrix(getComputedStyle(side).transform) : null;
  const x = was ? was.m41 : off;
  const s = was ? was.a : small;
  side.classList.toggle('closing', !open);
  side.classList.add('open'); scrim.classList.add('open');
  side.menuAnim = M.animate(side, { x: [x, open ? 0 : off], scale: [s, open ? 1 : small] }, open ? SPRING : SPRING_FAST);
  scrim.menuAnim = M.animate(scrim, { opacity: open ? 1 : 0 }, { duration: 0.2 });
  side.menuAnim.then(() => {
    if (!side.classList.contains('closing')) return;
    side.classList.remove('open', 'closing'); scrim.classList.remove('open');
    requestAnimationFrame(() => { side.style.transform = ''; scrim.style.opacity = ''; });
  });
}
/* Шире планшета меню стоит на месте: следы движения не должны его сдвигать */
matchMedia('(min-width:1025px)').addEventListener('change', (e) => {
  if (!e.matches) return;
  const side = document.getElementById('side');
  side.menuAnim?.stop();
  side.classList.remove('open', 'closing'); document.getElementById('scrim').classList.remove('open');
  side.style.transform = ''; document.getElementById('scrim').style.opacity = '';
});
function closeMenu() { if (document.getElementById('side').classList.contains('open')) setMenu(false); }

document.addEventListener('click', (e) => {
  if (ui.copyMenu && !e.target.closest('.cmenu,.pcopy')) { ui.copyMenu = false; app.querySelector('.cmenu')?.remove(); }
  const row = e.target.closest('[data-go]');
  if (row && !e.target.closest('a,button')) { location.hash = row.dataset.go; return; }
  const t = e.target.closest('[data-act]');
  if (!t || t.tagName === 'INPUT' || t.tagName === 'TEXTAREA') return;
  const a = t.dataset.act;
  /* Пункт меню профиля закрывает меню */
  if (t.closest('#pmenu')) setPm(false, true);
  const { o, it } = cur();
  const draft = o?.status === 'draft';
  switch (a) {
    /* Тот же адрес не перерисует список — тогда и держать меню открытым нечего */
    case 'fpick': if (t.getAttribute('href') !== location.hash) ui.fOpen = `${t.dataset.k}:${t.dataset.v}`; return;
    /* Сброс из пустого результата: поиск стирается здесь, фильтры — переходом по ссылке */
    case 'qreset': ui.q = ''; return;
    case 'menu': setMenu(true); return;
    case 'menu-close': closeMenu(); return;
    case 'fold': setFold(!document.documentElement.classList.contains('side-min')); return;
    case 'pmenu': setPm(!pmShown()); return;
    case 'theme-toggle': setTheme(document.documentElement.dataset.theme !== 'dark'); return;
    case 'soon': toast(`«${t.dataset.what}» в прототип не входит — экран остаётся как сейчас`); return;
    case 'reset': if (confirm('Вернуть прототип к исходным примерам?')) { { const keep = S.role; localStorage.removeItem(KEY); S = norm(seed()); S.role = keep; closeModal(); } location.hash = '#/orders'; route(); } return;
    case 'view': S.view = t.dataset.v; save(); route(); return;
    case 'new-order': closeMenu(); newOrderDialog(); return;
    case 'move': { const m = S.orders.find((x) => x.id === t.dataset.id); const d = t.closest('details'); if (d) d.open = false; moveOrder(m, t.dataset.to); return; }
    case 'role': closeMenu(); roleDialog(); return;
    case 'set-role': S.role = t.dataset.role; save(); closeModal(); ui.q = ''; if (location.hash === '#/orders') route(); else location.hash = '#/orders'; toast(`Вы смотрите как ${USERS[me()]}, ${ROLES[role()].name.toLowerCase()}`); return;
    case 'create': {
      const name = document.getElementById('nc').value.trim();
      if (!name) { document.getElementById('nc').setAttribute('aria-invalid', 'true'); document.getElementById('nc-e').hidden = false; document.getElementById('nc').focus(); return; }
      const num = Math.max(...S.orders.map((x) => Number(x.id))) + 1;
      const due = new Date(); due.setDate(due.getDate() + 14);
      const fresh = { id: String(num), num: `PH-${num}`, status: 'draft', mgr: me(), pay: 'none', items: [mkItem()], client: { company: name, inn: '', contact: document.getElementById('np').value.trim(), phone: '', email: '' }, delivery: { method: 'courier', address: '', due: isoDay(due) }, notes: '', updated: Date.now() };
      S.orders.unshift(fresh); save(); closeModal(); ui.open = {}; ui.group = null;
      location.hash = `#/o/${fresh.id}/item?item=${fresh.items[0].key}`;
      toast(`Заказ ${fresh.num} создан — выберите модель`);
      return;
    }
    case 'close': closeModal(); return;
    /* Только щелчок, начатый на затемнении: выделение текста в поле, отпущенное за окном, окно не закрывает */
    case 'modal-bg': if (e.target === t && downOn === t) closeModal(); return;
    case 'kp-pdf': kpPdf(t, o); return;
    case 'kp': kpDoc(o); return;
    case 'to-send': {
      const box = document.getElementById('send');
      box?.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'center' });
      box?.querySelector('[data-act=send]')?.focus({ preventScroll: true });
      return;
    }
    case 'tz': tzDoc(o, o.items.find((i) => i.key === t.dataset.key)); return;
    case 'go': {
      if (t.dataset.href === '#pay') { const p = document.getElementById('pay'); p?.scrollIntoView({ block: 'center' }); p?.querySelector('[aria-checked=true]')?.focus({ preventScroll: true }); return; }
      if (t.dataset.href.endsWith('/client')) { openClient(); routeKeep(); return; }
      location.hash = t.dataset.href; return;
    }
    case 'open-sec': openSection(t.dataset.sec); return;
    case 'sel-print': {
      const i = Number(t.dataset.i);
      if (ui.drawer && i !== ui.sel) ui.drawerSwap = true;
      ui.sel = i; ui.zoneView = viewOf(it.prints[i].zone); route();
      if (t instanceof SVGElement) document.getElementById(`pr-${i}`)?.focus({ preventScroll: true });
      return;
    }
    case 'marks': ui.marks = !ui.marks; routeKeep(); document.getElementById('dr-look')?.focus({ preventScroll: true }); return;
    case 'help': t.closest('[popover]')?.hidePopover(); toast('Позвали старшего менеджера — он подключится в чате заказа'); return;
    /* Группа и поиск цвета меняют только вид — работают и в отправленном заказе */
    case 'cgroup': {
      if (!it || t.getAttribute('aria-pressed') === 'true') return;
      ui.groupFrom = pillFrom(t);
      ui.cgroup[it.key] = t.dataset.k; ui.cq[it.key] = '';
      routeKeep(); return;
    }
    default:
  }
  if (!o || !draft) return;
  switch (a) {
    case 'add-item': { ui.itemFlip = itemRects(); const n = mkItem(); o.items.push(n); ui.itemAdded = n.key; ui.open = {}; ui.group = 'tshirts'; save(); location.hash = `#/o/${o.id}/item?item=${n.key}`; return; }
    case 'del-item': {
      const gone = t.dataset.key ? o.items.find((x) => x.key === t.dataset.key) : it;
      if (gone) removeItem(o, gone, gone === it);
      return;
    }
    case 'group': {
      const k = t.dataset.k || null;
      if (k === ui.group) return;
      ui.groupFrom = pillFrom(t);
      ui.group = k; route(); return;
    }
    case 'pick': {
      if (t.dataset.f === it.sku || !t.dataset.f) return;
      const first = !it.sku;
      const s = skuOf(t.dataset.f);
      /* Другая категория — другие ткани: прежняя ткань и ступень сбрасываются */
      if (catOf(it) !== s.category) { it.fabric = null; it.tier = null; }
      it.sku = s.code; it.flat = flatOfSku(s); ui.groupItem = it.key;
      /* Размеры вне сетки модели (S, M у шопера) скрыты, но шли бы в тираж и цену — снимаем */
      it.sizes = Object.fromEntries(Object.entries(it.sizes).filter(([k]) => sizesFor(it).includes(k)));
      it.extras = it.extras.filter((c) => extrasFor(it).some((e) => e.code === c));
      it.looks = it.looks.filter((c) => customsFor(it).some((x) => x.id === c));
      const gone = dropForeignPrints(it);
      it.prints.forEach((p) => clampPrint(it, p));
      if (gone.length) ui.sel = null;
      const goneNote = gone.length ? `. Сняты нанесения: ${gone.map((p) => ZONE(p.zone).name.toLowerCase()).join(', ')}` : '';
      if (!first) { commit(o); toast(`Модель: ${modelName(it)}${goneNote}`); return; }
      ui.open = { model: false, fabric: true }; commit(o, false); openSection('fabric'); return;
    }
    case 'tier': {
      const k = t.dataset.i;
      if (t.getAttribute('aria-pressed') === 'true') return;
      ui.groupFrom = pillFrom(t); it.tier = k; it.fabric = null; break;
    }
    case 'fabric': if (it.fabric === t.dataset.i) return; it.fabric = t.dataset.i; ui.pop = true; break;
    case 'color': {
      if (it.color === t.dataset.i || t.getAttribute('aria-disabled') === 'true') return;
      const ring = t.parentElement.querySelector('.cring');
      const r = ring.getBoundingClientRect();
      const box = t.parentElement.getBoundingClientRect();
      ui.ringFrom = getComputedStyle(ring).opacity === '1' ? { x: r.left - box.left, y: r.top - box.top } : null;
      /* Секция не сворачивается: менеджер щёлкает цвета и сравнивает их на превью */
      it.color = t.dataset.i;
      break;
    }
    case 'size-step': {
      const n = Math.max(0, (it.sizes[t.dataset.s] || 0) + Number(t.dataset.d));
      it.sizes = { ...it.sizes, [t.dataset.s]: n };
      ui.bump = t.dataset.s;
      ui.focusStep = `${t.dataset.s}:${t.dataset.d}`;
      break;
    }
    case 'extra': it.extras = toggle(it.extras, t.dataset.id); break;
    case 'label': {
      const { type, v } = t.dataset;
      const cur = it.labels.find((l) => l.type === type);
      const rest = it.labels.filter((l) => l.type !== type);
      const off = cur && (cur.variant ?? '') === v;
      it.labels = off ? rest : [...rest, { type, ...(v ? { variant: v } : {}), ...(cur?.material ? { material: cur.material } : {}) }];
      break;
    }
    case 'look': it.looks = toggle(it.looks, t.dataset.id); break;
    case 'grommet': it.grommet = t.dataset.id; if (it.grommet === 'other') ui.focusAfter = 'grom-c'; break;
    /* Брендовая бирка — один вид; повторное нажатие снимает. Картинка и комментарий переходят к новому виду */
    case 'brand': {
      const cur = it.labels.find((l) => l.type === 'brand');
      const rest = it.labels.filter((l) => l.type !== 'brand');
      it.labels = cur?.mat === t.dataset.id ? rest : [{ ...cur, type: 'brand', mat: t.dataset.id }, ...rest];
      if (t.dataset.id === 'custom' && cur?.mat !== 'custom') ui.focusAfter = 'brand-p';
      break;
    }
    case 'attach-del': setAttach(it, t.dataset.to, null); ui.focusAfter = null; break;
    case 'mode': if (it.mode === t.dataset.v || (t.dataset.v === 'base' && !it.mode)) return; it.mode = t.dataset.v; ui.focusAfter = null; break;
    case 'pack': it.pack = t.dataset.id; break;
    /* Ещё макет на то же место: под текущим, той же техникой, ширина по стандарту места */
    case 'pmore': {
      const cur = it.prints[ui.sel];
      const p = { zone: cur.zone, tech: cur.tech, rot: 0, x: cur.x, y: Math.round(cur.y + hOf(cur) + 10), w: Math.min(ZONE(cur.zone).def.w, cur.w), logo: null };
      it.prints.splice(ui.sel + 1, 0, clampPrint(it, p));
      ui.sel += 1; ui.newPrint = ui.sel; ui.focusChip = ui.sel; ui.focusAfter = 'pm-drop';
      break;
    }
    case 'zone': {
      const i = it.prints.findIndex((p) => p.zone === t.dataset.z);
      if (i >= 0) { ui.sel = i; route(); return; }
      const p = { zone: t.dataset.z, tech: R.DEFAULT_PRINT_METHOD, ...ZONE(t.dataset.z).def, logo: null };
      p.w = Math.min(p.w, sizeLimit(it, p).maxW);
      it.prints.push(clampPrint(it, p));
      ui.sel = it.prints.length - 1;
      if (ui.drawer) { ui.viewSwap = ui.zoneView !== viewOf(p.zone); ui.zoneView = viewOf(p.zone); ui.newPrint = ui.sel; ui.focusChip = ui.sel; }
      break;
    }
    /* Одна кнопка раздела открывает редактор: места отмечают там, строкой мест или «+» на холсте */
    case 'pedit': {
      const free = it.prints.findIndex((p) => !p.logo);
      openDrawer(it, it.prints.length ? Math.max(free, 0) : -1, 'front');
      routeKeep(); return;
    }
    case 'popen': {
      const i = Number(t.dataset.i);
      if (ui.drawer && ui.sel === i) return;
      if (ui.drawer && t.closest('.groups')) ui.groupFrom = pillFrom(t);
      openDrawer(it, i);
      routeKeep(); return;
    }
    case 'pclose': {
      /* «Готово» в панели клиента не закрывает её, пока поля пустые или с ошибкой: подсвечиваем и ставим фокус
         на первое. Крестик и затемнение закрывают без проверки — недочёты держит чек-лист отправки */
      const miss = ui.cdrawer && t.closest('.dfoot') && o ? clientIssues(o) : [];
      if (miss.length) {
        ui.tried = true; route();
        document.getElementById(miss[0])?.focus();
        toast(miss.length === 1 ? 'Заполните поле, отмеченное красным' : 'Заполните поля, отмеченные красным');
        return;
      }
      closeDrawer(); return;
    }
    case 'client-open': openClient(); routeKeep(); return;
    case 'tview': {
      const i = it.prints.findIndex((p) => viewOf(p.zone) === t.dataset.v);
      openDrawer(it, i, t.dataset.v); routeKeep(); return;
    }
    case 'psub': {
      const p = it.prints[ui.sel];
      if (subbed(p) === (t.dataset.v === '1')) return;
      ui.groupFrom = pillFrom(t);
      p.sub = t.dataset.v === '1';
      if (!p.sub) clampPrint(it, p);
      ui.focusAfter = t.id; break;
    }
    case 'pdop': {
      const p = it.prints[ui.sel];
      if ((p.embDop || '') === t.dataset.v) return;
      ui.groupFrom = pillFrom(t);
      p.embDop = t.dataset.v;
      ui.focusAfter = t.id; break;
    }
    case 'pdfpage': placePdfPage(o, ui.pdf.it, ui.pdf.print, Number(t.dataset.n), document.getElementById('pdf-zone').value).catch(() => toast('Страница не прочиталась. Нажмите ещё раз')); return;
    case 'pdfpick': pdfDialog(); return;
    case 'pnote': ui.noteOpen = it.prints[ui.sel]; ui.focusAfter = 'pf-note'; routeKeep(); return;
    case 'ptech': {
      const p = it.prints[Number(t.dataset.i)];
      if (p.tech === t.dataset.id) return;
      delete p.sub;
      ui.groupFrom = pillFrom(t); ui.techPop = Number(t.dataset.i);
      ui.techFlip = { i: t.dataset.i, was: p.tech, h: Object.fromEntries([...t.parentElement.querySelectorAll('.tch')].map((r) => [r.dataset.id, r.offsetHeight])) };
      p.tech = t.dataset.id;
      break;
    }
    case 'pstep': {
      const p = it.prints[ui.sel];
      const d = Number(t.dataset.d);
      if (t.dataset.k === 'r') { p.rot = snapRot((p.rot || 0) + d * 5); clampPrint(it, p); p.y = Math.round(p.y); }
      else if (t.dataset.k === 'w') resizePrint(it, p, p.w + d * 10);
      else {
        const sleeve = ZONE(p.zone).type === 'sleeve';
        if (t.dataset.k === 'y' || sleeve) p.y += d * 5; else p.x += d * 5;
        clampPrint(it, p); p.x = Math.round(p.x); p.y = Math.round(p.y);
      }
      break;
    }
    case 'ptpl': {
      /* Макет переезжает — окно увеличения считается заново вокруг нового места */
      ui.zoomAt = null;
      const p = it.prints[ui.sel];
      const tp = placeTemplates(it, p)[Number(t.dataset.n)];
      Object.assign(p, { x: tp.x }, tp.y === undefined ? {} : { y: tp.y, w: tp.w, rot: 0 });
      clampPrint(it, p); ui.focusAfter = `tpl-${t.dataset.n}`; break;
    }
    case 'text-logo': {
      const p = it.prints[ui.sel];
      const name = (o.client.company || '').replace(/^(ООО|АО|ПАО|ИП|ЗАО)\s+/i, '').replace(/[«»"]/g, '').trim().toUpperCase().slice(0, 12);
      p.logo = txt(name || 'ЛОГОТИП', isDark(it) ? '#F7F7F5' : '#17181B');
      clampPrint(it, p); ui.focusAfter = 'pm-del'; break;
    }
    case 'logo-del': { it.prints[ui.sel].logo = null; ui.focusAfter = 'pm-drop'; break; }
    case 'pgrow': { const p = it.prints[Number(t.dataset.i)]; const g = minFix(p, p.tech); if (g) { p.w = g.w; clampPrint(it, p); } break; }
    case 'pfit': { const p = it.prints[Number(t.dataset.i)]; p.w = sizeLimit(it, p).maxW; clampPrint(it, p); break; }
    case 'zoom': {
      ui.zoomFrom = app.querySelector('.canvas svg')?.getAttribute('viewBox');
      const d = Number(t.dataset.d);
      const next = d ? Math.min(ZOOMS.length - 1, Math.max(0, (ui.zoom || 0) + d)) : 0;
      if (next === (ui.zoom || 0)) return;
      ui.zoom = next; ui.zoomAt = null; ui.focusAfter = t.id; route(); return;
    }
    case 'pcopymenu': { ui.copyMenu = !ui.copyMenu; ui.focusAfter = ui.copyMenu ? 'cm-0' : `pr-${ui.sel}`; route(); return; }
    case 'pcopy': {
      const src = it.prints[ui.sel];
      const z = ZONE(t.dataset.z);
      /* Место и отступы — нового места, остальное — как у исходного */
      const p = { ...src, ...z.def, zone: z.id, w: src.w };
      p.w = Math.min(p.w, sizeLimit(it, p).maxW);
      it.prints.push(clampPrint(it, p));
      ui.copyMenu = false;
      ui.sel = it.prints.length - 1;
      ui.viewSwap = ui.zoneView !== viewOf(p.zone); ui.zoneView = viewOf(p.zone); ui.newPrint = ui.sel; ui.focusAfter = `pr-${ui.sel}`;
      commit(o);
      toast(`Копия на «${zoneName(it, z.id)}» добавлена`);
      return;
    }
    case 'pflip': { const p = it.prints[ui.sel]; p.flip = { h: 'v', v: null }[p.flip] ?? 'h'; ui.focusAfter = `pr-${ui.sel}`; break; }
    case 'pcut': {
      /* Выбор переходит на соседнее нанесение с тем же номером — окно увеличения считается заново */
      ui.zoomAt = null;
      const i = ui.sel;
      if (!it.prints[i]) return;
      const name = zoneName(it, it.prints[i].zone);
      it.prints.splice(i, 1);
      ui.sel = it.prints.length ? Math.min(i, it.prints.length - 1) : -1;
      if (ui.sel >= 0) ui.zoneView = viewOf(it.prints[ui.sel].zone);
      ui.focusAfter = ui.sel >= 0 ? `pr-${ui.sel}` : null;
      commit(o);
      toast(`Нанесение «${name}» удалено`);
      return;
    }
    /* Удалить слой, не закрывая панель: выбор переходит на соседний слой того же места */
    /* Дубль слоя: тот же макет, техника и размер — над исходным, сдвинут вниз на высоту + 10 мм */
    case 'ldup': {
      const k = Number(t.dataset.i);
      const src = it.prints[k];
      const p = clampPrint(it, { ...src, logo: { ...src.logo }, y: Math.round(src.y + hOf(src) + 10) });
      it.prints.splice(k + 1, 0, p);
      ui.sel = k + 1; ui.newPrint = ui.sel; ui.focusAfter = `ldup-${ui.sel}`;
      break;
    }
    case 'ldel': {
      ui.zoomAt = null;
      const k = Number(t.dataset.i);
      const zone = it.prints[k].zone;
      it.prints.splice(k, 1);
      const rest = it.prints.flatMap((x, j) => (x.zone === zone ? [j] : []));
      ui.sel = rest.filter((j) => j < k).pop() ?? rest[0];
      ui.focusAfter = rest.length > 1 ? `ly-${ui.sel}` : 'pm-more';
      break;
    }
    case 'pdel': {
      const i = Number(t.dataset.i);
      const gone = it.prints[i];
      /* Номер ищется заново после анимации: за это время список могли изменить, удалить нужно именно это нанесение */
      closeDrawer(() => collapseRow(i, () => { const at = it.prints.indexOf(gone); if (at >= 0) it.prints.splice(at, 1); ui.sel = null; ui.focusZone = gone.zone; commit(o); }));
      return;
    }
    case 'pay': o.pay = t.dataset.v; break;
    case 'method': o.delivery.method = t.dataset.v; break;
    case 'send': {
      if (checklist(o).some((c) => !c.ok)) { ui.tried = true; route(); toast('Сначала закройте пункты списка'); document.getElementById('send')?.scrollIntoView({ block: 'center' }); return; }
      /* Второе нажатие, пока собирается ТЗ, — не вторая отправка */
      if (t.dataset.busy) return;
      t.dataset.busy = '1';
      t.setAttribute('aria-disabled', 'true'); t.textContent = 'Собираем ТЗ…';
      setTimeout(() => { if (o.status !== 'draft') return; o.status = 'ready'; o.sentAt = Date.now(); commit(o, false); toast(`${o.num} отправлен в работу`); }, 900);
      return;
    }
    default: return;
  }
  commit(o);
});

document.addEventListener('toggle', (e) => {
  const d = e.target;
  if (d.dataset?.sec) ui.open[d.dataset.sec] = d.open;
  if (d.dataset?.g) ui.open[d.dataset.g] = d.open;
}, true);

let typing;
/* Свой таймер у поиска цвета: общий с полями размеров отменял бы их отложенное сохранение */
let cTyping;
document.addEventListener('input', (e) => {
  const t = e.target;
  const a = t.dataset.act;
  if (a === 'search') { ui.q = t.value; clearTimeout(typing); typing = setTimeout(() => { const [from, to] = [t.selectionStart, t.selectionEnd]; route(); const s = app.querySelector('[data-act=search]'); if (!s) return; s.focus(); s.setSelectionRange(from, to); }, 150); return; }
  const { o, it } = cur();
  if (a === 'csearch' && it) {
    ui.cq[it.key] = t.value;
    clearTimeout(cTyping);
    cTyping = setTimeout(() => { const [from, to] = [t.selectionStart, t.selectionEnd]; routeKeep(); const s = app.querySelector('[data-act=csearch]'); s?.focus({ preventScroll: true }); s?.setSelectionRange(from, to); }, 150);
    return;
  }
  if (!o || o.status !== 'draft') return;
  if (a === 'size') {
    const v = t.value.replace(/\D/g, '').slice(0, 5);
    t.value = v;
    it.sizes[t.dataset.s] = Number(v) || 0;
    t.closest('.size').classList.toggle('has', !!Number(v));
    clearTimeout(typing); typing = setTimeout(() => commit(o), 400);
    return;
  }
  if (a === 'notes') { it.notes = t.value; save(); return; }
  if (a === 'xnote') { it[t.dataset.k] = t.value; save(); return; }
  if (a === 'brand-note') { const l = it.labels.find((x) => x.type === 'brand'); if (l) l.note = t.value; save(); return; }
  /* Цена кастомной бирки и размер пакета меняют цену и шаблон: перерисовка — когда менеджер перестал печатать */
  if (a === 'brand-price' || a === 'pack-size') {
    const v = a === 'brand-price' ? t.value.replace(',', '.').replace(/[^\d.]/g, '').slice(0, 8) : t.value.replace(/\D/g, '').slice(0, 4);
    t.value = a === 'brand-price' ? v.replace('.', ',') : v;
    if (a === 'brand-price') { const l = it.labels.find((x) => x.type === 'brand'); if (l) l.price = v; } else it[t.dataset.k] = v;
    clearTimeout(typing); typing = setTimeout(() => { ui.focusAfter = t.id; commit(o); }, 600);
    return;
  }
  if (a === 'pfield' && it.prints[ui.sel]) { it.prints[ui.sel][t.dataset.k] = t.value.trimStart(); save(); return; }
  if (a === 'order-notes') {
    o.notes = t.value; save();
    if (t.getAttribute('aria-invalid') && t.value.trim()) { t.removeAttribute('aria-invalid'); t.nextElementSibling?.remove(); }
    return;
  }
  if (a === 'client') {
    const k = t.dataset.k;
    if (k === 'phone') {
      /* Backspace по скобке или дефису стирает цифру перед ним; каретка — после той же по счёту цифры */
      const prev = t.dataset.prev ?? t.defaultValue;
      let raw = t.value;
      let caret = t.selectionStart;
      if (e.inputType === 'deleteContentBackward' && raw.length < prev.length && phoneDigits(raw).length === phoneDigits(prev).length) {
        const i = raw.slice(0, caret).search(/\d\D*$/);
        if (i >= 0) { raw = raw.slice(0, i) + raw.slice(i + 1); caret = i; }
      }
      const before = phoneDigits(raw.slice(0, caret)).length;
      t.value = phoneMask(raw);
      let pos = 0;
      for (let seen = 0; pos < t.value.length && seen < before; pos++) if (/\d/.test(t.value[pos])) seen++;
      t.setSelectionRange(pos, pos);
      t.dataset.prev = t.value;
    }
    if (k === 'inn') t.value = t.value.replace(/\D/g, '').slice(0, 12);
    if (['due', 'address'].includes(k)) o.delivery[k] = t.value; else o.client[k] = t.value;
    save();
    const fixed = k === 'phone' ? phoneFull(t.value) : k === 'inn' ? !innErr(t.value) : k === 'email' ? !emailErr(t.value) : true;
    if (t.getAttribute('aria-invalid') && t.value && fixed) { t.removeAttribute('aria-invalid'); t.nextElementSibling?.remove(); }
  }
});
document.addEventListener('change', (e) => {
  const t = e.target;
  const { o } = cur();
  if ((t.dataset.act === 'client' || t.dataset.act === 'width' || t.dataset.k === 'pantone') && o) {
    /* Поле покинули нажатием на кнопку: перерисовка до отпускания подменила бы кнопку под курсором, и нажатие
       потерялось бы («Готово» со второго раза). Данные сохраняются сразу, экран — после отпускания */
    o.updated = Date.now(); save(); ui.dirty = true;
    const redraw = () => setTimeout(() => {
      if (!ui.dirty || app.querySelector('.drawer[data-closing]')) return;
      ui.dirty = false; commit(o);
    });
    /* Ушли по Tab: в момент change фокус ещё не на новом поле. Перерисовка после перехода вернёт его по id */
    if (pressing) document.addEventListener('pointerup', redraw, { once: true }); else redraw();
  }
  if (t.dataset.act === 'pselect' && o) {
    const p = cur().it.prints[ui.sel];
    if (p) { p[t.dataset.k] = t.dataset.k === 'colors' ? Number(t.value) : t.value; commit(o); }
  }
  if (t.dataset.act === 'upload' && o && t.files[0]) loadArt(o, t.files[0]);
  if (t.dataset.act === 'attach' && o && t.files[0]) loadAttach(o, t.dataset.to, t.files[0]);
});
/* Картинка к шнуру, бирке или упаковке: PDF и AI — первая страница картинкой, остальное — как есть */
function setAttach(it, to, v) {
  if (to === 'preview') it.customPic = v;
  else if (to === 'lace') it.laceImg = v;
  else if (to === 'pack') it.packArt = v;
  else { const l = it.labels.find((x) => x.type === 'brand'); if (l) l.img = v; }
}
async function loadAttach(o, to, file) {
  const { it } = cur();
  if (file.size > 15 * 1024 * 1024) { toast('Файл больше 15 МБ — уменьшите или сохраните в PDF'); return; }
  try {
    const src = /\.(pdf|ai)$/i.test(file.name)
      ? await pageImage(await (await pdfjs()).getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise, 1, PDF_SIDE)
      : await new Promise((ok, bad) => { const r = new FileReader(); r.onload = () => { const img = new Image(); img.onload = () => ok(r.result); img.onerror = bad; img.src = r.result; }; r.onerror = bad; r.readAsDataURL(file); });
    setAttach(it, to, { kind: 'img', src, name: file.name });
    commit(o); toast('Картинка загружена');
  } catch { toast('Не получилось прочитать файл — нужен PDF, AI, SVG, PNG или JPG'); }
}
/* Макет из выбора файла или перетаскивания: имя файла сохраняется для строки «Макет» */
function loadArt(o, file) {
  const { it } = cur();
  const p = it.prints[ui.sel];
  if (!p) return;
  ui.focusAfter = 'pm-del';
  if (/\.(pdf|ai)$/i.test(file.name)) { readPdf(o, it, p, file); return; }
  if (file.size > 15 * 1024 * 1024) { ui.focusAfter = null; toast('Файл больше 15 МБ — уменьшите или сохраните в PDF'); return; }
  const r = new FileReader();
  r.onload = () => {
    const img = new Image();
    img.onload = () => {
      p.logo = { kind: 'img', src: r.result, name: file.name, ...trimImage(img) };
      clampPrint(it, p); commit(o); toast('Макет загружен');
    };
    img.onerror = () => { ui.focusAfter = null; toast('Не получилось прочитать файл — нужен PDF, AI, SVG или PNG'); };
    img.src = r.result;
  };
  r.readAsDataURL(file);
}
/* PDF и AI (с PDF-совместимостью): страницы рисует pdf.js — сборка legacy той же версии, что в рабочем проекте
   (pdfjs-dist 4.10.38), грузится по первому файлу. Одна страница встаёт сразу, из нескольких менеджер выбирает
   страницу и место. Прочитанный файл помнится до перезагрузки: со второй страницей не нужно грузить его заново */
const PDF_THUMBS = 24;
const PDF_SIDE = 1400;
let pdfLib = null;
const pdfjs = () => (pdfLib ??= import('./vendor/pdfjs/pdf.min.mjs').then((m) => {
  m.GlobalWorkerOptions.workerSrc = new URL('vendor/pdfjs/pdf.worker.min.mjs', document.baseURI).href;
  return m;
}).catch((e) => { pdfLib = null; throw e; }));
async function pageImage(doc, n, side) {
  const page = await doc.getPage(n);
  const one = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: side / Math.max(one.width, one.height) });
  const c = document.createElement('canvas');
  c.width = Math.ceil(viewport.width); c.height = Math.ceil(viewport.height);
  /* Фон прозрачный: пустые поля страницы срежет trimImage, на изделии видна только графика */
  await page.render({ canvasContext: c.getContext('2d'), viewport, background: 'rgba(0,0,0,0)' }).promise;
  return c.toDataURL('image/png');
}
/* Пока файл читается, менеджер может уйти к другому изделию, удалить нанесение или отправить заказ */
const canPlace = (o, it, p) => S.orders.includes(o) && o.status === 'draft' && o.items.includes(it) && it.prints.includes(p);
const PDF_LOST = 'Макет не поставлен: нанесение удалено или заказ уже отправлен';
async function readPdf(o, it, p, file) {
  if (file.size > 15 * 1024 * 1024) { ui.focusAfter = null; toast('Файл больше 15 МБ — уменьшите или сохраните в PDF'); return; }
  toast('Читаем страницы файла…');
  let pdf;
  try {
    const lib = await pdfjs();
    const doc = await lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
    const pages = [];
    for (let n = 1; n <= Math.min(doc.numPages, PDF_THUMBS); n++) pages.push({ n, thumb: await pageImage(doc, n, 240) });
    pdf = { order: o.id, name: file.name, doc, total: doc.numPages, pages };
  } catch {
    if (!canPlace(o, it, p)) { toast(PDF_LOST); return; }
    /* Не прочитался (AI без PDF-совместимости, повреждённый файл) — как раньше: макет подписью с именем файла */
    p.logo = { ...txt(file.name.replace(/\.[^.]+$/, '').toUpperCase().slice(0, 12), isDark(it) ? '#F7F7F5' : '#17181B'), name: file.name };
    clampPrint(it, p); commit(o);
    toast('Страницы файла не прочитались — макет принят подписью. AI сохраните с PDF-совместимостью');
    return;
  }
  if (!canPlace(o, it, p)) { toast(PDF_LOST); return; }
  ui.pdf = pdf;
  if (pdf.total === 1) { placePdfPage(o, it, p, 1, p.zone).catch(() => toast('Страница не прочиталась. Загрузите файл ещё раз')); return; }
  if (cur().it !== it) { toast(`Файл прочитан. Вернитесь к изделию «${modelName(it)}» и выберите страницу`); return; }
  ui.sel = it.prints.indexOf(p);
  pdfDialog();
}
function pdfDialog() {
  const { it } = cur();
  ui.pdf.it = it; ui.pdf.print = it.prints[ui.sel];
  const { name, total, pages } = ui.pdf;
  const zone = it.prints[ui.sel]?.zone;
  const zones = ['front', 'back'].flatMap((v) => zonesFor(it.flat, v));
  modal(`<div class="tzhead"><div><span class="label" title="${esc(name)}">${esc(name)}, ${total}&nbsp;${plural(total, 'страница', 'страницы', 'страниц')}</span><h2 id="dlg-t">Какую страницу поставить</h2></div><button type="button" class="iconbtn" data-act="close" aria-label="Закрыть">${I.close}</button></div>
    <div class="field"><label for="pdf-zone">Место на&nbsp;изделии</label>${selectBox('id="pdf-zone"', zones.map((z) => `<option value="${z.id}"${z.id === zone ? ' selected' : ''}>${zoneName(it, z.id)}</option>`).join(''))}<span class="hint">На&nbsp;другом месте с&nbsp;макетом страница встанет новым слоем.</span></div>
    <ul class="pdfpages" role="list">${pages.map((pg) => `<li><button type="button" class="pdfpage" data-act="pdfpage" data-n="${pg.n}" aria-label="Страница ${pg.n}"><span class="pdfthumb" style="background:${colorHex(it)}"><img src="${pg.thumb}" alt=""></span><span>Страница ${pg.n}</span></button></li>`).join('')}</ul>
    ${total > pages.length ? `<p class="hint">Показаны первые ${pages.length} из&nbsp;${total} страниц.</p>` : ''}`, 'pdfpick');
}
async function placePdfPage(o, it, print, n, zoneId) {
  /* Второе нажатие, пока страница рисуется, поставило бы её ещё одним слоем */
  if (ui.pdfBusy) return;
  ui.pdfBusy = true;
  document.querySelectorAll('.pdfpage').forEach((b) => b.setAttribute('aria-disabled', 'true'));
  const { doc, name } = ui.pdf;
  const src = await pageImage(doc, n, PDF_SIDE).finally(() => { ui.pdfBusy = false; document.querySelectorAll('.pdfpage').forEach((b) => b.removeAttribute('aria-disabled')); });
  const img = new Image();
  await new Promise((ok) => { img.onload = ok; img.onerror = ok; img.src = src; });
  /* Страница встаёт в выбранное нанесение; на другом месте — в пустое нанесение там, иначе новым слоем */
  if (!canPlace(o, it, print)) { closeModal(); toast(PDF_LOST); return; }
  const here = print.zone === zoneId ? it.prints.indexOf(print) : it.prints.findIndex((x) => x.zone === zoneId && !x.logo);
  const i = here >= 0 ? here : it.prints.push(clampPrint(it, { zone: zoneId, tech: R.DEFAULT_PRINT_METHOD, ...ZONE(zoneId).def, logo: null })) - 1;
  const p = it.prints[i];
  p.logo = { kind: 'img', src, name: `${name}, стр. ${n}`, ...trimImage(img) };
  p.w = Math.min(p.w, sizeLimit(it, p).maxW);
  clampPrint(it, p);
  const shown = cur().it === it;
  if (shown) { ui.sel = i; ui.zoneView = viewOf(p.zone); ui.zoomAt = null; ui.focusAfter = `pr-${i}`; }
  closeModal(); commit(o);
  toast(`${shown ? `Страница ${n}` : `Макет поставлен на «${modelName(it)}»`}: ${lowerFirst(zoneName(it, p.zone))}`);
}
/* Перетаскивание файла на зону макета: подсветка, пока файл над зоной */
document.addEventListener('dragover', (e) => {
  if (!e.dataTransfer?.types.includes('Files')) return;
  /* Файл мимо зоны не принимается, но и не уходит браузеру: иначе тот откроет его вместо прототипа */
  e.preventDefault();
  const z = e.target.closest?.('[data-drop]');
  if (!z) { e.dataTransfer.dropEffect = 'none'; return; }
  z.classList.add('over');
});
document.addEventListener('dragleave', (e) => { const z = e.target.closest?.('[data-drop]'); if (z && !z.contains(e.relatedTarget)) z.classList.remove('over'); });
document.addEventListener('drop', (e) => {
  if (!e.dataTransfer?.types.includes('Files')) return;
  e.preventDefault();
  const z = e.target.closest?.('[data-drop]');
  if (!z) return;
  z.classList.remove('over');
  const { o } = cur();
  const f = e.dataTransfer.files[0];
  if (o?.status === 'draft' && f) loadArt(o, f);
});

/* ── Перетаскивание и стрелки на холсте ────────────────────────────── */
function paintCanvas() {
  const { o, it } = cur();
  const c = app.querySelector('.canvas');
  if (!c || !it) return;
  c.innerHTML = garmentSvg(it, ui.zoneView, o.status === 'draft' ? 'edit' : 'marks');
  const pl = document.getElementById('place');
  if (pl && it.prints[ui.sel]) { pl.innerHTML = placeBlock(it, it.prints[ui.sel]); typograph(pl); }
}
let drag = null;
/* Нажата ли кнопка мыши или палец на экране — для отложенной перерисовки после правки поля */
let pressing = false;
/* Где началось нажатие — щелчок по затемнению окна считается, только если и начался на нём */
let downOn = null;
document.addEventListener('pointerdown', (e) => { pressing = true; downOn = e.target; }, true);
['pointerup', 'pointercancel'].forEach((k) => document.addEventListener(k, () => { pressing = false; }, true));
/* Ручка и подписи холста считаются в пикселях экрана — после поворота телефона перерисовать */
let resizeT;
window.addEventListener('resize', () => { clearTimeout(resizeT); resizeT = setTimeout(paintCanvas, 150); });
const svgPoint = (svg, e) => new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
document.addEventListener('pointerdown', (e) => {
  const g = e.target.closest?.('.canvas .pr');
  if (!g || e.button > 0) return;
  const { o, it } = cur();
  if (!o || o.status !== 'draft') return;
  /* Кнопки «Удалить», «Копия», «Отразить» — обычный щелчок: захват указателя холстом увёл бы click с кнопки */
  if (e.target.closest('.ptrash,.pcopy,.pflip')) return;
  e.preventDefault();
  const i = Number(g.dataset.i);
  if (ui.sel !== i) { ui.sel = i; ui.zoneView = viewOf(it.prints[i].zone); route(); }
  const canvas = app.querySelector('.canvas');
  canvas.setPointerCapture(e.pointerId);
  const p = it.prints[i];
  const b = printBox(geo(it.flat, viewOf(p.zone)), ZONE(p.zone), p);
  const mode = e.target.closest('.rsz') ? 'size' : e.target.closest('.prot') ? 'rot' : 'move';
  const from = svgPoint(canvas.querySelector('svg'), e);
  drag = { i, mode, from, x: p.x, y: p.y, w: p.w, rot: p.rot || 0, a0: Math.atan2(from.y - b.cy, from.x - b.cx), d0: Math.max(1, Math.hypot(from.x - b.cx, from.y - b.cy)), b, moved: false, sx: e.clientX, sy: e.clientY };
  document.getElementById(`pr-${i}`)?.focus({ preventScroll: true });
});
document.addEventListener('pointermove', (e) => {
  if (!drag) return;
  /* Щелчок с дрожью руки — выбор, а не перетаскивание: иначе макет прилипал бы к центру от простого выбора */
  if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 4) return;
  const { it } = cur();
  const p = it?.prints[drag.i];
  if (!p) return;
  const z = ZONE(p.zone);
  const G = geo(it.flat, viewOf(p.zone));
  const pt = svgPoint(app.querySelector('.canvas svg'), e);
  if (drag.mode === 'rot') {
    const { b } = drag;
    const r = drag.rot + ((Math.atan2(pt.y - b.cy, pt.x - b.cx) - drag.a0) * 180) / Math.PI;
    Object.assign(p, { x: drag.x, y: drag.y, rot: snapRot(r) });
    clampPrint(it, p);
    drag.moved = true;
    paintCanvas();
    return;
  }
  if (drag.mode === 'size') {
    /* Как в Studio: ширина меняется во столько раз, во сколько изменилось расстояние от центра макета до пальца */
    const { b } = drag;
    const k = Math.hypot(pt.x - b.cx, pt.y - b.cy) / drag.d0;
    Object.assign(p, { x: drag.x, y: drag.y, w: drag.w });
    resizePrint(it, p, drag.w * k);
    drag.moved = true;
    paintCanvas();
    return;
  }
  const du = (pt.x - drag.from.x) * G.mm;
  const dv = (pt.y - drag.from.y) * G.mm;
  if (z.type === 'sleeve') { const { u } = sleeveAxis(G, z.side); p.y = drag.y + du * u[0] + dv * u[1]; } else { p.x = drag.x + du; p.y = drag.y + dv; }
  clampPrint(it, p);
  if (z.type !== 'sleeve' && z.id !== 'lchest' && Math.abs(p.x) < 6) p.x = 0;
  drag.moved = true;
  paintCanvas();
});
function endDrag() {
  if (!drag) return;
  const { o, it } = cur();
  const p = it?.prints[drag.i];
  const { i, moved } = drag;
  drag = null;
  if (!moved || !p) return;
  p.x = Math.round(p.x); p.y = Math.round(p.y);
  commit(o);
  document.getElementById(`pr-${i}`)?.focus({ preventScroll: true });
}
document.addEventListener('pointerup', endDrag);
document.addEventListener('pointercancel', endDrag);
/* Под лупой изделие двигают зажатой кнопкой мыши или пальцем по пустому месту холста: макет и кнопки — свои жесты */
let pan = null;
document.addEventListener('pointerdown', (e) => {
  const svg = e.target.closest?.('.drawer .canvas svg.zoomed');
  if (!svg || e.button > 0 || e.target.closest('.pr, .zadd, .pbtn') || !ui.zoomAt?.full) return;
  e.preventDefault();
  svg.setPointerCapture(e.pointerId);
  svg.classList.add('panning');
  pan = { svg, id: e.pointerId, from: { x: e.clientX, y: e.clientY }, vb: { ...ui.zoomAt.vb } };
});
document.addEventListener('pointermove', (e) => {
  if (!pan || e.pointerId !== pan.id || !ui.zoomAt) return;
  /* viewBox вписан с полями: масштаб — по стороне, которая упёрлась */
  const k = Math.max(pan.vb.w / pan.svg.clientWidth, pan.vb.h / pan.svg.clientHeight);
  const vb = clampVb({ ...pan.vb, x: pan.vb.x - (e.clientX - pan.from.x) * k, y: pan.vb.y - (e.clientY - pan.from.y) * k }, ui.zoomAt.full);
  ui.zoomAt.vb = vb;
  pan.svg.setAttribute('viewBox', `${vb.x} ${vb.y} ${vb.w} ${vb.h}`);
});
['pointerup', 'pointercancel'].forEach((n) => document.addEventListener(n, (e) => {
  if (!pan || e.pointerId !== pan.id) return;
  pan.svg.classList.remove('panning');
  pan = null;
}));
/* Колесо (и щипок на тачпаде) меняет ступень лупы; точка под курсором остаётся на месте */
let wheelAcc = 0;
document.addEventListener('wheel', (e) => {
  const box = e.target.closest?.('.drawer .canvas');
  const svg = box?.querySelector('svg');
  const { it } = cur();
  if (!svg || !it) return;
  e.preventDefault();
  wheelAcc += e.deltaMode ? e.deltaY * 40 : e.deltaY;
  if (Math.abs(wheelAcc) < 60) return;
  const d = wheelAcc < 0 ? 1 : -1;
  wheelAcc = 0;
  const next = Math.min(ZOOMS.length - 1, Math.max(0, (ui.zoom || 0) + d));
  if (next === (ui.zoom || 0)) return;
  const [x, y, w, h] = svg.getAttribute('viewBox').split(' ').map(Number);
  const pt = svgPoint(svg, e);
  const full = ui.zoomAt?.full ?? { x, y, w, h };
  const kk = ZOOMS[next];
  const nw = full.w / kk;
  const nh = full.h / kk;
  ui.zoom = next;
  ui.zoomFrom = null;
  ui.zoomAt = next ? { key: zoomKey(it, ui.zoneView, kk), view: ui.zoneView, full, vb: clampVb({ x: pt.x - ((pt.x - x) * nw) / w, y: pt.y - ((pt.y - y) * nh) / h, w: nw, h: nh, k: kk }, full) } : null;
  route();
}, { passive: false });
function nudge(i, key) {
  const { o, it } = cur();
  if (!o || o.status !== 'draft') return;
  const p = it.prints[i];
  const z = ZONE(p.zone);
  const step = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -5], ArrowDown: [0, 5] }[key];
  ui.sel = i;
  if (z.type === 'sleeve') p.y += step[0] + step[1]; else { p.x += step[0]; p.y += step[1]; }
  clampPrint(it, p);
  p.x = Math.round(p.x); p.y = Math.round(p.y);
  commit(o);
}

/* Escape закрывает ровно один слой — верхний: подсказку, выпадающий список, меню копии, меню профиля,
   окно, боковую панель, мобильное меню. Раньше каждый слой слушал Escape сам, и одно нажатие гасило два */
function closeTopLayer() {
  const pop = openPops()[0];
  if (pop) { setPop(pop, false); document.querySelector(`[popovertarget="${pop.id}"]`)?.focus(); return; }
  const d = [...document.querySelectorAll('.kmv[open],.mgrsel[open]')].find(dropShown);
  if (d) { setDrop(d, false); d.querySelector('summary').focus(); return; }
  if (ui.copyMenu) { ui.copyMenu = false; app.querySelector('.cmenu')?.remove(); document.getElementById(`pr-${ui.sel}`)?.focus(); return; }
  if (pmShown()) { setPm(false); return; }
  if (document.querySelector('#layer .modal')) { closeModal(); return; }
  if (ui.drawer || ui.cdrawer) { closeDrawer(); return; }
  closeMenu();
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { closeTopLayer(); return; }
  /* Tab не уходит из верхнего слоя: диалог, меню профиля, боковая панель (нанесения или клиента), мобильное меню */
  const side = document.getElementById('side');
  const dr = e.key !== 'Tab' ? null : document.querySelector('#layer .modal:not([data-closing]) .dialog')
    ?? (pmShown() ? pm : null)
    ?? ((ui.drawer || ui.cdrawer) ? app.querySelector('.drawer:not([data-closing])') : null)
    ?? (side.classList.contains('open') && !side.classList.contains('closing') ? side : null);
  if (dr) {
    const f = [...dr.querySelectorAll('button,a[href],input,textarea,select,summary,[tabindex="0"]')].filter((x) => !x.disabled && x.getClientRects().length);
    const [first, last] = [f[0], f[f.length - 1]];
    if (!first) e.preventDefault();
    else if (!dr.contains(document.activeElement)) { e.preventDefault(); first.focus(); } else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
  /* preventDefault: фокус уходит на кнопку «Новый заказ», и без него тот же Enter открыл бы окно снова */
  if (e.key === 'Enter' && (e.target.id === 'nc' || e.target.id === 'np')) { e.preventDefault(); document.querySelector('[data-act=create]').click(); }
  const g = e.target instanceof SVGElement ? e.target : null;
  if (g?.classList.contains('pr') && e.key.startsWith('Arrow')) { e.preventDefault(); nudge(Number(g.dataset.i), e.key); return; }
  if (g?.classList.contains('pr') && (e.key === 'Delete' || e.key === 'Backspace')) {
    e.preventDefault();
    g.querySelector('.ptrash')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    return;
  }
  const grow = { '+': 10, '=': 10, '-': -10, '_': -10 }[e.key];
  if (g?.classList.contains('pr') && grow) {
    e.preventDefault();
    const { o, it } = cur();
    if (!o || o.status !== 'draft') return;
    const i = Number(g.dataset.i);
    const p = it.prints[i];
    ui.sel = i;
    resizePrint(it, p, p.w + grow);
    p.x = Math.round(p.x); p.y = Math.round(p.y);
    commit(o);
    return;
  }
  if (g?.getAttribute('role') === 'button' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); g.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
});

/* ── Тост и типограф ───────────────────────────────────────────────── */
let toastT;
let toastRaf;
/* Доска заказов: перетаскивание карточки между этапами. Мышь — после сдвига на 6 px, палец — после удержания 350 мс,
   чтобы обычный свайп листал доску. Клавиатура и запасной путь — меню «Перенести» на карточке */
let kd = null;
document.addEventListener('pointerdown', (e) => {
  const card = e.target.closest?.('.kcard');
  if (!card || e.button > 0) return;
  kd = { card, o: S.orders.find((x) => x.id === card.dataset.order), x: e.clientX, y: e.clientY, touch: e.pointerType !== 'mouse', on: false };
  if (kd.touch) kd.timer = setTimeout(() => kd && kStart(kd.x, kd.y), 350);
});
document.addEventListener('pointermove', (e) => {
  if (!kd) return;
  if (!kd.on) {
    if (Math.hypot(e.clientX - kd.x, e.clientY - kd.y) < 6) return;
    if (kd.touch) { kEnd(); return; }
    kStart(e.clientX, e.clientY);
  }
  kd.ghost.style.transform = `translate(${e.clientX - kd.dx}px,${e.clientY - kd.dy}px) rotate(2deg)`;
  const col = document.elementFromPoint(e.clientX, e.clientY)?.closest('.kcol');
  if (col !== kd.over) { kd.over?.classList.remove('over'); col?.classList.add('over'); kd.over = col; }
  const board = app.querySelector('.board');
  const r = board.getBoundingClientRect();
  if (e.clientX < r.left + 48) board.scrollLeft -= 14;
  if (e.clientX > r.right - 48) board.scrollLeft += 14;
  if (e.clientY < 64) window.scrollBy(0, -14);
  if (e.clientY > innerHeight - 64) window.scrollBy(0, 14);
});
document.addEventListener('touchmove', (e) => { if (kd?.on) e.preventDefault(); }, { passive: false });
document.addEventListener('contextmenu', (e) => { if (kd?.touch && e.target.closest('.kcard')) e.preventDefault(); });
document.addEventListener('pointerup', () => {
  if (!kd) return;
  const { on, over, o } = kd;
  kEnd();
  if (!on) return;
  ui.kJust = true;
  setTimeout(() => { ui.kJust = false; }, 0);
  if (over && over.dataset.col !== o.status) moveOrder(o, over.dataset.col);
});
document.addEventListener('pointercancel', () => kd && kEnd());
document.addEventListener('keydown', (e) => { if (e.key !== '/' || e.metaKey || e.ctrlKey || e.target.closest('input,textarea,select,[contenteditable]')) return; const f = app.querySelector('.search input'); if (f) { e.preventDefault(); f.focus(); } });
/* ── Движение: Motion (vendor/motion.js), пружины — одни на прототип ── */
const M = window.Motion;
const calm = () => !M || matchMedia('(prefers-reduced-motion: reduce)').matches;
const SPRING = { type: 'spring', stiffness: 520, damping: 38 };
const SPRING_FAST = { type: 'spring', stiffness: 760, damping: 48 };
const SPRING_SOFT = { type: 'spring', stiffness: 240, damping: 30 };
/* Ручка тумблера темы: мягкий ход с лёгким перелётом.
   Круг новой темы — плавный разгон и торможение. Долгий хвост ease-out полз по дальнему углу экрана и читался как подтормаживание */
const SPRING_THEME = { type: 'spring', visualDuration: 0.5, bounce: 0.3 };
const THEME_REVEAL = { duration: 0.75, ease: [0.4, 0, 0.2, 1] };
/* Круг больше экрана: край уходит за угол раньше конца движения, и торможение идёт уже за кадром */
const THEME_REVEAL_OVER = 1.15;
/* Без отскока (почти критическое затухание): плитки ленты едут плавно, ~0,5 с */
const SPRING_GLIDE = { type: 'spring', stiffness: 200, damping: 28 };
/* Отскок отметки: точка, флажок, число — появляются с лёгким перелётом */
const SPRING_POP = { type: 'spring', stiffness: 520, damping: 18 };

/* Переключатель оплаты: ползунок тянется мышью или пальцем и встаёт на ближайший вариант.
   Клик, Enter/пробел и стрелки — тоже. Сначала доезжает ползунок, потом заказ сохраняется и экран перерисовывается */
const PAY_KEYS = Object.keys(PAY);
function paySet(sw, i, focus) {
  const { o } = cur();
  const k = PAY_KEYS[Math.max(0, Math.min(PAY_KEYS.length - 1, i))];
  const thumb = sw.querySelector('.pthumb');
  const done = () => {
    if (o && o.pay !== k) { o.pay = k; commit(o); } else { thumb.style.transform = ''; payMark(sw, PAY_KEYS.indexOf(k)); }
    if (focus) document.querySelector(`.pswitch [data-v="${k}"]`)?.focus({ preventScroll: true });
  };
  payMark(sw, PAY_KEYS.indexOf(k));
  if (calm()) { done(); return; }
  M.animate(thumb, { transform: `translateX(${PAY_KEYS.indexOf(k) * thumb.offsetWidth}px)` }, SPRING_FAST).then(done);
}
const payMark = (sw, i) => sw.querySelectorAll('button').forEach((b, n) => b.classList.toggle('on', n === i));
document.addEventListener('pointerdown', (e) => {
  const sw = e.target.closest?.('.pswitch');
  if (!sw || e.button > 0 || sw.getAttribute('aria-disabled')) return;
  const thumb = sw.querySelector('.pthumb');
  const w = thumb.offsetWidth;
  const startX = e.clientX;
  const from = PAY_KEYS.indexOf(cur().o?.pay) * w;
  let moved = false;
  let x = from;
  sw.setPointerCapture(e.pointerId);
  const move = (ev) => {
    if (!moved && Math.abs(ev.clientX - startX) < 4) return;
    moved = true;
    x = Math.max(0, Math.min((PAY_KEYS.length - 1) * w, from + ev.clientX - startX));
    thumb.style.transform = `translateX(${x}px)`;
    payMark(sw, Math.round(x / w));
  };
  const up = (ev) => {
    sw.removeEventListener('pointermove', move);
    sw.removeEventListener('pointerup', up);
    sw.removeEventListener('pointercancel', up);
    const hit = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.pswitch button');
    paySet(sw, moved ? Math.round(x / w) : hit ? PAY_KEYS.indexOf(hit.dataset.v) : PAY_KEYS.indexOf(cur().o?.pay), true);
  };
  sw.addEventListener('pointermove', move);
  sw.addEventListener('pointerup', up);
  sw.addEventListener('pointercancel', up);
});
/* Клавиатура: Enter и пробел на варианте приходят кликом без указателя (detail = 0), стрелки и Home/End — по шаблону radiogroup */
document.addEventListener('click', (e) => {
  const b = e.target.closest?.('.pswitch button');
  if (b && e.detail === 0) paySet(b.parentElement, PAY_KEYS.indexOf(b.dataset.v), true);
});
document.addEventListener('keydown', (e) => {
  const b = e.target.closest?.('.pswitch button');
  if (!b) return;
  const i = PAY_KEYS.indexOf(b.dataset.v);
  const to = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: PAY_KEYS.length - 1 }[e.key];
  if (to == null) return;
  e.preventDefault();
  paySet(b.parentElement, to, true);
});
/* Ряд групп прокручен к выбранной: на телефоне она иначе за краем. Скрытый ряд не меряется — зовём и при раскрытии раздела */
/* Панель правки нанесения. Открытие и смена нанесения — флаги для afterRender: выезд пружиной или смена содержимого */
function openClient() {
  ui.drawer = false;
  if (!ui.cdrawer) ui.drawerIn = true;
  ui.cdrawer = true;
}
/* i = -1 — панель без выбранного нанесения, на виде `view` */
function openDrawer(it, i, view) {
  ui.cdrawer = false;
  if (ui.drawer) ui.drawerSwap = true; else ui.drawerIn = true;
  const nextView = it.prints[i] ? viewOf(it.prints[i].zone) : view;
  /* Вид меняется (перед ↔ спина) — холст сменяется мягко; между местами одного вида ничего не мигает */
  ui.viewSwap = ui.drawer && ui.zoneView !== nextView;
  ui.drawer = true; ui.drawerItem = it.key; ui.sel = i; ui.zoneView = nextView;
}
const phone = () => matchMedia('(max-width:700px)').matches;
const routeKeep = () => { const y = window.scrollY; route(); window.scrollTo({ top: y }); };
/* Закрыть панель: уезжает пружиной; затем фокус — на строку нанесения (или `then` — удаление строки) */
function closeDrawer(then) {
  const d = app.querySelector('.drawer');
  if (!d || d.dataset.closing) return;
  d.dataset.closing = '1';
  const wasClient = ui.cdrawer;
  ui.drawer = false; ui.cdrawer = false;
  const scrim = app.querySelector('.dscrim');
  const back = wasClient ? document.getElementById('ot-client') : ui.sel === -1 ? document.getElementById(`tv-${ui.zoneView}`) : document.getElementById(`pc-${ui.sel}`) ?? document.getElementById('sec-prints');
  const gone = () => {
    /* Поле в панели теряет фокус при удалении, его обработчик перерисовывает экран и уже снимает панель: сначала blur, потом remove */
    if (d.contains(document.activeElement)) document.activeElement.blur();
    if (d.isConnected) d.remove();
    if (scrim?.isConnected) scrim.remove();
    if (then) { if (!ui.drawer && !ui.cdrawer) document.documentElement.classList.remove('dopen'); then(); return; }
    /* Пока панель уезжала, открыли другую: её режим страницы и фокус не трогаем */
    if (ui.drawer || ui.cdrawer) return;
    document.documentElement.classList.remove('dopen');
    /* Правка поля ждала отпускания кнопки, а нажатие закрыло панель — экран обновляется здесь */
    if (ui.dirty) { ui.dirty = false; routeKeep(); }
    /* Строка нанесения и раздел-аккордеон сами фокус не берут — берёт первая кнопка или заголовок внутри; цели нет на экране — вид изделия в превью */
    const el = back?.id ? document.getElementById(back.id) : back;
    const FOCUSABLE = 'button,a[href],input,textarea,select,summary,[tabindex]';
    const target = el?.matches(FOCUSABLE) ? el : el?.querySelector(FOCUSABLE);
    target?.focus({ preventScroll: true });
    /* Кнопка в свёрнутом разделе фокус не принимает, хотя в DOM есть — проверяем, куда он встал */
    if (!target || document.activeElement !== target) document.getElementById(`tv-${ui.zoneView}`)?.focus({ preventScroll: true });
  };
  if (calm()) { gone(); return; }
  scrim.style.pointerEvents = 'none';
  const origin = ui.drawerFrom;
  M.animate(scrim, { opacity: 0 }, { duration: origin && !phone() ? 0.3 : 0.18 });
  ui.drawerFrom = null;
  const shrink = !phone() && !then && shrinkTo(d, origin ? null : back, origin);
  (shrink || M.animate(d, phone() ? { y: '100%' } : { x: '104%' }, { ...SPRING_FAST, restDelta: 1, restSpeed: 40 })).then(gone);
}
/* Строка удалённого нанесения тает и схлопывается, потом данные */
function collapseRow(i, done) {
  const row = document.getElementById(`pc-${i}`);
  if (calm() || !row) { done(); return; }
  const gap = parseFloat(getComputedStyle(row.parentElement).rowGap) || 0;
  row.style.overflow = 'hidden';
  M.animate(row, { opacity: 0, scale: 0.97 }, SPRING_FAST);
  M.animate(row, { height: [row.offsetHeight, 0], marginBottom: [0, -gap], paddingTop: 0, paddingBottom: 0, borderWidth: 0 }, { ...SPRING_FAST, delay: 0.08, restDelta: 0.5, restSpeed: 10 })
    .then(done);
}
/* Карточка нанесения: новая — появляется пружиной; уже стоящая — подсвечивается */
function showPrintCard(i, fresh) {
  const card = document.getElementById(`pc-${i}`);
  if (!card) return;
  const still = calm();
  const r = card.getBoundingClientRect();
  if (r.top < 0 || r.bottom > innerHeight) card.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'nearest' });
  if (still) return;
  if (fresh) {
    M.animate(card, { opacity: [0, 1], y: [12, 0], scale: [0.98, 1] }, SPRING);
    return;
  }
  M.animate(card, { scale: [1, 1.015, 1] }, { duration: 0.36 });
  M.animate(card, { backgroundColor: [getComputedStyle(document.documentElement).getPropertyValue('--accent-soft').trim(), getComputedStyle(card).backgroundColor] }, { duration: 0.9 });
}
/* Где стояла плашка ряда до клика — с этой точки она поедет к новой кнопке */
function pillFrom(t) {
  const g = t.closest('.groups');
  if (g.querySelector('.gpill').style.opacity === '0') return null;
  const pill = g.querySelector('.gpill').getBoundingClientRect();
  const box = g.getBoundingClientRect();
  return { key: g.dataset.pill || 'group', x: pill.left - box.left + g.scrollLeft, y: pill.top - box.top, w: pill.width, h: pill.height, scroll: g.scrollLeft };
}
function showPickedGroup(root) {
  const moved = ui.groupFrom;
  ui.groupFrom = null;
  root.querySelectorAll('.groups').forEach((g) => {
    const from = moved?.key === (g.dataset.pill || 'group') ? moved : null;
    const on = g.querySelector('[aria-pressed=true]');
    const pill = g.querySelector('.gpill');
    if (pill && !on) pill.style.opacity = '0';
    if (!on || !pill || !on.offsetWidth) return;
    pill.style.opacity = '';
    const to = { x: on.offsetLeft, y: on.offsetTop, w: on.offsetWidth, h: on.offsetHeight };
    const pad = parseFloat(getComputedStyle(g).paddingLeft);
    if (from) g.scrollLeft = from.scroll;
    const seen = on.offsetLeft - g.scrollLeft >= pad && on.offsetLeft + on.offsetWidth - g.scrollLeft <= g.clientWidth - pad;
    const left = Math.max(0, on.offsetLeft - (g.clientWidth - on.offsetWidth) / 2);
    if (!seen) g.scrollTo({ left, behavior: from && !calm() ? 'smooth' : 'auto' });
    pill.menuAnim?.stop();
    pill.style.height = `${to.h}px`;
    if (!from || calm()) { pill.style.transform = `translate(${to.x}px, ${to.y}px)`; pill.style.width = `${to.w}px`; return; }
    pill.style.transform = `translate(${from.x}px, ${from.y}px)`; pill.style.width = `${from.w}px`; pill.style.height = `${from.h}px`;
    M.animate(pill, { x: [from.x, to.x], y: [from.y, to.y], width: [from.w, to.w], height: [from.h, to.h] }, SPRING);
    if (from.key === 'tier' || from.key === 'group' || from.key === 'cgroup') root.querySelectorAll({ tier: '.fabrics .ftile', group: '.grid .tile', cgroup: '#sec-fabric .sw .swatch' }[from.key]).forEach((el, i) => M.animate(el, { opacity: [0, 1], y: [10, 0], scale: [0.98, 1] }, { ...SPRING, delay: Math.min(i, 12) * 0.025 }));
  });
}
/* Кольцо выбора цвета переезжает от прежнего кружка к новому */
/* Подписи раздела (ткань, цвет, размеры): сменившаяся плашка меняет ширину пружиной, старый текст уходит вверх,
   новый приходит снизу; новая плашка появляется. Ширины запоминаются после кадра — для следующей смены */
function showChipChange(root) {
  root.querySelectorAll('.sec .chips[data-key]').forEach((box) => {
    const prev = ui.chips[box.dataset.key];
    const chips = [...box.children];
    if (prev) chips.forEach((el, i) => {
      const was = prev[i];
      if (was?.text === el.textContent) return;
      if (!was) { M.animate(el, { opacity: [0, 1], scale: [0.8, 1] }, { ...SPRING, delay: 0.03 * i }); return; }
      const text = el.innerHTML;
      el.innerHTML = `<span class="ct">${text}</span><span class="ct old" aria-hidden="true">${was.html}</span>`;
      el.classList.add('morph');
      const to = el.offsetWidth;
      M.animate(el, { width: [was.w, to] }, SPRING).then(() => { el.classList.remove('morph'); el.style.width = ''; el.innerHTML = text; });
      M.animate(el.lastElementChild, { opacity: [1, 0], y: [0, -8] }, SPRING_FAST);
      M.animate(el.firstElementChild, { opacity: [0, 1], y: [8, 0] }, { ...SPRING_SOFT, delay: 0.03 });
    });
  });
  requestAnimationFrame(() => root.querySelectorAll('.sec .chips[data-key]').forEach((box) => {
    ui.chips[box.dataset.key] = [...box.children].map((el) => ({ text: el.querySelector('.ct:not(.old)')?.textContent ?? el.textContent, html: el.querySelector('.ct:not(.old)')?.innerHTML ?? el.innerHTML, w: el.offsetWidth }));
  }));
}
/* Размеры: число в клетке подпрыгивает, шкала ступеней доезжает до нового тиража */
function showSizeChange(root) {
  const bump = ui.bump;
  ui.bump = null;
  if (ui.focusStep) { const [s, d] = ui.focusStep.split(':'); root.querySelector(`[data-act=size-step][data-s="${s}"][data-d="${d}"]`)?.focus(); ui.focusStep = null; }
  root.querySelectorAll('.qtrack i').forEach((bar) => {
    const was = ui.qtyW[bar.dataset.key];
    const now = parseFloat(bar.style.width);
    ui.qtyW[bar.dataset.key] = now;
    if (was != null && was !== now) M.animate(bar, { width: [`${was}%`, `${now}%`] }, SPRING_SOFT);
  });
  if (!bump) return;
  root.querySelectorAll('.size').forEach((cell, i) => {
    const inp = cell.querySelector('input');
    if (bump !== 'all' && inp.dataset.s !== bump) return;
    if (bump === 'all' && !inp.value) return;
    M.animate(inp, { scale: [1.25, 1] }, { ...SPRING_POP, delay: bump === 'all' ? 0.03 * i : 0 });
  });
}
/* Ширина окна сменилась — плашки рядов и кольцо цвета встают на свои кнопки заново */
let refit = 0;
addEventListener('resize', () => { cancelAnimationFrame(refit); refit = requestAnimationFrame(() => { showPickedGroup(app); showPickedColor(app); syncAddPack(false); }); });
/* Кружки палитры до перерисовки: где стоял каждый цвет и был ли бледным */
function rememberSwatches() {
  const sw = app.querySelector('#sec-fabric .sw');
  if (!sw || !sw.offsetWidth) return;
  const box = sw.getBoundingClientRect();
  ui.swPrev = { key: sw.dataset.key, at: Object.fromEntries([...sw.querySelectorAll('.swatch')].map((b) => {
    const r = b.getBoundingClientRect();
    return [b.dataset.i, { x: r.left - box.left, y: r.top - box.top, miss: b.classList.contains('missing') }];
  })) };
}
/* Палитра сменилась: оставшиеся образцы доезжают на новые места, новые появляются разом, бледность меняется плавно */
function showPaletteChange(root) {
  const prev = ui.swPrev;
  ui.swPrev = null;
  const sw = root.querySelector('#sec-fabric .sw');
  if (!prev || !sw || prev.key !== sw.dataset.key || calm()) return;
  sw.querySelectorAll('.swatch').forEach((b) => {
    const was = prev.at[b.dataset.i];
    const dot = b.firstElementChild;
    const miss = b.classList.contains('missing');
    if (!was) { M.animate(b, { opacity: [0, 1] }, { duration: 0.15 }); return; }
    const dx = was.x - b.offsetLeft;
    const dy = was.y - b.offsetTop;
    if (dx || dy) M.animate(b, { x: [dx, 0], y: [dy, 0] }, SPRING);
    if (was.miss !== miss) {
      M.animate(dot, { opacity: miss ? [1, 0.45] : [0.45, 1], scale: miss ? [1, 0.88] : [0.88, 1] }, SPRING_SOFT);
      if (miss) M.animate(b.querySelector('.cross b'), { scaleX: [0, 1] }, { ...SPRING_SOFT, delay: 0.08 });
    }
  });
}
function showPickedColor(root) {
  const from = ui.ringFrom;
  ui.ringFrom = null;
  root.querySelectorAll('.sw').forEach((sw) => {
    const on = sw.querySelector('[aria-pressed=true]');
    const ring = sw.querySelector('.cring');
    if (!on || !ring) { if (ring) ring.style.opacity = '0'; return; }
    const to = { x: on.offsetLeft, y: on.offsetTop };
    ring.style.width = `${on.offsetWidth}px`;
    ring.style.height = `${on.offsetHeight}px`;
    ring.style.opacity = '1';
    if (!from || calm()) { ring.style.transform = `translate(${to.x}px,${to.y}px)`; return; }
    ring.style.transform = `translate(${from.x}px,${from.y}px)`;
    M.animate(ring, { x: [from.x, to.x], y: [from.y, to.y] }, SPRING);
  });
}
/* Удаление изделия — сразу, без вопроса: плитка гаснет, соседи доезжают на её место (FLIP, как при добавлении),
   внизу плашка с «Вернуть». «Вернуть» после удаления открытого открывает его снова */
function removeItem(o, gone, wasOpen) {
  const at = o.items.indexOf(gone);
  const done = () => {
    /* Две корзины подряд, пока идёт анимация: последнее изделие не удаляем — заказ без изделий не открывается */
    if (o.items.length < 2 || !o.items.includes(gone)) return;
    ui.itemFlip = itemRects();
    o.items = o.items.filter((x) => x !== gone);
    save();
    toast(`Изделие «${gone.sku ? modelName(gone) : 'Новое изделие'}» удалено`, { label: 'Вернуть', run: () => restoreItem(o, gone, at, wasOpen) });
    /* Фокус — на соседа удалённого (следующее, у последнего — предыдущее); удалили открытое — открывается этот сосед */
    const next = o.items[Math.min(at, o.items.length - 1)];
    ui.focusTile = next.key;
    if (wasOpen) { location.hash = `#/o/${o.id}/item?item=${next.key}`; return; }
    routeKeep();
  };
  const tile = app.querySelector(`.items .iw[data-key="${gone.key}"]`);
  if (calm() || !tile) { done(); return; }
  M.animate(tile, { opacity: 0, scale: 0.92 }, { duration: 0.16 }).then(done);
}
function restoreItem(o, gone, at, wasOpen) {
  if (o.status !== 'draft' || o.items.includes(gone)) return;
  const onOrder = cur().o === o;
  ui.itemFlip = onOrder ? itemRects() : null;
  ui.itemBack = gone.key;
  o.items.splice(Math.min(at, o.items.length), 0, gone);
  save();
  if (wasOpen || !onOrder) { location.hash = `#/o/${o.id}/item?item=${gone.key}`; return; }
  routeKeep();
}
/* Смена техники: прежняя строка сворачивается, новая разворачивается по высоте, условия проявляются,
   подсветка перетекает со старой строки на новую, точка выбора «вдавливается» */
function showTechSwitch({ i, was, h }) {
  const soft = getComputedStyle(document.documentElement).getPropertyValue('--accent-soft').trim();
  app.querySelectorAll(`[id^="pt-${i}-"]`).forEach((row) => {
    const from = h[row.dataset.id];
    const to = row.offsetHeight;
    if (from && from !== to) {
      row.style.overflow = 'hidden';
      M.animate(row, { height: [`${from}px`, `${to}px`] }, SPRING_GLIDE).then(() => { row.style.height = ''; row.style.overflow = ''; });
    }
    if (row.dataset.id === was) M.animate(row, { backgroundColor: [soft, 'rgba(0,0,0,0)'] }, { duration: 0.25 }).then(() => { row.style.backgroundColor = ''; });
    if (row.getAttribute('aria-pressed') !== 'true') return;
    M.animate(row, { backgroundColor: ['rgba(0,0,0,0)', soft] }, { duration: 0.25 }).then(() => { row.style.backgroundColor = ''; });
    M.animate(row.querySelector('.rdot'), { scale: [0.6, 1] }, SPRING_POP);
    row.querySelectorAll('.tcond').forEach((c, n) => M.animate(c, { opacity: [0, 1], y: [-4, 0] }, { ...SPRING_GLIDE, delay: 0.06 + n * 0.04 }));
  });
}
/* Новое изделие в ленте: прежние плитки доезжают со старых мест (FLIP), новая выезжает из «+» влево.
   Ширину не тянем масштабом — текст плиток не сплющивается, сдвиг только по x */
function itemRects() {
  const rects = {};
  app.querySelectorAll('.items .iw, .items .add').forEach((el) => { rects[el.dataset.key ?? 'add'] = el.getBoundingClientRect(); });
  return rects;
}
function showItemAdded(before, key) {
  const plus = app.querySelector('.items .add');
  const edge = plus?.getBoundingClientRect().left;
  app.querySelectorAll('.items .iw, .items .add').forEach((el) => {
    const was = before[el.dataset.key ?? 'add'];
    const now = el.getBoundingClientRect();
    if (el.dataset.key === key && edge != null) {
      /* Выезжает из-под «+» влево: сдвиг от левого края «+» до своего места, часть правее «+» срезана */
      const from = edge - now.left;
      const at = (v) => {
        const dx = from * v;
        el.style.transform = `translateX(${dx}px)`;
        el.style.clipPath = `inset(-2px ${Math.max(0, now.right + dx - edge)}px -2px -2px round var(--r-md))`;
      };
      at(1);
      M.animate(1, 0, { ...SPRING_GLIDE, onUpdate: at }).then(() => { el.style.transform = el.style.clipPath = ''; });
      return;
    }
    if (was && Math.abs(was.left - now.left) > 0.5) M.animate(el, { x: [was.left - now.left, 0] }, SPRING_GLIDE);
  });
  const body = app.querySelector('.oprev');
  if (body) M.animate(body, { opacity: [0, 1], y: [8, 0] }, SPRING_GLIDE);
}
/* «+ Изделие» в ленте раскрыта, пока раскрытой ей хватает места рядом с плитками ширины --iw; иначе — квадрат «+».
   Место считаем по раскрытой ширине в обоих состояниях: свёрнутая кнопка освобождает место и иначе раскрывалась бы обратно.
   Плавно — только когда в этом же заказе изменилось число изделий; первый показ и смена ширины окна — сразу */
function syncAddPack(motion) {
  const add = app.querySelector('.col>.items .add');
  if (!add) return;
  const strip = add.parentElement;
  const n = strip.querySelectorAll('.iw').length;
  const key = `${strip.querySelector('.item')?.getAttribute('href')?.split('/item')[0]}:${n}`;
  const changed = ui.addKey != null && ui.addKey !== key && ui.addKey.split(':')[0] === key.split(':')[0];
  ui.addKey = key;
  const was = add.classList.contains('packed');
  const fromW = add.offsetWidth;
  add.classList.remove('packed');
  const cs = getComputedStyle(strip);
  const gap = parseFloat(cs.columnGap) || 0;
  const room = strip.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const packed = n * (parseFloat(cs.getPropertyValue('--iw')) + gap) + add.offsetWidth > room;
  add.classList.toggle('packed', packed);
  ui.addPacked = packed;
  if (packed === was || !motion || !changed) return;
  const label = add.querySelector('.addl');
  const toW = add.offsetWidth;
  if (packed) label.style.display = 'inline';
  M.animate(label, { opacity: packed ? [1, 0] : [0, 1] }, packed ? SPRING_FAST : { ...SPRING_SOFT, delay: 0.06 });
  M.animate(add, { width: [`${fromW}px`, `${toW}px`] }, SPRING_GLIDE).then(() => { add.style.width = label.style.display = label.style.opacity = ''; });
}
/* Пункт «Готово к отправке» закрылся (и полоса готовности доезжает) — его строка на миг остаётся: кружок зеленеет с галочкой, потом строка схлопывается.
   Новый незакрытый пункт проявляется. Снимок списка — после каждой отрисовки, сравниваем только в пределах одного заказа */
let tPrev = null;
function showChecklistChange() {
  const list = app.querySelector('.tlist');
  const order = location.hash.split('/item')[0];
  const rows = [...(list?.children ?? [])];
  const prev = tPrev?.order === order ? tPrev.rows : null;
  const bar = app.querySelector('.trbar i');
  const barW = bar ? parseFloat(bar.style.width) : null;
  const barWas = tPrev?.order === order ? tPrev.barW : null;
  const nWas = tPrev?.order === order ? tPrev.n : null;
  const nNow = app.querySelector('.trv')?.textContent ?? null;
  tPrev = { order, barW, n: nNow, rows: rows.map((li) => [li.dataset.i, li.outerHTML]) };
  if (calm()) return;
  /* Полоса готовности доезжает до новой доли — та же пружина, что у шкалы тиража */
  if (bar && barWas != null && barWas !== barW) {
    M.animate(bar, { width: [`${barWas}%`, `${barW}%`] }, SPRING_SOFT);
    /* Число готовых пунктов прокручивается: прежнее уходит, новое приезжает — вверх при росте, вниз при убыли */
    const n = app.querySelector('.trn');
    if (n && nWas != null) {
      const up = barW > barWas ? 1 : -1;
      const old = document.createElement('span');
      old.className = 'trv old';
      old.setAttribute('aria-hidden', 'true');
      old.textContent = nWas;
      n.append(old);
      M.animate(old, { opacity: [1, 0], y: [0, -8 * up] }, SPRING_FAST).then(() => old.remove());
      M.animate(n.firstElementChild, { opacity: [0, 1], y: [8 * up, 0] }, SPRING_SOFT);
    }
  }
  if (!list || !prev) return;
  const now = new Set(rows.map((li) => li.dataset.i));
  const was = new Set(prev.map(([i]) => i));
  rows.filter((li) => !was.has(li.dataset.i)).forEach((li) => M.animate(li, { opacity: [0, 1], y: [-6, 0] }, SPRING_SOFT));
  prev.filter(([i]) => !now.has(i)).forEach(([i, html]) => {
    const tpl = document.createElement('template');
    tpl.innerHTML = html;
    const li = tpl.content.firstElementChild;
    li.classList.add('tgone');
    li.inert = true;
    list.insertBefore(li, rows.find((r) => Number(r.dataset.i) > Number(i)) ?? null);
    const c = li.querySelector('.c');
    c.innerHTML = I.tick;
    M.animate(c, { scale: [0.6, 1] }, SPRING);
    M.animate(li, { opacity: 0, height: [li.offsetHeight, 0], marginBottom: [0, -2] }, { ...SPRING_FAST, delay: 0.45, restDelta: 0.5, restSpeed: 10 }).then(() => li.remove());
  });
}
function afterRender() {
  /* Кнопки холста считаются в пикселях экрана: при первом рендере холста панели ещё нет в DOM — перерисовать по его размеру */
  if (app.querySelector('.drawer .canvas')) paintCanvas();
  placeCopyMenu();
  animateZoom();
  requestAnimationFrame(() => app.querySelectorAll('.sstat').forEach((el) => { if (!el.classList.contains('morph')) ui.statW[el.dataset.key] = el.offsetWidth; }));
  showPickedGroup(app);
  showPickedColor(app);
  showPaletteChange(app);
  const pop = ui.pop;
  ui.pop = false;
  const added = ui.newPrint;
  const techPop = ui.techPop;
  const focusZone = ui.focusZone;
  const dIn = ui.drawerIn;
  ui.newPrint = ui.techPop = ui.focusZone = ui.drawerIn = ui.drawerSwap = null;
  if (focusZone) app.querySelector('[data-act=pedit]')?.focus({ preventScroll: true });
  /* Место добавлено из строки мест — фокус остаётся в строке, на новом месте */
  if (ui.focusChip != null) document.getElementById(`dp-${ui.focusChip}`)?.focus({ preventScroll: true });
  ui.focusChip = null;
  if (ui.focusTile) app.querySelector(`.items .iw[data-key="${ui.focusTile}"] .item`)?.focus({ preventScroll: true });
  ui.focusTile = null;
  if (ui.focusAfter) document.getElementById(ui.focusAfter)?.focus({ preventScroll: true });
  ui.focusAfter = null;
  const drawer = app.querySelector('.drawer');
  if (dIn && drawer) document.getElementById('dr-x').focus({ preventScroll: true });
  if (added != null && !drawer) showPrintCard(added, true);
  const itemFlip = ui.itemFlip;
  const itemAdded = ui.itemAdded;
  const techFlip = ui.techFlip;
  ui.techFlip = null;
  const itemBack = ui.itemBack;
  ui.itemFlip = ui.itemAdded = ui.itemBack = null;
  /* Новое изделие — последнее в ленте: прокрутить её до конца, чтобы были видны и оно, и «+» */
  const strip = itemAdded && app.querySelector('.col>.items');
  if (strip) strip.scrollLeft = strip.scrollWidth;
  syncAddPack(!calm());
  showChecklistChange();
  if (calm()) {
    /* Без движения анимации размеров не будет, а возврат фокуса на «+»/«−» живёт в ней — делаем его здесь */
    if (ui.focusStep) { const [s, d] = ui.focusStep.split(':'); app.querySelector(`[data-act=size-step][data-s="${s}"][data-d="${d}"]`)?.focus({ preventScroll: true }); }
    ui.focusStep = ui.bump = null;
    return;
  }
  if (itemFlip) showItemAdded(itemFlip, itemAdded);
  if (techFlip) showTechSwitch(techFlip);
  /* Вернули удалённое — плитка проявляется на прежнем месте */
  const back = itemBack && app.querySelector(`.items .iw[data-key="${itemBack}"]`);
  if (back) M.animate(back, { opacity: [0, 1], scale: [0.92, 1] }, SPRING_GLIDE);
  if (drawer && dIn) {
    M.animate(app.querySelector('.dscrim'), { opacity: [0, 1] }, { duration: 0.2 });
    /* Компьютер — панель вырастает из нажатой кнопки; телефон — лист снизу, как принято */
    ui.drawerFrom = phone() ? null : growIn(drawer);
    if (!ui.drawerFrom) M.animate(drawer, phone() ? { y: ['100%', 0] } : { x: ['104%', 0] }, SPRING);
  }
  if (drawer && ui.viewSwap) M.animate(drawer.querySelector('.canvas'), { opacity: [0.5, 1], scale: [0.99, 1] }, SPRING_SOFT);
  ui.viewSwap = false;
  if (added != null && drawer) { const row = document.getElementById(`pc-${added}`); if (row) M.animate(row, { opacity: [0, 1], y: [8, 0] }, { ...SPRING, delay: 0.1 }); }
  if (techPop != null) { const b = drawer?.querySelector('.dsum dd') ?? document.querySelector(`#pc-${techPop} .pr b`); if (b) M.animate(b, { opacity: [0, 1], y: [6, 0] }, SPRING_SOFT); }
  if (pop) app.querySelectorAll('.ftile .picked').forEach((el) => M.animate(el, { scale: [0.4, 1], opacity: [0, 1] }, SPRING_POP));
  /* Статус раздела перетекает из прежнего: ширина и цвета плашки — пружиной, текст сменяется мягко, «Готово» — с толчком */
  const tone = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  const LOOK = { ok: ['--ok-soft', '--ok'], todo: ['--accent-soft', '--accent'], later: ['--card', '--dim'] };
  showChipChange(app);
  showSizeChange(app);
  app.querySelectorAll('.sec[data-fresh="1"] .sstat').forEach((el) => {
    const was = el.closest('.sec').dataset.was;
    const now = [...el.classList].find((c) => LOOK[c]);
    const from = ui.statW[el.dataset.key] ?? el.offsetWidth;
    const to = el.offsetWidth;
    el.classList.add('morph');
    M.animate(el, { width: [from, to], backgroundColor: [tone(LOOK[was][0]), tone(LOOK[now][0])], color: [tone(LOOK[was][1]), tone(LOOK[now][1])] }, SPRING)
      .then(() => { el.classList.remove('morph'); el.style.width = ''; ui.statW[el.dataset.key] = el.offsetWidth; });
    const old = Object.assign(document.createElement('span'), { className: 'st old', innerHTML: statLabel(was) });
    old.setAttribute('aria-hidden', 'true');
    el.append(old);
    M.animate(old, { opacity: [1, 0], y: [0, -6] }, SPRING_FAST).then(() => old.remove());
    M.animate(el.firstElementChild, { opacity: [0, 1], y: [6, 0] }, { ...SPRING_SOFT, delay: 0.02 });
    if (now === 'ok') M.animate(el, { scale: [0.9, 1] }, SPRING_POP);
  });
  app.querySelectorAll('.kcard.landed').forEach((el) => M.animate(el, { opacity: [0, 1], scale: [0.94, 1] }, SPRING));
}
/* Выпадающие меню на <details>: пружина в обе стороны, клик посреди движения разворачивает его с текущей точки */
const DROP_OFF = { opacity: 0, y: -8, scale: 0.96 };
function setDrop(d, open) {
  const menu = d.lastElementChild;
  if (calm()) { d.open = open; return; }
  if (d.dropAnim) d.dropAnim.stop();
  d.classList.toggle('closing', !open);
  if (open) {
    const fresh = !d.open;
    d.open = true;
    d.dropAnim = M.animate(menu, fresh ? { opacity: [0, 1], y: [-8, 0], scale: [0.96, 1] } : { opacity: 1, y: 0, scale: 1 }, SPRING);
    return;
  }
  d.dropAnim = M.animate(menu, DROP_OFF, SPRING_FAST);
  d.dropAnim.then(() => { if (d.classList.contains('closing')) { d.open = false; d.classList.remove('closing'); } });
}
const dropShown = (d) => d.open && !d.classList.contains('closing');
/* Разделы-аккордеоны: высота тела пружиной в обе стороны; клик посреди движения разворачивает его с текущей высоты */
function setSec(d, open) {
  const body = d.querySelector(':scope>.body');
  if (d.dataset.sec) ui.open[d.dataset.sec] = open;
  if (calm() || !body) { d.open = open; if (open) showPickedGroup(d); return; }
  const from = d.open ? body.getBoundingClientRect().height : 0;
  d.secAnim?.stop();
  d.classList.toggle('closing', !open);
  d.open = true;
  if (open) showPickedGroup(d);
  body.style.height = 'auto';
  const to = open ? body.getBoundingClientRect().height : 0;
  body.style.height = `${from}px`;
  M.animate(body.firstElementChild, { opacity: open ? 1 : 0, y: open ? 0 : -6 }, open ? SPRING_SOFT : SPRING_FAST);
  d.secAnim = M.animate(body, { height: [from, to] }, { ...(open ? SPRING_SOFT : SPRING_FAST), restDelta: 0.5, restSpeed: 10 });
  d.secAnim.then(() => {
    if (d.classList.contains('closing')) { d.open = false; d.classList.remove('closing'); }
    body.style.height = '';
  });
}
const secShown = (d) => d.open && !d.classList.contains('closing');
/* Подсказки «?»: окно ручное (popover="manual"), чтобы скрываться пружиной; Esc и щелчок мимо закрывают его здесь */
function setPop(pop, open) {
  if (open === pop.matches(':popover-open') && !pop.classList.contains('closing')) return;
  pop.popAnim?.stop();
  if (calm()) { pop.togglePopover(open); return; }
  const fresh = open && !pop.matches(':popover-open');
  pop.classList.toggle('closing', !open);
  if (fresh) pop.showPopover();
  pop.popAnim = M.animate(pop, fresh ? { opacity: [0, 1], y: [-6, 0], scale: [0.97, 1] } : open ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: -6, scale: 0.97 }, open ? SPRING : SPRING_FAST);
  pop.popAnim.then(() => { if (pop.classList.contains('closing')) { pop.hidePopover(); pop.classList.remove('closing'); } });
}
const openPops = () => [...document.querySelectorAll('.tipspop:popover-open')].filter((p) => !p.classList.contains('closing'));
document.addEventListener('click', (e) => {
  const sum = e.target.closest('.sec>summary');
  if (sum) { e.preventDefault(); setSec(sum.parentElement, !secShown(sum.parentElement)); }
  const btn = e.target.closest('[popovertarget]');
  const target = btn && document.getElementById(btn.getAttribute('popovertarget'));
  if (target?.classList.contains('tipspop')) {
    e.preventDefault();
    setPop(target, !target.matches(':popover-open') || target.classList.contains('closing'));
  }
  openPops().forEach((p) => { if (p !== target && !p.contains(e.target)) setPop(p, false); });
}, true);
document.addEventListener('click', (e) => {
  const sum = e.target.closest('.kmv>summary,.mgrsel>summary');
  if (sum) { e.preventDefault(); setDrop(sum.parentElement, !dropShown(sum.parentElement)); }
  document.querySelectorAll('.kmv[open],.mgrsel[open]').forEach((d) => { if (!d.contains(e.target) && dropShown(d)) setDrop(d, false); });
});
document.addEventListener('click', (e) => { if (ui.kJust && e.target.closest('.kcard')) { e.preventDefault(); e.stopPropagation(); } }, true);
function kStart(x, y) {
  const r = kd.card.getBoundingClientRect();
  kd.on = true;
  kd.dx = x - r.left; kd.dy = y - r.top;
  kd.ghost = kd.card.cloneNode(true);
  kd.ghost.classList.add('kghost');
  kd.ghost.style.width = `${r.width}px`;
  kd.ghost.style.transform = `translate(${r.left}px,${r.top}px) rotate(2deg)`;
  document.body.append(kd.ghost);
  kd.card.classList.add('kplace');
  document.body.classList.add('kdragging');
  app.querySelectorAll('.kcol').forEach((c) => {
    const k = c.dataset.col;
    const why = k === kd.o.status ? '' : moveBlock(kd.o, k);
    c.classList.add(k === kd.o.status ? 'home' : why ? 'no' : 'yes');
    c.querySelector('.khint').textContent = k === kd.o.status ? '' : why || 'Отпустите, чтобы перенести';
  });
  if (kd.touch && navigator.userActivation?.hasBeenActive) navigator.vibrate?.(10);
}
function kEnd() {
  clearTimeout(kd.timer);
  kd.ghost?.remove();
  kd.card.classList.remove('kplace');
  document.body.classList.remove('kdragging');
  app.querySelectorAll('.kcol').forEach((c) => c.classList.remove('home', 'no', 'yes', 'over'));
  kd = null;
}

/* Плашка внизу. С действием («Вернуть») — 15 с с обратным отсчётом: кольцо убывает, рядом секунды.
   Пока на плашке мышь или фокус, отсчёт стоит */
const UNDO_MS = 15000;
function toast(msg, action) {
  /* Простой тост не вытесняет тост с «Вернуть»: встаёт над ним, отмена остаётся доступной до конца отсчёта */
  const undo = !action && document.querySelector('.toast.undo');
  document.querySelectorAll('.toast').forEach((t) => { if (t !== undo) t.remove(); });
  clearTimeout(toastT);
  if (!undo) cancelAnimationFrame(toastRaf);
  const el = Object.assign(document.createElement('div'), { className: action ? 'toast undo' : 'toast' });
  /* Читалка объявляет живую область, которая уже была на странице: новая, сразу с текстом, часто молчит */
  const live = document.getElementById('live');
  live.textContent = '';
  requestAnimationFrame(() => { live.textContent = action ? `${msg}. ${action.label} — кнопка на плашке внизу` : msg; });
  const hide = () => (calm() ? el.remove() : M.animate(el, { opacity: 0, y: 12, scale: 0.97 }, SPRING_FAST).then(() => el.remove()));
  if (!action) {
    el.textContent = msg;
    typograph(el);
    if (undo) el.style.bottom = `${innerHeight - undo.getBoundingClientRect().top + 8}px`;
    document.body.append(el);
    if (!calm()) M.animate(el, { opacity: [0, 1], y: [10, 0], scale: [0.96, 1] }, SPRING);
    toastT = setTimeout(hide, 3200);
    return;
  }
  el.innerHTML = `<span class="tring" aria-hidden="true"><svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="16"/><circle class="tleft" cx="18" cy="18" r="16" pathLength="100"/></svg><b></b></span><span class="tmsg"></span><button type="button" class="tact"></button><button type="button" class="tx" aria-label="Закрыть уведомление" title="Закрыть">${I.close}</button>`;
  el.querySelector('.tmsg').textContent = msg;
  typograph(el.querySelector('.tmsg'));
  el.querySelector('.tact').textContent = action.label;
  const ring = el.querySelector('.tleft');
  const secs = el.querySelector('.tring b');
  let left = UNDO_MS;
  let last = performance.now();
  let paused = false;
  const tick = (now) => {
    if (!paused) left -= now - last;
    last = now;
    ring.style.strokeDashoffset = String(100 - Math.max(0, left) / UNDO_MS * 100);
    secs.textContent = String(Math.max(1, Math.ceil(left / 1000)));
    if (left <= 0) { hide(); return; }
    toastRaf = requestAnimationFrame(tick);
  };
  const hold = (v) => () => { paused = v; };
  el.addEventListener('pointerenter', hold(true));
  el.addEventListener('pointerleave', hold(false));
  el.addEventListener('focusin', hold(true));
  el.addEventListener('focusout', hold(false));
  el.querySelector('.tact').addEventListener('click', () => { cancelAnimationFrame(toastRaf); el.remove(); action.run(); });
  /* Крестик — закрыть сразу, не дожидаясь отсчёта; удаление остаётся в силе */
  el.querySelector('.tx').addEventListener('click', () => { cancelAnimationFrame(toastRaf); hide(); });
  document.body.append(el);
  if (!calm()) M.animate(el, { opacity: [0, 1], y: [24, 0], scale: [0.96, 1] }, SPRING);
  toastRaf = requestAnimationFrame(tick);
}
const SHORT = /(^|[\s(«])(в|во|и|а|с|со|к|ко|о|об|у|на|не|по|за|из|от|до|для|без|при|ни|но|или|же)\s/giu;
function typograph(root) {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    if (n.parentElement.closest('script,style,textarea')) continue;
    const v = n.nodeValue.replace(SHORT, '$1$2 ').replace(SHORT, '$1$2 ').replace(/\s—/g, ' —').replace(/(\d)\s(?=(шт|мм|см|раб|дн|₽|г\/м²|МБ|КБ|dpi)(?![\p{L}]))/gu, '$1 ').replace(/раб\.\s+дн\./g, 'раб. дн.');
    if (v !== n.nodeValue) n.nodeValue = v;
  }
}

/* Сохранения со сменой модели до правки 11.12 держат нанесения на чужих местах — без снятия экран заказа падает */
S.orders.forEach((o) => o.items.forEach((it) => {
  dropForeignPrints(it);
  if (it.flat) it.prints.forEach((p) => {
    if (p.y == null) Object.assign(p, { x: ZONE(p.zone).def.x, y: ZONE(p.zone).def.y });
    clampPrint(it, p);
  });
}));
if (!location.hash) location.hash = '#/orders';
/* Меню и меню профиля стоят в разметке, а не рисуются route(): типограф проходит их один раз */
typograph(document.getElementById('side'));
typograph(pm);
hydrateImages().finally(() => { route(); trimStored(); });
