/* Инструменты менеджера: «Экспресс-расчёт» (#/calc) и «Справочники» (#/refs).
   Цена нанесения и изделия — боевая формула (real.js: calcZonePriceDirect, markupFor, garmentSellPrice).
   Ткани, нормы расхода и поставщики — лист «Справочник_расчет» калькулятора стоимости (calc-data.js).
   Файл грузится до app.js: общие константы app.js (R, ui, rub, SKUS…) читаются только внутри функций */
const CALC = window.PH_CALC;
/* Запас на основное полотно при закупке — как в листе «Заказ ткани»: расход × 1,05 × тираж; доп. полотно — без запаса */
const FABRIC_RESERVE = 1.05;
const CALC_TABS = [['print', 'Нанесение'], ['works', 'Обработки'], ['fabric', 'Ткань на тираж']];
const REF_TABS = [['fabrics', 'Ткани'], ['hardware', 'Фурнитура'], ['custom', 'Кастомная печать']];
const CALC_TECHS = [['screen', 'Шелкография'], ['embroidery', 'Вышивка'], ['dtf', 'DTF'], ['dtg', 'DTG']];
const EMB_EXTRAS = [['metallic', 'Металлик'], ['puff', 'Объёмная (пуф)'], ['urgent', 'Срочно']];
const num = (v, min = 0) => Math.max(min, Math.round(Number(v) || 0));
const mFmt = (n, d = 1) => n.toLocaleString('ru-RU', { maximumFractionDigits: d });

function calcState() {
  ui.calc ??= {
    tech: 'screen', qty: 100, fmt: 'A4', col: 1, textile: 'white', futer: false, fx: 'none',
    w: 80, h: 60, mode: 'garment', embx: [], embDop: '', dtgFmt: 'A4',
    sku: '', works: [], wqty: 100,
    sup: 0, fsku: '', fab: '', run: 100, n3XL: 0, n4XL: 0, n5XL: 0, n6XL: 0,
  };
  return ui.calc;
}
const segBtns = (k, list, v, label) => `<div class="seg wrapseg" role="group" aria-label="${label}">${list.map(([id, name]) => `<button type="button" data-tool="set" data-k="${k}" data-v="${id}" aria-pressed="${String(v) === String(id)}">${name}</button>`).join('')}</div>`;
const tabsNav = (route, list, v, label) => `<div class="seg" role="group" aria-label="${label}">${list.map(([id, name]) => `<button type="button" data-tool="tab" data-href="#/${route}?t=${id}" aria-pressed="${v === id}">${name}</button>`).join('')}</div>`;
const numField = (k, label, v, hint = '', unit = '') => `<div class="field"><label for="c-${k}">${label}</label><span class="unitin"><input class="input" id="c-${k}" type="number" inputmode="numeric" min="0" value="${v}" data-calc="${k}">${unit ? `<span aria-hidden="true">${unit}</span>` : ''}</span>${hint ? `<span class="hint">${hint}</span>` : ''}</div>`;
/* Модели — по группам каталога; только те, что есть в листе расхода */
const skuSelect = (k, v, filter = () => true) => selectBox(`id="c-${k}" data-calc="${k}" data-full="1"`, `<option value="">Выберите модель</option>${CATS.map((c) => {
  const list = SKUS.filter((s) => s.category === c.id && filter(s));
  return list.length ? `<optgroup label="${c.name}">${list.map((s) => `<option value="${s.code}"${s.code === v ? ' selected' : ''}>${esc(s.name)}</option>`).join('')}</optgroup>` : '';
}).join('')}`);
const pageHead = (title, sub, tabs) => `${mtop()}<div class="card lhead"><div class="phead"><div class="ptitle"><h1>${title}</h1><p>${sub}</p></div>${tabs}</div></div>`;

/* ── Экспресс-расчёт ───────────────────────────────────────────────── */
function renderCalc(qs) {
  const t = CALC_TABS.some(([id]) => id === qs.get('t')) ? qs.get('t') : 'print';
  const form = { print: printForm, works: worksForm, fabric: fabricForm }[t]();
  app.innerHTML = `${pageHead('Экспресс-расчёт', 'Цена без заказа: нанесение, обработки, ткань на&nbsp;тираж', tabsNav('calc', CALC_TABS, t, 'Что считаем'))}
    <div class="tools" data-calc-tab="${t}"><div class="card block tform">${form}</div><div class="card block tout" id="calc-out" aria-live="polite">${calcOut(t)}</div></div>`;
}
function printForm() {
  const c = calcState();
  const P = PRICES;
  const body = {
    screen: () => `${segBtns('fmt', P.screenFormats.map((f) => [f, f]), c.fmt, 'Формат')}
      <div class="fields">
        <div class="field"><label for="c-col">Цветов</label>${selectBox('id="c-col" data-calc="col"', Array.from({ length: screenCols(c.fmt) }, (_, i) => `<option${c.col === i + 1 ? ' selected' : ''}>${i + 1}</option>`).join(''))}</div>
        <div class="field"><label for="c-fx">Эффект</label>${selectBox('id="c-fx" data-calc="fx"', R.SCREEN_FX.map((f) => `<option value="${f.key}"${c.fx === f.key ? ' selected' : ''}>${fxName(f)}</option>`).join(''))}</div>
      </div>
      ${segBtns('textile', [['white', 'Белая ткань'], ['color', 'Цветная ткань']], c.textile, 'Цвет ткани')}
      <button type="button" class="opt" data-tool="toggle" data-k="futer" aria-pressed="${c.futer}"><span class="box">${c.futer ? I.tick : ''}</span><span><b>Футер</b><small>надбавка за&nbsp;печать по&nbsp;футеру</small></span></button>`,
    embroidery: () => `<div class="fields">${numField('w', 'Ширина', c.w, '', 'мм')}${numField('h', 'Высота', c.h, '', 'мм')}</div>
      ${segBtns('mode', Object.entries(R.EMB_MODE_LABELS), c.mode, 'Где вышиваем')}
      <p class="label">Доп: велкро или&nbsp;клеевая основа</p>${segBtns('embDop', EMB_DOP, c.embDop, 'Доп к вышивке')}
      <div class="opts">${EMB_EXTRAS.map(([k, n]) => `<button type="button" class="opt" data-tool="embx" data-k="${k}" aria-pressed="${c.embx.includes(k)}"><span class="box">${c.embx.includes(k) ? I.tick : ''}</span><span><b>${n}</b><small>+${Math.round((P.embSurcharges?.[k] ?? 0) * 100)}%</small></span></button>`).join('')}</div>`,
    dtf: () => `<div class="fields">${numField('w', 'Ширина', c.w, '', 'мм')}${numField('h', 'Высота', c.h, '', 'мм')}</div>`,
    dtg: () => `${segBtns('dtgFmt', R.DTG_SIZES.map((s) => [s.key, s.label]), c.dtgFmt, 'Формат')}
      ${segBtns('textile', [['white', 'Белая ткань'], ['color', 'Цветная ткань']], c.textile, 'Цвет ткани')}`,
  }[c.tech]();
  return `<h2 class="th">Техника</h2>${segBtns('tech', CALC_TECHS, c.tech, 'Техника')}
    <div class="fields">${numField('qty', 'Тираж', c.qty, '', 'шт')}</div>
    <h2 class="th">Параметры</h2>${body}`;
}
/* «Ручник 47х65» в таблице — только 1–2 цвета */
const screenCols = (fmt) => Object.keys(PRICES.screenMatrix[fmt] ?? {}).length || PRICES.screenMaxColors || 8;
function printPrice(c) {
  if (c.tech === 'embroidery') return embUnit({ width_mm: c.w, height_mm: c.h, mode: c.mode, extras: c.embx }, c.embDop);
  const params = {
    screen: { fmt: c.fmt, col: Math.min(c.col, screenCols(c.fmt)), textile: c.textile, fx: c.fx },
    embroidery: { width_mm: c.w, height_mm: c.h, mode: c.mode, extras: c.embx },
    dtf: { width_mm: c.w, height_mm: c.h },
    dtg: { fmt: c.dtgFmt, textile: c.textile },
  }[c.tech];
  /* Футер у шелкографии — по коду ткани: формула ищет «futher» в коде */
  return R.calcZonePriceDirect(PRICES, c.tech, params, c.qty, c.tech === 'screen' && c.futer ? 'futher' : '');
}
function printOut(c) {
  if (!c.qty) return '<p class="note">Укажите тираж.</p>';
  if ((c.tech === 'embroidery' || c.tech === 'dtf') && (!c.w || !c.h)) return '<p class="note">Укажите ширину и&nbsp;высоту макета.</p>';
  const unit = printPrice(c);
  if (!unit) return `<p class="note warn">${c.tech === 'dtf' ? 'Макет не&nbsp;помещается на&nbsp;плёнку: уменьшите размер.' : 'Для этих параметров цены в&nbsp;прайсе нет.'}</p>`;
  const notes = [
    c.tech === 'screen' && c.qty < R.SCREEN_MIN_QTY && `Шелкография — от&nbsp;${R.SCREEN_MIN_QTY}&nbsp;шт: на&nbsp;меньший тираж цена первой ступени.`,
    c.tech === 'embroidery' && `Минимум за&nbsp;вышивку — ${rub(EMB_MIN[c.mode])}.${c.embDop ? ` «Доп» прибавляет ${rub(EMB_DOP_RUB)} до&nbsp;сравнения с&nbsp;минимумом.` : ''}`,
    c.tech === 'embroidery' && `Стежки — по&nbsp;площади макета при заполнении 0,5: ${Math.round(embStitches(c.w, c.h)).toLocaleString('ru-RU')}, по&nbsp;${EMB_RATE}&nbsp;₽ за&nbsp;1000. Точное число даст программа вышивки.`,
    c.tech === 'screen' && c.fmt === 'Ручник' && 'Ручник 47 × 65&nbsp;см — больше рамки нашего цеха (40 × 50&nbsp;см): печать на&nbsp;подряде.',
  ].filter(Boolean);
  return `<h2 class="th">Нанесение</h2>
    <dl class="price">
      <dt>${CALC_TECHS.find(([id]) => id === c.tech)[1]}, за&nbsp;штуку</dt><dd>${rubK(Math.round(unit * 100) / 100)}</dd>
      <dt>Тираж</dt><dd>× ${c.qty}&nbsp;шт</dd>
      <dt class="tot">За тираж</dt><dd class="tot">${rub(unit * c.qty)}</dd>
    </dl>
    <p class="pnote">Одно нанесение на&nbsp;одно место, без изделия. Цена — по&nbsp;прайсу заказа, та&nbsp;же, что в&nbsp;позиции.</p>
    ${notes.map((n) => `<p class="pnote">${n}</p>`).join('')}`;
}

function worksForm() {
  const c = calcState();
  const s = skuOf(c.sku);
  const works = s ? extrasFor({ sku: s.code }) : [];
  const list = works.length ? `<div class="opts">${works.map((e) => `<button type="button" class="opt" data-tool="work" data-k="${esc(e.code)}" aria-pressed="${c.works.includes(e.code)}"><span class="box">${c.works.includes(e.code) ? I.tick : ''}</span><span><b>${e.name}</b><small>${hwNote(e)}</small></span></button>`).join('')}</div>`
    : `<p class="note">${s ? 'У этой модели обработок в&nbsp;калькуляторе нет.' : 'Обработки у&nbsp;каждого изделия свои: сначала модель.'}</p>`;
  return `<div class="fields"><div class="field"><label for="c-sku">Модель</label>${skuSelect('sku', c.sku)}</div>${numField('wqty', 'Тираж', c.wqty, 'От тиража зависит наценка', 'шт')}</div>
    <h2 class="th">Обработки</h2>${list}`;
}
function worksOut(c) {
  const s = skuOf(c.sku);
  if (!s) return '<p class="note">Выберите модель и&nbsp;обработки.</p>';
  const picked = extrasFor({ sku: s.code }).filter((e) => c.works.includes(e.code));
  if (!picked.length) return '<p class="note">Отметьте обработки слева.</p>';
  const sum = (list) => list.reduce((a, e) => a + e.price, 0);
  const hwSum = (list) => list.reduce((a, e) => a + hwPrice(e), 0);
  const works = picked.filter((e) => !isHardwareExtra(e.code));
  const hw = picked.filter((e) => isHardwareExtra(e.code));
  const q = c.wqty || 1;
  const markup = R.markupFor(PRICES, q, s.category, s);
  const sell = R.garmentSellPrice(PRICES, sum(works), markup, 0);
  const unit = sell + hwSum(hw);
  return `<h2 class="th">${esc(s.name)}</h2>
    <dl class="price">
      ${works.length ? `<dt>Работы швей, в&nbsp;себестоимость</dt><dd>${rubK(sum(works))}</dd>
      <dt>С&nbsp;накладными ${Math.round(PRICES.overhead * 100)}% и&nbsp;наценкой ${Math.round(markup * 100)}%</dt><dd>${rubK(sell)}</dd>` : ''}
      ${hw.length ? `<dt>Фурнитура без наценки: ${hw.map((e) => e.name.toLowerCase()).join(', ')}</dt><dd>+${rubK(hwSum(hw))}</dd>` : ''}
      <dt class="sub">К&nbsp;цене изделия, за&nbsp;штуку</dt><dd class="sub">+${rubK(Math.round(unit * 100) / 100)}</dd>
      <dt>Тираж</dt><dd>× ${q}&nbsp;шт</dd>
      <dt class="tot">За тираж</dt><dd class="tot">${rub(unit * q)}</dd>
    </dl>
    <p class="pnote">Работы идут в&nbsp;себестоимость изделия, на&nbsp;них ложатся накладные и&nbsp;наценка ступени тиража. Шнур и&nbsp;люверсы — фурнитура, без наценки: люверсы по&nbsp;закупке, шнур — закупка × 1,5 (лист «Допы»).</p>`;
}

/* Ткань на тираж: поставщик → модель → только ткани её видов полотна → метры и килограммы */
const modelNorm = (s) => (s ? CALC.models[s.name] : null);
const calcFabrics = (sup, norm) => (norm ? sup.fabrics.filter((f) => norm.cats.includes(f.cat)) : []);
/* «Кашкорсе(худи, свитшоты)» в справочнике — без пробела и с назначением в скобках; в интерфейсе — только название */
const trimName = (t) => t.name.replace(/\(.*\)/, '').trim();
const fabLabel = (f) => `${f.name}, ${f.comp}, ${f.gsm}&nbsp;г/м²`;
/* Доп. полотно: у моделей из футера — кашкорсе, у остальных — рибана */
const ribOf = (sup, norm) => sup.trims.find((t) => (norm.cats.includes('футер') ? /^Кашкорсе/ : /^Рибана/).test(t.name));
/* Воротник поло и регбийки — готовая деталь: норма «1» в справочнике — штука, а не метр рибаны */
const isCollar = (s, norm) => Number.isInteger(norm.ribM) && R.TRIM_CATALOG_DEFAULT.some((t) => t.code === s.trimCode && t.unit === 'pcs');
const collarOf = (sup) => R.TRIM_CATALOG_DEFAULT.find((t) => t.kind === 'collar' && t.unit === 'pcs' && t.supplier === sup.name);
function collarRow(sup, pcs) {
  const col = collarOf(sup);
  return `<tr><th scope="row">Воротник<small>1&nbsp;шт на&nbsp;изделие${col ? `, ${rubK(col.priceRub)} за&nbsp;штуку` : `, цены у&nbsp;${sup.name} нет в&nbsp;справочнике`}</small></th><td>${pcs}&nbsp;шт</td><td>—</td><td>${col ? rub(col.priceRub * pcs) : '—'}</td></tr>`;
}
function fabricForm() {
  const c = calcState();
  const sup = CALC.suppliers[c.sup] ?? CALC.suppliers[0];
  const norm = modelNorm(skuOf(c.fsku));
  const list = calcFabrics(sup, norm);
  const fab = list.find((f, i) => String(i) === c.fab);
  return `<h2 class="th">Поставщик</h2>${segBtns('sup', CALC.suppliers.map((s, i) => [i, s.name]), c.sup, 'Поставщик ткани')}
    <div class="fields">
      <div class="field"><label for="c-fsku">Модель</label>${skuSelect('fsku', c.fsku, (s) => !!CALC.models[s.name])}</div>
      ${numField('run', 'Тираж', c.run, '', 'шт')}
    </div>
    <p class="label">Из них больших размеров — на&nbsp;них уходит больше ткани</p>
    <div class="fields">${Object.entries(BIG_SIZE_M).map(([sz, m]) => numField(`n${sz}`, sz, c[`n${sz}`], `+${mFmt(m, 2)}&nbsp;м на&nbsp;штуку`, 'шт')).join('')}</div>
    <div class="fields">
      <div class="field wide"><label for="c-fab">Ткань</label>${selectBox(`id="c-fab" data-calc="fab" data-full="1"${norm && list.length ? '' : ' disabled'}`, `<option value="">${!norm ? 'Сначала модель' : list.length ? 'Выберите ткань' : 'Подходящих тканей нет'}</option>${list.map((f, i) => `<option value="${i}"${fab === f ? ' selected' : ''}>${fabLabel(f)}</option>`).join('')}`)}
      <span class="hint">${norm ? `Только ${norm.cats.join(', ')}: виды полотна этой модели.` : 'Список тканей — по&nbsp;виду полотна модели.'}</span></div>
    </div>`;
}
function fabricOut(c) {
  const sup = CALC.suppliers[c.sup] ?? CALC.suppliers[0];
  const s = skuOf(c.fsku);
  const norm = modelNorm(s);
  if (!norm) return '<p class="note">Выберите модель — покажем расход на&nbsp;тираж.</p>';
  if (!c.run) return '<p class="note">Укажите тираж.</p>';
  const fab = c.fab === '' ? null : calcFabrics(sup, norm)[Number(c.fab)];
  const big = Object.entries(BIG_SIZE_M).reduce((a, [sz, add]) => a + Math.min(c[`n${sz}`], c.run) * add, 0);
  const m = (norm.buyM * c.run + big) * FABRIC_RESERVE;
  const collar = isCollar(s, norm);
  const rib = norm.ribM ? ribOf(sup, norm) : null;
  const ribM = norm.ribM * c.run;
  const kg = (metres, f) => (f?.mkg ? `${mFmt(metres / f.mkg)}&nbsp;кг` : '—');
  const row = (name, metres, f, note) => `<tr><th scope="row">${name}${note ? `<small>${note}</small>` : ''}</th><td>${mFmt(metres)}&nbsp;м</td><td>${kg(metres, f)}</td><td>${f?.rubM ? rub(metres * f.rubM) : '—'}</td></tr>`;
  return `<h2 class="th">${esc(s.name)}, ${c.run}&nbsp;шт</h2>
    <div class="tscroll"><table class="ttable"><thead><tr><th scope="col">Полотно</th><th scope="col">Количество</th><th scope="col">Килограммы</th><th scope="col">Закупка</th></tr></thead><tbody>
      ${row(fab ? fabLabel(fab) : 'Основное полотно', m, fab, `${mFmt(norm.buyM, 2)}&nbsp;м на&nbsp;штуку${big ? `, большие размеры +${mFmt(big, 2)}&nbsp;м` : ''}, запас 5%`)}
      ${collar ? collarRow(sup, norm.ribM * c.run) : norm.ribM ? row(rib ? trimName(rib) : 'Доп. полотно', ribM, rib, `${mFmt(norm.ribM, 2)}&nbsp;м на&nbsp;штуку${rib ? '' : `, у&nbsp;${sup.name} нет в&nbsp;справочнике`}`) : ''}
    </tbody></table></div>
    ${fab ? '' : calcFabrics(sup, norm).length ? '<p class="pnote">Выберите ткань — посчитаем килограммы и&nbsp;закупку.</p>' : `<p class="note warn">У&nbsp;${sup.name} нет тканей вида «${norm.cats.join('», «')}». Выберите другого поставщика.</p>`}
    ${fab && !fab.mkg ? '<p class="pnote">У&nbsp;этой ткани в&nbsp;справочнике нет метров в&nbsp;килограмме — килограммы не&nbsp;считаем.</p>' : ''}
    <p class="pnote">Норма расхода и&nbsp;ткани — справочник калькулятора стоимости. Килограммы — метры, делённые на&nbsp;метры в&nbsp;килограмме.</p>`;
}
const calcOut = (t) => ({ print: printOut, works: worksOut, fabric: fabricOut }[t](calcState()));

/* ── Справочники ───────────────────────────────────────────────────── */
function renderRefs(qs) {
  const t = REF_TABS.some(([id]) => id === qs.get('t')) ? qs.get('t') : 'fabrics';
  const body = { fabrics: refFabrics, hardware: refHardware, custom: refCustom }[t](qs);
  app.innerHTML = `${pageHead('Справочники', 'Поставщики тканей, фурнитуры и&nbsp;кастомной печати', tabsNav('refs', REF_TABS, t, 'Справочник'))}${body}`;
}
/* Палитра — у поставщика ткани: Медас красит Медастекс, остальных — палитра по умолчанию (как в заказе) */
const refPalette = (name) => R.SUPPLIERS_SEED.find((p) => p.fabricSupplierNames.includes(name)) ?? R.SUPPLIERS_SEED.find((p) => p.isDefault);
function refFabrics(qs) {
  const i = Math.min(num(qs.get('s')), CALC.suppliers.length - 1);
  const sup = CALC.suppliers[i];
  const pal = refPalette(sup.name);
  const cats = [...new Set(sup.fabrics.map((f) => f.cat))];
  const rows = [...sup.fabrics, ...sup.trims.map((t) => ({ ...t, name: trimName(t), cat: 'доп. полотно' }))];
  return `<div class="card block">
      <div class="seg wrapseg" role="group" aria-label="Поставщик">${CALC.suppliers.map((s, n) => `<button type="button" data-tool="tab" data-href="#/refs?t=fabrics&s=${n}" aria-pressed="${n === i}">${s.name}</button>`).join('')}</div>
      <p class="label">${sup.fabrics.length}&nbsp;${plural(sup.fabrics.length, 'ткань', 'ткани', 'тканей')}: ${cats.join(', ')}${sup.trims.length ? `, доп. полотно — ${sup.trims.map((t) => trimName(t).toLowerCase()).join(' и&nbsp;')}` : ''}.</p>
      <div class="tscroll"><table class="ttable"><thead><tr><th scope="col">Ткань</th><th scope="col">Вид</th><th scope="col">Состав</th><th scope="col">Плотность</th><th scope="col">м в&nbsp;кг</th><th scope="col">₽ за&nbsp;м</th><th scope="col">₽ за&nbsp;кг</th></tr></thead><tbody>
        ${rows.map((f) => `<tr><th scope="row">${esc(f.name)}</th><td>${f.cat}</td><td>${esc(f.comp || '—')}</td><td>${f.gsm ? `${f.gsm}&nbsp;г/м²` : '—'}</td><td>${f.mkg ? mFmt(f.mkg, 2) : '—'}</td><td>${f.rubM ? rubK(f.rubM) : '—'}</td><td>${f.rubM && f.mkg ? rub(f.rubM * f.mkg) : '—'}</td></tr>`).join('')}
      </tbody></table></div>
    </div>
    <div class="card block"><h2 class="th">Цвета: палитра ${pal.name}</h2>
      <p class="label">${pal.palette.colors.filter((x) => x.active !== false).length}&nbsp;цветов. ${pal.isDefault ? `Своей палитры у&nbsp;${sup.name} в&nbsp;справочнике нет — в&nbsp;заказе берётся палитра ${pal.name}.` : `Палитра поставщика ткани ${sup.name}.`}</p>
      ${pal.palette.groups.map((g) => { const list = pal.palette.colors.filter((x) => x.group === g.id && x.active !== false); return list.length ? `<h3 class="layer">${g.label}</h3><ul class="swlist">${list.map((x) => `<li><span class="sw" style="background:${x.hex}" aria-hidden="true"></span>${esc(x.name)}<small>${esc(x.code)}</small></li>`).join('')}</ul>` : ''; }).join('')}
    </div>`;
}
function refHardware() {
  return `<div class="card block"><p class="note warn">Поставщики фурнитуры в&nbsp;справочнике не&nbsp;заведены. Ниже — позиции и&nbsp;цены закупки из&nbsp;каталога заказа. Шнурки и&nbsp;молнии идут в&nbsp;цену с&nbsp;коэффициентом 1,5 к&nbsp;закупке (лист «Допы» калькулятора), остальное — по&nbsp;закупке.</p>
    <div class="tscroll"><table class="ttable"><thead><tr><th scope="col">Позиция</th><th scope="col">Цена закупки</th><th scope="col">В&nbsp;цену</th><th scope="col">Поставщик</th></tr></thead>
    ${R.HARDWARE_GROUPS.map((g) => { const list = R.HARDWARE_CATALOG_DEFAULT.filter((h) => h.group === g.id); return list.length ? `<tbody><tr class="tgroup"><th scope="colgroup" colspan="4">${g.name}</th></tr>${list.map((h) => `<tr><th scope="row">${esc(h.name)}</th><td>${rubK(h.price)}</td><td>${BUY_K_GROUPS.includes(g.id) ? `${rubK(Math.round(h.price * BUY_K * 100) / 100)}, ×&nbsp;1,5` : rubK(h.price)}</td><td>не&nbsp;указан</td></tr>`).join('')}</tbody>` : ''; }).join('')}
    </table></div>
  </div>`;
}
const BUY_K_GROUPS = ['zippers', 'cords'];
const refCustom = () => '<div class="card empty"><b>Поставщиков кастомной печати пока нет</b>Ни&nbsp;в&nbsp;калькуляторе стоимости, ни&nbsp;в&nbsp;справочниках заказа их&nbsp;нет. Список заведём, когда пришлют контакты и&nbsp;виды работ.</div>';

/* ── События ───────────────────────────────────────────────────────── */
const onTools = () => /^#\/(calc|refs)/.test(location.hash);
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-tool]');
  if (!t || !onTools()) return;
  const c = calcState();
  const k = t.dataset.k;
  switch (t.dataset.tool) {
    case 'tab': if (location.hash !== t.dataset.href) location.hash = t.dataset.href; return;
    case 'set': {
      const v = t.dataset.v;
      c[k] = typeof c[k] === 'number' ? Number(v) : v;
      if (k === 'sup') c.fab = '';
      if (k === 'fmt') c.col = Math.min(c.col, screenCols(v));
      break;
    }
    case 'toggle': c[k] = !c[k]; break;
    case 'embx': c.embx = c.embx.includes(k) ? c.embx.filter((x) => x !== k) : [...c.embx, k]; break;
    case 'work': c.works = c.works.includes(k) ? c.works.filter((x) => x !== k) : [...c.works, k]; break;
    default: return;
  }
  ui.toolFocus = { tool: t.dataset.tool, k, v: t.dataset.v };
  routeKeep();
  const f = ui.toolFocus;
  app.querySelector(`[data-tool="${f.tool}"][data-k="${CSS.escape(f.k ?? '')}"]${f.v != null ? `[data-v="${CSS.escape(f.v)}"]` : ''}`)?.focus({ preventScroll: true });
});
/* Числа — пересчёт только итога, поле остаётся в фокусе; выбор модели, ткани и цветов — перерисовка формы */
function onCalcInput(e) {
  const el = e.target.closest('[data-calc]');
  if (!el || !onTools()) return;
  const c = calcState();
  const k = el.dataset.calc;
  c[k] = typeof c[k] === 'number' ? num(el.value) : el.value;
  if (k === 'fsku') c.fab = '';
  if (k === 'sku') c.works = [];
  if (el.dataset.full && e.type === 'change') { routeKeep(); app.querySelector(`#c-${k}`)?.focus({ preventScroll: true }); return; }
  const out = app.querySelector('#calc-out');
  if (out) { out.innerHTML = calcOut(app.querySelector('[data-calc-tab]').dataset.calcTab); typograph(out); }
}
document.addEventListener('input', onCalcInput);
document.addEventListener('change', onCalcInput);
