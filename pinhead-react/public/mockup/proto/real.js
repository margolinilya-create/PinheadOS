/* Сгенерировано из pinhead-react (боевые справочники и формула цены). Не править руками: build-real.sh */
var PH = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key2 of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key2) && key2 !== except)
          __defProp(to, key2, { get: () => from[key2], enumerable: !(desc = __getOwnPropDesc(from, key2)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // ../private/mockups/proto/real-entry.ts
  var real_entry_exports = {};
  __export(real_entry_exports, {
    DEFAULT_OVERHEAD: () => DEFAULT_OVERHEAD,
    DEFAULT_PRICE_RULES: () => DEFAULT_PRICE_RULES,
    DEFAULT_PRINT_METHOD: () => DEFAULT_PRINT_METHOD,
    DEFAULT_USD_RATE: () => DEFAULT_USD_RATE,
    DEPARTMENTS: () => DEPARTMENTS,
    DEPT_SHORT_NAMES: () => DEPT_SHORT_NAMES,
    DTG_SIZES: () => DTG_SIZES,
    EMB_MODE_LABELS: () => EMB_MODE_LABELS,
    EMB_TIERS: () => EMB_TIERS,
    EXTRAS_CATALOG_DEFAULT: () => EXTRAS_CATALOG_DEFAULT,
    EXTRAS_GROUPS: () => EXTRAS_GROUPS,
    FABRICS_CATALOG_DEFAULT: () => FABRICS_CATALOG_DEFAULT,
    FLEX_MAX_COLORS: () => FLEX_MAX_COLORS,
    GARMENT_FLATS: () => GARMENT_FLATS,
    HARDWARE_CATALOG_DEFAULT: () => HARDWARE_CATALOG_DEFAULT,
    HARDWARE_GROUPS: () => HARDWARE_GROUPS,
    LABEL_LIBRARY_SEED: () => LABEL_LIBRARY_SEED,
    MARKUP_GROUPS: () => MARKUP_GROUPS,
    MARKUP_GROUP_OF: () => MARKUP_GROUP_OF,
    MARKUP_TIERS: () => MARKUP_TIERS,
    METHOD_LABELS: () => METHOD_LABELS,
    METHOD_LEAD_DAYS: () => METHOD_LEAD_DAYS,
    METHOD_ORDER: () => METHOD_ORDER,
    PACK_OPTIONS_SEED: () => PACK_OPTIONS_SEED,
    PRICES: () => PRICES,
    PRINT_METHOD_PROFILES: () => PRINT_METHOD_PROFILES,
    SCREEN_FX: () => SCREEN_FX,
    SCREEN_MAX_COLORS: () => SCREEN_MAX_COLORS,
    SCREEN_MIN_QTY: () => SCREEN_MIN_QTY,
    SIZES: () => SIZES,
    SKU_CATALOG_DEFAULT: () => SKU_CATALOG_DEFAULT,
    SKU_CATEGORIES: () => SKU_CATEGORIES,
    STANDARD_PLACEMENT: () => STANDARD_PLACEMENT,
    SUPPLIERS_SEED: () => SUPPLIERS_SEED,
    TIER_LABELS: () => TIER_LABELS,
    TRIM_CATALOG_DEFAULT: () => TRIM_CATALOG_DEFAULT,
    TZ_SETTINGS_SEED: () => TZ_SETTINGS_SEED,
    UNIT_PRICE_STEP: () => UNIT_PRICE_STEP,
    URGENT_BY_DAYS: () => URGENT_BY_DAYS,
    ZONES_CATALOG_DEFAULT: () => ZONES_CATALOG_DEFAULT,
    autoPickFlat: () => autoPickFlat,
    calcZonePriceDirect: () => calcZonePriceDirect,
    colorDensitiesText: () => colorDensitiesText,
    colorInDensity: () => colorInDensity,
    densityTier: () => densityTier,
    findLabelKind: () => findLabelKind,
    fitFormat: () => fitFormat,
    flatsForModel: () => flatsForModel,
    garmentSellPrice: () => garmentSellPrice,
    getSkuFromPrice: () => getSkuFromPrice,
    gridQty: () => gridQty,
    groupByDensity: () => groupByDensity,
    joinLabelVariant: () => joinLabelVariant,
    leadDaysOf: () => leadDaysOf,
    markupFor: () => markupFor,
    methodSizeIssue: () => methodSizeIssue,
    newSalesItem: () => newSalesItem,
    newSalesLabel: () => newSalesLabel,
    newSalesPrint: () => newSalesPrint,
    offeredColors: () => offeredColors,
    pickFlat: () => pickFlat,
    priceItem: () => priceItem,
    salesLabelPrice: () => salesLabelPrice,
    screenFormat: () => screenFormat,
    supplierForFabric: () => supplierForFabric,
    textileOfColor: () => textileOfColor
  });

  // src/utils/costRules.ts
  var DEFAULT_OVERHEAD = 0.7;
  var MARKUP_TIERS = [25, 50, 100, 200, 300, 500, 1e3, 3e3, 5e3, 1e4];
  var MARKUP_GROUPS = {
    A: [0.9, 0.78, 0.7, 0.55, 0.5, 0.45, 0.4, 0.37, 0.34, 0.3],
    B: [0.85, 0.73, 0.65, 0.55, 0.5, 0.45, 0.4, 0.35, 0.32, 0.29],
    C: [0.95, 0.83, 0.65, 0.6, 0.5, 0.45, 0.4, 0.35, 0.32, 0.29]
  };
  var MARKUP_GROUP_OF = {
    tshirts: "A",
    longsleeves: "A",
    sweatshirts: "A",
    hoodies: "A",
    ziphoodies: "A",
    halfzips: "A",
    bombers: "A",
    polo: "B",
    pants: "B",
    shorts: "B",
    accessories: "C"
  };
  var URGENT_BY_DAYS = { 5: 0.15, 10: 0.3, 15: 0.5 };
  function materialPrice(m, usdRate) {
    if (!m) return null;
    if (typeof m.priceRub === "number" && m.priceRub > 0) return m.priceRub;
    if (typeof m.priceUSD === "number" && m.priceUSD > 0) return m.priceUSD * usdRate;
    return null;
  }
  function trimKindOf(t) {
    if (t.kind) return t.kind;
    const n = (t.name || "").toLowerCase();
    if (n.includes("воротник")) return "collar";
    if (n.includes("кашкорсе")) return "kashkorse";
    if (n.includes("рибана")) return "ribana";
    return null;
  }
  function resolveTrim(sku, fabric, trims, chosenCode) {
    if (!sku.trimCode || !(sku.trimUsage > 0)) return null;
    const own = trims.find((t) => t.code === sku.trimCode) || null;
    const kind = own ? trimKindOf(own) : null;
    if (chosenCode) {
      const chosen = trims.find((t) => t.code === chosenCode);
      if (chosen && (!kind || trimKindOf(chosen) === kind)) return chosen;
    }
    if (own && kind && fabric?.supplier) {
      if (own.supplier !== fabric.supplier) {
        const same = trims.find((t) => t.supplier === fabric.supplier && trimKindOf(t) === kind);
        if (same) return same;
      }
    }
    return own;
  }
  function chargeableExtras(sku, extras) {
    const included = new Set(sku?.includedExtras || []);
    return [...new Set(extras || [])].filter((c) => !included.has(c));
  }
  function skuCost(sku, inp) {
    const fabricCode = inp.fabricCode;
    const chosen = fabricCode ? inp.fabricsCatalog.find((f) => f.code === fabricCode) || null : null;
    const fallback = fabricCode ? null : inp.fabricsCatalog.find((f) => (f.forCategories || []).includes(sku.category)) || null;
    const fabric = chosen || fallback;
    const needsFabric = (sku.mainFabricUsage || 0) > 0;
    const fPrice = materialPrice(fabric, inp.usdRate);
    const fabricMissing = needsFabric && inp.fabricsCatalog.length > 0 && fPrice == null;
    const fabricCost = needsFabric && fPrice != null ? round2(sku.mainFabricUsage * fPrice) : 0;
    const trim = resolveTrim(sku, fabric, inp.trimCatalog, inp.trimCode);
    const tPrice = materialPrice(trim, inp.usdRate);
    const trimCost = trim && tPrice != null ? round2((sku.trimUsage || 0) * tPrice) : 0;
    const sewing = sku.sewingPrice || 0;
    const extraMaterials = sku.extraMaterials || 0;
    const extras = sumExtras(chargeableExtras(sku, inp.extras), inp.extrasCatalog);
    const mult = sku.priceMultiplier ?? 1;
    const base = round2((fabricCost + trimCost + sewing + extraMaterials + extras) * mult);
    return {
      fabric: fabricCost,
      trim: trimCost,
      sewing,
      extraMaterials,
      extras,
      base,
      fabricCode: fabric?.code ?? null,
      trimCode: trim?.code ?? null,
      fabricMissing
    };
  }
  function sumExtras(codes, catalog) {
    if (!catalog) return 0;
    return codes.reduce((s, c) => s + (catalog.find((e) => e.code === c)?.price || 0), 0);
  }
  function overheadOf(P) {
    return typeof P.overhead === "number" ? P.overhead : DEFAULT_OVERHEAD;
  }
  function markupGroupFor(P, category, sku) {
    return sku?.markupGroup || (P.markupGroupOf || MARKUP_GROUP_OF)[category] || "A";
  }
  function markupFor(P, qty, category, sku) {
    const tiers = P.markupTiers && P.markupGroups ? P.markupTiers : MARKUP_TIERS;
    const groups = { ...MARKUP_GROUPS, ...P.markupGroups || {} };
    const row = groups[markupGroupFor(P, category, sku)];
    let idx = 0;
    for (let i = tiers.length - 1; i >= 0; i--) {
      if (qty >= tiers[i]) {
        idx = i;
        break;
      }
    }
    return row[idx] ?? row[row.length - 1] ?? 0;
  }
  function urgentRate(P, days, legacyUrgent = false) {
    const table = { ...URGENT_BY_DAYS, ...P.urgentByDays || {} };
    const d = days && days > 0 ? days : legacyUrgent ? 5 : 0;
    if (!d) return 0;
    return table[String(d)] ?? 0;
  }
  function garmentSellPrice(P, base, markup, urgent, withOverhead = true) {
    const oh = withOverhead ? overheadOf(P) : 0;
    return round2(base * (1 + oh) * (1 + markup) * (1 + urgent));
  }
  function round2(v) {
    return Math.round(Number((v * 100).toFixed(6))) / 100;
  }

  // src/utils/printRules.ts
  var SCREEN_FX_MULT = {
    none: 1,
    stone: 2,
    puff: 1.5,
    metallic: 1.2,
    fluor: 1.2,
    discharge: 1.35
  };
  function screenTextileRate(colored, futer, isColored, isFuter) {
    return Math.max(isColored ? colored : 0, isFuter ? futer : 0);
  }
  var EMB_MODE_LABELS = {
    cut: "На крое и полотне",
    garment: "На готовом изделии",
    patch: "Шевроны (нашивки)"
  };
  var EMB_TIERS = [50, 100, 500, 1e3];
  var EMB_RATES = {
    cut: [15, 11, 7, 5],
    garment: [21, 16, 11, 8],
    patch: [21, 16, 11, 8]
  };
  var EMB_SURCHARGES = { urgent: 0.5, metallic: 0.35, puff: 0.4 };
  function embroideryPrice(P, inp) {
    const perCm2 = P.embStitchesPerCm2 || 300;
    const area = inp.width_mm / 10 * (inp.height_mm / 10);
    const stitches = Math.round(area * perCm2 * (inp.fill ?? 1));
    const mode = inp.mode || "cut";
    const tiers = P.embTiers || EMB_TIERS;
    const rates = { ...EMB_RATES, ...P.embRates || {} }[mode];
    let idx = 0;
    for (let i = tiers.length - 1; i >= 0; i--) {
      if (inp.qty >= tiers[i]) {
        idx = i;
        break;
      }
    }
    const rate = rates[idx] ?? rates[0];
    const table = { ...EMB_SURCHARGES, ...P.embSurcharges || {} };
    const surcharge = [...new Set(inp.extras || [])].reduce((s, k) => s + (table[k] || 0), 0);
    const raw = stitches / 1e3 * rate * (1 + surcharge);
    const min = P.embMinByMode?.[mode] || 0;
    return {
      stitches,
      rate,
      surcharge,
      unit: Math.round(Math.max(raw, min) * 100) / 100,
      belowMin: inp.qty < tiers[0]
    };
  }
  var DTF_STEPS = [
    [0, 1500],
    [11, 1400],
    [21, 1300],
    [31, 1200],
    [41, 1100],
    [51, 900],
    [101, 800]
  ];
  function dtfRate(P, meters) {
    const steps = P.dtfSteps || DTF_STEPS;
    let rate = steps[0][1];
    for (const [from, price] of steps) if (meters >= from) rate = price;
    return rate;
  }
  function dtfLayout(P, width_mm, height_mm, qty) {
    const film = P.dtfFilmWidth || 550;
    const pad = P.dtfPad ?? 10;
    const transfer = P.dtfTransferPrice ?? 50;
    const n = Math.max(1, Math.floor(qty) || 1);
    const variants = [];
    for (const [w, h] of [[width_mm, height_mm], [height_mm, width_mm]]) {
      const cw = w + pad;
      const rowMm = h + pad;
      const cols = Math.floor(film / cw);
      if (cols < 1 || rowMm <= 0) continue;
      const perMeter = cols * Math.floor(1e3 / rowMm);
      const rows = Math.ceil(n / cols);
      const meters = Math.round(rows * rowMm) / 1e3;
      const billedMeters = perMeter > 0 ? Math.ceil(n / perMeter) : Math.ceil(meters);
      const ratePerM = dtfRate(P, meters);
      const total = billedMeters * ratePerM + n * transfer;
      variants.push({ cols, rowMm, perMeter, meters, billedMeters, ratePerM, transfer, total, unit: Math.round(total / n * 100) / 100 });
    }
    if (variants.length === 0) return null;
    return variants.reduce((a, b) => b.total < a.total ? b : a);
  }
  var DTG_SIZES = [
    { key: "A6", label: "А6 (10×15 см)", w: 100, h: 150 },
    { key: "A5", label: "А5 (15×20 см)", w: 150, h: 200 },
    { key: "A4", label: "А4 (20×30 см)", w: 200, h: 300 },
    { key: "A3", label: "А3 (30×41 см)", w: 300, h: 410 },
    { key: "40x45", label: "40×45 см", w: 400, h: 450 }
  ];
  var DTG_TIERS = [1, 10, 20, 35, 50, 100];
  var DTG_TABLE = {
    A6: { white: [350, 320, 300, 250, 200, 150], color: [450, 420, 400, 350, 300, 200] },
    A5: { white: [450, 420, 400, 350, 300, 200], color: [575, 550, 500, 450, 400, 300] },
    A4: { white: [575, 550, 500, 450, 400, 300], color: [750, 700, 650, 600, 500, 400] },
    A3: { white: [750, 700, 650, 600, 500, 400], color: [850, 800, 750, 700, 600, 500] },
    "40x45": { white: [850, 800, 750, 700, 600, 500], color: [1050, 1e3, 900, 800, 700, 600] }
  };
  var DTG_PLACEMENT_MULT = { standard: 1, pocket: 1.2, zipper: 1.2 };
  var DTG_FMT_ALIAS = { "A3+": "40x45", Max: "40x45" };
  function dtgSizeKey(fmt) {
    const f = fmt || "A4";
    return DTG_FMT_ALIAS[f] || f;
  }
  function dtgFitSize(width_mm, height_mm) {
    if (!width_mm || !height_mm) return null;
    const [a, b] = [Math.min(width_mm, height_mm), Math.max(width_mm, height_mm)];
    for (const s of DTG_SIZES) {
      if (a <= Math.min(s.w, s.h) && b <= Math.max(s.w, s.h)) return s.key;
    }
    return null;
  }
  function dtgPrice(P, sizeKey, textile, qty, placement = "standard") {
    const table = { ...DTG_TABLE, ...P.dtgTable || {} };
    const row = table[dtgSizeKey(sizeKey)] || table.A4;
    const prices = textile === "color" ? row.color : row.white;
    const tiers = P.dtgTiers || DTG_TIERS;
    let idx = 0;
    for (let i = tiers.length - 1; i >= 0; i--) {
      if (qty >= tiers[i]) {
        idx = i;
        break;
      }
    }
    const mult = { ...DTG_PLACEMENT_MULT, ...P.dtgPlacementMult || {} }[placement] ?? 1;
    return Math.round((prices[idx] ?? prices[0]) * mult * 100) / 100;
  }

  // src/data/prices.js
  var PRICES = {
    // Базовые цены по типам изделий
    type: {
      tee: 480,
      longsleeve: 620,
      tank: 350,
      hoodie: 1200,
      sweat: 900,
      "zip-hoodie": 1400,
      "half-zip": 1100,
      pants: 1e3,
      shorts: 750,
      shopper: 350,
      basecap: 600,
      "dad-cap": 650,
      "5panel": 550,
      socks: 280
    },
    // Надбавки по тканям (сверх базовой цены изделия)
    fabric: {
      "kulirnaya": 0,
      "dvunitka": 80,
      "interlock": 120,
      "futher-350-nachers": 0,
      "futher-350-petlya": 0,
      "futher-370-nachers": 30,
      "futher-370-petlya": 30,
      "futher-470-petlya": 80
    },
    tech: { screen: 0, flex: 0, dtg: 280, embroidery: 350, dtf: 180 },
    // ═══ SCREEN MATRIX ═══
    // screenMatrix[format][colors][qtyTier] = price per unit
    // Тиражные пороги: 50, 100, 300, 500, 700, 1000
    screenTiers: [50, 100, 300, 500, 700, 1e3],
    screenFormats: ["A4", "A3", "A3+", "Max"],
    screenMaxColors: 8,
    screenMatrix: {
      "A4": {
        1: [128, 115, 109, 103, 95, 90],
        2: [167, 150, 142, 133, 124, 117],
        3: [205, 185, 174, 164, 152, 144],
        4: [244, 219, 207, 195, 181, 171],
        5: [289, 260, 245, 231, 214, 203],
        6: [333, 300, 283, 267, 247, 235],
        7: [378, 341, 322, 303, 280, 266],
        8: [423, 381, 360, 339, 314, 298]
      },
      "A3": {
        1: [141, 127, 120, 113, 105, 99],
        2: [183, 165, 156, 147, 136, 129],
        3: [226, 203, 192, 181, 167, 159],
        4: [268, 241, 228, 214, 199, 189],
        5: [329, 296, 280, 263, 235, 223],
        6: [380, 342, 323, 304, 272, 258],
        7: [432, 388, 367, 345, 308, 293],
        8: [483, 435, 410, 386, 345, 328]
      },
      "A3+": {
        1: [172, 155, 147, 138, 115, 109],
        2: [224, 202, 191, 179, 149, 142],
        3: [276, 248, 234, 221, 184, 175],
        4: [328, 295, 278, 262, 218, 207],
        5: [388, 349, 330, 310, 259, 246],
        6: [448, 403, 381, 359, 299, 284],
        7: [509, 458, 432, 407, 339, 322],
        8: [569, 512, 484, 455, 379, 360]
      },
      "Max": {
        1: [212, 190, 180, 169, 132, 126],
        2: [275, 247, 234, 220, 172, 163],
        3: [338, 305, 288, 271, 212, 201],
        4: [402, 362, 342, 321, 251, 239],
        5: [476, 428, 405, 381, 297, 283],
        6: [550, 495, 467, 440, 344, 327],
        7: [624, 562, 530, 499, 390, 370],
        8: [698, 628, 593, 558, 436, 414]
      }
    },
    screenColoredMult: 1.3,
    screenFutherMult: 1.5,
    // Коэффициенты эффектов (правка 13.10, п. 7); надбавки «цветной» и «футер»
    // не складываются — берётся большая, затем эффект
    screenFxStoneMult: 2,
    screenFxPuffMult: 1.5,
    screenFxMetallicMult: 1.2,
    screenFxFluorMult: 1.2,
    screenFxDischargeMult: 1.35,
    screenFxOptions: ["none", "stone", "puff", "metallic", "fluor", "discharge"],
    // DTG: таблица «размер × текстиль × тираж» (13.10, п. 9); старые поля — для истории
    dtgTiers: DTG_TIERS,
    dtgTable: DTG_TABLE,
    dtgPlacementMult: DTG_PLACEMENT_MULT,
    dtgFormatAdd: { "A6": 0, "A5": 30, "A4": 60, "A3": 120, "A3+": 180 },
    dtgWhiteUnder: 60,
    // Вышивка: ₽ за 1000 стежков по способу и тиражу, надбавки суммируются (13.10, п. 7)
    embStitchesPerCm2: 300,
    embTiers: EMB_TIERS,
    embRates: EMB_RATES,
    embSurcharges: EMB_SURCHARGES,
    // Минимум за нанесение по способу — владелец согласует и впишет (13.10: «пока без минимума»)
    embMinByMode: { cut: 0, garment: 0, patch: 0 },
    embPricePerThousand: 14,
    embMetallicMult: 1.2,
    embPuffMult: 1.5,
    embMinPrice: 0,
    embAreaAdd: { s: 0, m: 80, l: 180 },
    embColorAdd: 20,
    // DTF: ступени ₽/м по непрерывному метражу, к оплате — целые метры (13.10, п. 8)
    dtfSteps: DTF_STEPS,
    dtfPricePerMeter: 1500,
    dtfTransferPrice: 50,
    dtfFilmWidth: 550,
    dtfPad: 10,
    dtfGap: 10,
    dtfFormatAdd: { "A6": 0, "A5": 20, "A4": 50, "A3": 100, "A3+": 160 },
    label: 30,
    pack: 0,
    packOptions: [
      { key: "none", name: "Без упаковки", price: 0 },
      { key: "bopp", name: "БОПП пакет", price: 20 },
      { key: "zip", name: "ЗИП пакет", price: 40 }
    ],
    // Прежний флажок «срочно» без дней = 5 дней (+15 %); urgentMult больше не читается
    urgentMult: 0.15,
    // Срочность пошива: сокращение срока, дней → надбавка; только к изделию, не к нанесениям
    urgentByDays: URGENT_BY_DAYS,
    // Курс: рублёвые цены не пересчитываются; $ — только у старых карточек без priceRub
    usdRate: 92.7,
    // Накладные расходы на себестоимость изделия (13.10, п. 1)
    overhead: DEFAULT_OVERHEAD,
    fit: { regular: 0, free: 50, oversize: 100 },
    // Наценка по группе изделия и тиражу (13.10, п. 6). Группа А — футболки,
    // лонгсливы, свитшоты, худи, зипы, халф-зипы, олимпийки, бомберы; Б — поло,
    // регбийки, штаны, шорты; В — шопперы
    markupTiers: MARKUP_TIERS,
    markupGroups: MARKUP_GROUPS,
    markupGroupOf: MARKUP_GROUP_OF,
    // Прежняя наценка по категории — не читается, пока есть markupGroups
    markupTiersLegacy: [1, 25, 50, 100, 200, 300, 500, 1e3],
    markupByType: {
      tshirts: [0.75, 0.75, 0.7, 0.65, 0.55, 0.5, 0.45, 0.4],
      longsleeves: [0.75, 0.75, 0.7, 0.65, 0.55, 0.5, 0.45, 0.4],
      sweatshirts: [0.75, 0.7, 0.65, 0.6, 0.55, 0.5, 0.45, 0.4],
      halfzips: [0.75, 0.7, 0.65, 0.6, 0.55, 0.5, 0.45, 0.4],
      hoodies: [0.75, 0.7, 0.65, 0.6, 0.55, 0.5, 0.45, 0.4],
      ziphoodies: [0.75, 0.7, 0.65, 0.6, 0.55, 0.5, 0.45, 0.4],
      polo: [0.75, 0.75, 0.7, 0.65, 0.55, 0.5, 0.45, 0.4],
      bombers: [0.75, 0.7, 0.65, 0.6, 0.55, 0.5, 0.45, 0.4],
      pants: [0.75, 0.7, 0.65, 0.6, 0.55, 0.5, 0.45, 0.4],
      shorts: [0.75, 0.7, 0.65, 0.6, 0.55, 0.5, 0.45, 0.4],
      accessories: [0.75, 0.75, 0.7, 0.65, 0.55, 0.5, 0.45, 0.4]
    },
    markupDefault: [0.75, 0.7, 0.65, 0.6, 0.55, 0.5, 0.45, 0.4]
  };
  var FLEX_MATRIX = {
    "A6": { 1: [450, 159, 141, 128], 2: [450, 206, 177, 148], 3: [450, 238, 203, 188] },
    "A5": { 1: [600, 238, 203, 172], 2: [600, 285, 244, 204], 3: [600, 316, 270, 227] },
    "A4": { 1: [750, 316, 270, 227], 2: [750, 405, 345, 291], 3: [750, 475, 405, 341] },
    "A3": { 1: [850, 423, 352, 296], 2: [850, 519, 443, 374], 3: [850, 632, 540, 454] }
  };

  // src/utils/pricingCore.ts
  var SCREEN_QTY_TIERS = [50, 100, 300, 500, 700, 1e3];
  var SCREEN_MAX_COLORS = 8;
  var SMALL_SHEETS = ["A5", "A6"];
  var SCREEN_TEXTILE_MULT = 1.3;
  var SCREEN_FUTHER_MULT = 1.5;
  var isFutherFabric = (code) => /futher/i.test(code || "");
  var SCREEN_FX_DEFAULTS = SCREEN_FX_MULT;
  var SCREEN_FX = [
    { key: "none", label: "Нет", mult: 1 },
    { key: "stone", label: "К. база", mult: 2 },
    { key: "puff", label: "PUFF", mult: 1.5 },
    { key: "metallic", label: "Металлик", mult: 1.2 },
    { key: "fluor", label: "Флюр", mult: 1.2 },
    { key: "discharge", label: "Вытравка", mult: 1.35 }
  ];
  var SCREEN_FX_PRICE_KEYS = {
    stone: "screenFxStoneMult",
    puff: "screenFxPuffMult",
    metallic: "screenFxMetallicMult",
    fluor: "screenFxFluorMult",
    discharge: "screenFxDischargeMult"
  };
  function getScreenFxMult(P, fxKey) {
    if (!fxKey || fxKey === "none") return 1;
    return P[SCREEN_FX_PRICE_KEYS[fxKey]] ?? SCREEN_FX_DEFAULTS[fxKey] ?? 1;
  }
  function screenPrice(P, fmt, colors, qty, textile, fabric, fx) {
    const base = screenLookup(P, fmt, colors, qty);
    const colored = (P.screenColoredMult || SCREEN_TEXTILE_MULT) - 1;
    const futer = (P.screenFutherMult || SCREEN_FUTHER_MULT) - 1;
    const rate = screenTextileRate(colored, futer, textile === "color", isFutherFabric(fabric));
    return Math.round(base * (1 + rate) * getScreenFxMult(P, fx));
  }
  var FLEX_QTY_TIERS = [1, 20, 35, 50];
  var FLEX_MAX_COLORS = 3;
  var FLEX_SINGLE_PRICE = { "A6": 450, "A5": 600, "A4": 750, "A3": 850 };
  var FMT_SIZES = {
    "A6": { w: 105, h: 148 },
    "A5": { w: 148, h: 210 },
    "A4": { w: 210, h: 297 },
    "A3": { w: 297, h: 420 },
    "A3+": { w: 329, h: 483 }
  };
  function screenLookup(P, format, colors, qty) {
    const fmt = P.screenMatrix?.[format] ?? (SMALL_SHEETS.includes(format) ? P.screenMatrix?.A4 : void 0);
    if (!fmt) return 0;
    const c = Math.max(1, Math.min(SCREEN_MAX_COLORS, colors));
    const row = fmt[c];
    if (!row) return 0;
    const tiers = Array.isArray(P.screenTiers) && P.screenTiers.length === row.length ? P.screenTiers : SCREEN_QTY_TIERS;
    let tierIdx = 0;
    for (let i = tiers.length - 1; i >= 0; i--) {
      if (qty >= tiers[i]) {
        tierIdx = i;
        break;
      }
    }
    return row[tierIdx] || row[0];
  }
  function flexLookup(P, format, colors, qty) {
    const matrix = P.flexMatrix || FLEX_MATRIX;
    const fmt = matrix[format];
    if (!fmt) return 0;
    const c = Math.max(1, Math.min(FLEX_MAX_COLORS, colors));
    if (qty < 20) return FLEX_SINGLE_PRICE[format] || fmt[1][0];
    const row = fmt[c];
    if (!row) return 0;
    let tierIdx = 0;
    for (let i = FLEX_QTY_TIERS.length - 1; i >= 0; i--) {
      if (qty >= FLEX_QTY_TIERS[i]) {
        tierIdx = i;
        break;
      }
    }
    return row[tierIdx] || row[0];
  }
  function calcZonePriceDirect(P, tech, params, qty, fabric) {
    if (tech === "screen") {
      const fmt = params.fmt || params.size || "A4";
      const col = parseInt(String(params.col || params.colors)) || 1;
      const textile = params.textile || "white";
      const fx = params.fx || "none";
      return screenPrice(P, fmt, col, qty, textile, fabric, fx);
    }
    if (tech === "flex") {
      const fmt = params.fmt || params.size || "A4";
      const col = parseInt(String(params.col || params.colors)) || 1;
      return flexLookup(P, fmt, col, qty);
    }
    if (tech === "dtg") {
      const fmt = params.fmt || params.size || "A4";
      const textile = params.textile || "white";
      return dtgPrice(P, fmt, textile, qty, params.placement || "standard");
    }
    if (tech === "embroidery") {
      const extras = [...params.extras || [], ...params.extra ? [params.extra] : []];
      return embroideryPrice(P, {
        width_mm: params.width_mm || 50,
        height_mm: params.height_mm || 50,
        fill: params.fill ?? 1,
        mode: params.mode,
        extras,
        qty
      }).unit;
    }
    if (tech === "dtf") {
      const width_mm = params.width_mm || FMT_SIZES[params.fmt || params.size || "A4"]?.w || 210;
      const height_mm = params.height_mm || FMT_SIZES[params.fmt || params.size || "A4"]?.h || 297;
      const layout = dtfLayout(dtfPrices(P), width_mm, height_mm, qty);
      return layout ? layout.unit : 0;
    }
    return 0;
  }
  function dtfPrices(P) {
    return {
      dtfSteps: P.dtfSteps,
      dtfTransferPrice: P.dtfTransferPrice ?? 50,
      dtfFilmWidth: P.dtfFilmWidth || 550,
      dtfPad: P.dtfPad ?? P.dtfGap ?? 10
    };
  }
  function getSkuEstPrice(sku, fabricCode, fabricsCatalog, trimCatalog, usdRate) {
    return skuCost(sku, { fabricCode, fabricsCatalog, trimCatalog, usdRate }).base;
  }
  function getSkuFromPrice(P, sku, fabricCode, fabricsCatalog, trimCatalog, usdRate) {
    const base = getSkuEstPrice(sku, fabricCode, fabricsCatalog, trimCatalog, usdRate);
    const markup = markupFor(P, Number.MAX_SAFE_INTEGER, sku.category, sku);
    return Math.round(garmentSellPrice(P, base, markup, 0));
  }
  var CARE_LABEL_BASE = 10;
  var CARE_LOGO_DELTA = { "my-logo": 20, "no-logo": 0, standard: 0 };
  var MAIN_LABEL_PRICE = { standard: 30, custom: 45 };
  var MAIN_LABEL_MATERIAL_DELTA = { woven: 0, polyester: -5, canvas: 10 };
  var HANG_TAG_PRICE = { standard: 15, custom: 25 };
  function careLabelPrice(logoOption) {
    return CARE_LABEL_BASE + (CARE_LOGO_DELTA[logoOption ?? ""] || 0);
  }
  function mainLabelPrice(option, material) {
    if (option === "none" || option === "send-own") return 0;
    return (MAIN_LABEL_PRICE[option ?? ""] || 0) + (MAIN_LABEL_MATERIAL_DELTA[material ?? ""] || 0);
  }
  function hangTagPrice(option) {
    return HANG_TAG_PRICE[option ?? ""] || 0;
  }
  function packPrice(P, packType) {
    const opt = (P.packOptions || []).find((o) => o.key === packType);
    return opt ? opt.price : 0;
  }
  function getMarkup(P, qty, category, sku) {
    return markupFor(P, qty, category, sku);
  }
  function calcExtrasCost(extras, catalog) {
    if (!extras || !catalog) return 0;
    return extras.reduce((sum, code) => {
      const ex = catalog.find((e) => e.code === code);
      return sum + (ex ? ex.price : 0);
    }, 0);
  }

  // src/utils/quoteRules.ts
  var UNIT_PRICE_STEP = 5;
  function ceilToStep(v, step) {
    return step > 0 ? Math.ceil(v / step) * step : Math.round(v);
  }
  var SCREEN_MIN_QTY = 50;

  // src/orderstudio/model/factory.ts
  var key = () => crypto.randomUUID();
  function newSalesPrint(patch = {}) {
    return {
      key: key(),
      method: "silkscreen",
      zone: "",
      zone_id: null,
      sizes: [],
      width_mm: null,
      height_mm: null,
      offset_note: "",
      pantone: [],
      special: "",
      garment_kind: "",
      on: "finished",
      comment: "",
      colors: 1,
      textile: "white",
      fill: 1,
      artwork_url: "",
      applied_at: null,
      layout: null,
      artwork_path: "",
      offset_mm: null,
      offset_from: "",
      offset_dir: "",
      effects: [],
      contractor: "",
      contractor_days: null,
      ...patch
    };
  }
  function newSalesLabel(patch = {}) {
    return {
      key: key(),
      label_type: "",
      place: "",
      size: "",
      comment: "",
      variant_id: "",
      blank: false,
      preview_paths: [],
      attach_scheme: "",
      attach_image_path: "",
      ...patch
    };
  }
  function newSalesItem(patch = {}) {
    return {
      key: key(),
      kind: "sku",
      sku_code: "",
      sku_card_id: "",
      product_type: "",
      fit: "",
      fabric_code: "",
      client_fabric: false,
      main_fabric: "",
      color_supplier: "",
      trim_material: "",
      cutting_note: "",
      sewing_note: "",
      labels_note: "",
      packaging: "inherit",
      packaging_size: "",
      sticker_place: "",
      marking_place: "",
      packaging_note: "",
      packaging_width_mm: null,
      packaging_height_mm: null,
      size_grid: { sizes: [], rows: [] },
      prints: [],
      labels: [],
      extras: [],
      blank_source: null,
      blank_price: null,
      brief: "",
      manual_unit_price: null,
      supplier: "",
      model_description: "",
      extra_processing_note: "",
      client_pattern: "",
      part_colors: {},
      tz_comment: "",
      tz_pdf_path: "",
      flat_id: "",
      ...patch
    };
  }
  function gridQty(grid, only = []) {
    const active = grid?.sizes ?? [];
    const sizes = only.length > 0 ? active.filter((s) => only.includes(s)) : active;
    return (grid?.rows ?? []).reduce(
      (sum, row) => sum + sizes.reduce((s, sz) => s + (Number(row.sizes?.[sz]) || 0), 0),
      0
    );
  }

  // src/orderstudio/catalog/labels.ts
  var DEFAULT_VARIANT = "standard";
  function parseLabelVariant(variantId) {
    const [variant = "", material = ""] = String(variantId || "").split(":");
    return { variant, material };
  }
  function joinLabelVariant(variant, material) {
    return [variant, material].filter(Boolean).join(":");
  }
  function findLabelKind(lib, type) {
    return lib?.kinds?.find((k) => k.type === type);
  }
  function shownVariantId(kind, variant) {
    if (variant) return variant;
    if (!kind || kind.variants.length === 0) return "";
    if (kind.variants.some((v) => v.id === DEFAULT_VARIANT)) return DEFAULT_VARIANT;
    return (kind.variants.find((v) => v.active) ?? kind.variants[0]).id;
  }
  function libraryLabelPrice(lib, label) {
    const kind = findLabelKind(lib, label.label_type);
    if (!kind) return null;
    if (kind.variants.length === 0) return 0;
    const { variant, material } = parseLabelVariant(label.variant_id);
    const v = kind.variants.find((x) => x.id === shownVariantId(kind, variant));
    if (!v) return null;
    const m = v.withMaterial ? kind.materials.find((x) => x.key === material) : void 0;
    return Math.max(0, v.price + (m ? m.priceDelta : 0));
  }

  // src/orderstudio/model/packaging.ts
  function itemPackaging(item, orderPackaging) {
    return !item.packaging || item.packaging === "inherit" ? orderPackaging || "none" : item.packaging;
  }

  // src/orderstudio/catalog/tzRows.ts
  var TZ_MATRIX_ROWS = ["front", "front_l", "front_r", "back", "sleeve_l", "sleeve_r", "hood_l", "hood_r", "pocket"];
  var TZ_ROW_CODES = [...TZ_MATRIX_ROWS, "other"];
  var DEFAULT_TZ_ROW_BY_ZONE = {
    front: "front",
    back: "back",
    "sleeve-l": "sleeve_l",
    "sleeve-r": "sleeve_r",
    pocket: "pocket",
    hood: "other",
    "side-a": "other",
    "side-b": "other",
    "leg-l": "other",
    "leg-r": "other",
    "pants-front": "other",
    "pants-back": "other"
  };
  var CODES = new Set(TZ_ROW_CODES);
  function asTzRow(v) {
    return typeof v === "string" && CODES.has(v) ? v : null;
  }
  function tzRowOfZone(zone) {
    if (!zone) return "other";
    return asTzRow(zone.tz_row) ?? DEFAULT_TZ_ROW_BY_ZONE[zone.id] ?? "other";
  }
  var norm = (s) => (s ?? "").trim().toLowerCase();
  function zoneOfPrint(print, zones) {
    if (print.zone_id) return zones.find((z) => z.id === print.zone_id) ?? { id: print.zone_id };
    const key2 = norm(print.zone);
    return key2 ? zones.find((z) => norm(z.name) === key2) : void 0;
  }

  // src/orderstudio/pricing/priceOrder.ts
  var DEFAULT_PRICE_RULES = { roundTo: UNIT_PRICE_STEP, prepFees: {}, minMarginPct: null };
  var SHEET_FORMATS = ["A6", "A5", "A4", "A3"];
  function fitFormat(width, height) {
    if (!width || !height) return { fmt: "A4", issue: "print_no_size" };
    const [a, b] = [Math.min(width, height), Math.max(width, height)];
    for (const f of SHEET_FORMATS) {
      const { w, h } = FMT_SIZES[f];
      if (a <= w && b <= h) return { fmt: f };
    }
    return { fmt: "A3", issue: "print_oversize" };
  }
  function screenFormat(width, height) {
    const sheet = fitFormat(width, height);
    if (sheet.issue !== "print_oversize") return sheet;
    const [a, b] = [Math.min(width, height), Math.max(width, height)];
    const plus = FMT_SIZES["A3+"];
    return a <= plus.w && b <= plus.h ? { fmt: "A3+" } : { fmt: "Max" };
  }
  function embroideryExtras(special) {
    return (special || "").split("+").filter((x) => x === "metallic" || x === "puff");
  }
  function isPocketPrint(print, zones = []) {
    if (print.zone_id) return tzRowOfZone(zoneOfPrint(print, zones ?? [])) === "pocket";
    return /карман|pocket/i.test(print.zone || "");
  }
  function printUnitPrice(P, print, qty, fabricCode, embMode = "cut", zones = []) {
    const { fmt, issue } = fitFormat(print.width_mm, print.height_mm);
    const w = print.width_mm ?? void 0;
    const h = print.height_mm ?? void 0;
    switch (print.method) {
      case "silkscreen": {
        const sf = screenFormat(print.width_mm, print.height_mm);
        const unit = calcZonePriceDirect(P, "screen", { fmt: sf.fmt, col: print.colors, textile: print.textile, fx: print.special || "none" }, qty, fabricCode);
        return { unit, issue: sf.issue, ...w && h ? { tech: { kind: "screen", fmt: sf.fmt } } : {} };
      }
      case "heat_transfer":
        return {
          unit: calcZonePriceDirect(P, "flex", { fmt, col: print.colors }, qty),
          issue,
          ...w && h ? { tech: { kind: "flex", fmt } } : {}
        };
      case "dtg": {
        const size = w && h ? dtgFitSize(w, h) : "A4";
        const placement = isPocketPrint(print, zones) ? "pocket" : "standard";
        return {
          unit: calcZonePriceDirect(P, "dtg", { fmt: size || "40x45", textile: print.textile, placement }, qty),
          issue: !w || !h ? "print_no_size" : size ? void 0 : "print_oversize",
          ...w && h && size ? { tech: { kind: "dtg", size } } : {}
        };
      }
      case "embroidery": {
        const extras = embroideryExtras(print.special);
        return {
          unit: calcZonePriceDirect(P, "embroidery", { width_mm: w, height_mm: h, fill: print.fill, extras, mode: embMode }, qty),
          issue: !w || !h ? "print_no_size" : qty < (P.embTiers?.[0] ?? EMB_TIERS[0]) ? "emb_low_qty" : void 0,
          // Стежки — той же функцией, что цена (`calcZonePriceDirect` → `embroideryPrice`)
          ...w && h ? { tech: { kind: "emb", stitches: embroideryPrice(P, { width_mm: w, height_mm: h, fill: print.fill ?? 1, extras, mode: embMode, qty }).stitches } } : {}
        };
      }
      case "dtf": {
        if (!w || !h) return { unit: calcZonePriceDirect(P, "dtf", {}, qty), issue: "print_no_size" };
        const layout = dtfLayout(dtfPrices(P), w, h, qty);
        return layout ? { unit: layout.unit, tech: { kind: "dtf", perMeter: layout.perMeter, cols: layout.cols } } : { unit: null, issue: "print_too_big" };
      }
      default:
        return { unit: null, issue: "method_unpriced" };
    }
  }
  function garmentCost(item, cat) {
    switch (item.kind) {
      case "sku": {
        const sku = cat.skuCatalog.find((s) => s.code === item.sku_code);
        if (!sku) return { cost: 0, extras: 0, category: "tshirts", sku: null, issue: "sku_not_found" };
        const fabrics = item.client_fabric ? [] : cat.fabricsCatalog;
        const c = skuCost(sku, {
          fabricCode: item.fabric_code || null,
          fabricsCatalog: fabrics,
          trimCatalog: cat.trimCatalog,
          usdRate: cat.usdRate,
          extras: item.extras,
          extrasCatalog: cat.extrasCatalog
        });
        const mult = sku.priceMultiplier ?? 1;
        const extras = round2(c.extras * mult);
        return {
          cost: round2(c.base - extras),
          extras,
          category: sku.category,
          sku,
          issue: c.fabricMissing ? "fabric_not_found" : void 0
        };
      }
      case "blank":
        return { cost: item.blank_price ?? 0, extras: calcExtrasCost(item.extras, cat.extrasCatalog), category: "blank", sku: null };
      case "customer":
        return { cost: 0, extras: calcExtrasCost(item.extras, cat.extrasCatalog), category: "customer", sku: null };
      default:
        return { cost: 0, extras: 0, category: "dev", sku: null, issue: "kind_unpriced" };
    }
  }
  function salesLabelPrice(label, library) {
    return libraryLabelPrice(library, label) ?? legacyLabelPrice(label);
  }
  function legacyLabelPrice(label) {
    const [variant, material] = (label.variant_id || "").split(":");
    switch (label.label_type) {
      case "composition":
        return careLabelPrice(variant || "standard");
      case "brand":
        return mainLabelPrice(variant || "standard", material);
      case "hangtag":
        return hangTagPrice(variant || "standard");
      default:
        return 0;
    }
  }
  function priceItem(item, P, cat, rules, urgentDays, orderPackaging = "none") {
    const issues = [];
    const qty = gridQty(item.size_grid);
    if (qty === 0) issues.push("no_qty");
    const g = garmentCost(item, cat);
    if (g.issue) issues.push(g.issue);
    const days = typeof urgentDays === "boolean" ? urgentDays ? 5 : 0 : urgentDays;
    const sewn = item.kind === "sku";
    const markup = item.kind === "customer" ? 0 : getMarkup(P, qty || 1, g.category, g.sku);
    const garment = garmentSellPrice(P, g.cost + g.extras, markup, sewn ? urgentRate(P, days) : 0, sewn);
    const prints = [];
    let printsPerUnit = 0;
    let printsTotal = 0;
    for (const pr of item.prints) {
      const pq = gridQty(item.size_grid, pr.sizes);
      const mode = /шеврон|нашивк|patch/i.test(pr.garment_kind || "") ? "patch" : sewn && pr.on === "cut" ? "cut" : "garment";
      const { unit: unit2, issue, tech } = printUnitPrice(P, pr, pq || 1, item.client_fabric ? "" : item.fabric_code, mode, cat.zonesCatalog);
      if (issue && !issues.includes(issue)) issues.push(issue);
      if (pr.method === "silkscreen" && pq > 0 && pq < SCREEN_MIN_QTY && !issues.includes("screen_low_qty")) {
        issues.push("screen_low_qty");
      }
      const u = unit2 ?? 0;
      prints.push({ key: pr.key, method: pr.method, qty: pq, unit: u, ...tech ? { tech } : {} });
      printsTotal += u * pq;
    }
    if (qty > 0) printsPerUnit = printsTotal / qty;
    const labelsUnit = item.labels.reduce((sum, l) => sum + salesLabelPrice(l, cat.labelLibrary), 0);
    const packUnit = packPrice(P, itemPackaging(item, orderPackaging));
    const rawUnit = garment + printsPerUnit + labelsUnit + packUnit;
    const calcUnit = qty > 0 ? ceilToStep(rawUnit, rules.roundTo) : 0;
    const manual = item.manual_unit_price != null;
    const unit = manual ? item.manual_unit_price : calcUnit;
    const costTotal = Math.round((g.cost + g.extras + labelsUnit + packUnit) * qty + printsTotal);
    return {
      key: item.key,
      qty,
      cost_unit: g.cost,
      markup_pct: markup,
      prints,
      labels_unit: labelsUnit,
      pack_unit: packUnit,
      calc_unit: calcUnit,
      unit,
      total: Math.round(unit * qty),
      manual,
      cost_total: costTotal,
      issues
    };
  }

  // src/data/skuCatalog.js
  var SKU_CATEGORIES = [
    { id: "tshirts", name: "Футболки" },
    { id: "longsleeves", name: "Лонгсливы" },
    { id: "sweatshirts", name: "Свитшоты" },
    { id: "halfzips", name: "Халф-зипы" },
    { id: "hoodies", name: "Худи" },
    { id: "ziphoodies", name: "Зип-худи" },
    { id: "polo", name: "Поло / Регбийка / Олимпийка" },
    { id: "bombers", name: "Бомберы" },
    { id: "pants", name: "Штаны" },
    { id: "shorts", name: "Шорты" },
    { id: "accessories", name: "Аксессуары" }
  ];
  var SIZE_CHART_TEE = {
    headers: ["Размер", "Длина", "Ширина", "Рукав"],
    rows: [
      ["S", "68", "48", "19"],
      ["M", "72", "52", "20"],
      ["L", "74", "54", "21"],
      ["XL", "76", "56", "22"],
      ["2XL", "78", "58", "23"]
    ]
  };
  var SIZE_CHART_LONGSLEEVE = {
    headers: ["Размер", "Длина", "Ширина", "Рукав"],
    rows: [
      ["S", "68", "48", "60"],
      ["M", "72", "52", "62"],
      ["L", "74", "54", "63"],
      ["XL", "76", "56", "64"],
      ["2XL", "78", "58", "65"]
    ]
  };
  var SIZE_CHART_SWEAT = {
    headers: ["Размер", "Длина", "Ширина", "Рукав"],
    rows: [
      ["S", "66", "54", "60"],
      ["M", "69", "57", "62"],
      ["L", "72", "60", "63"],
      ["XL", "74", "63", "64"],
      ["2XL", "76", "66", "65"]
    ]
  };
  var SIZE_CHART_HOODIE = {
    headers: ["Размер", "Длина", "Ширина", "Рукав"],
    rows: [
      ["S", "67", "55", "60"],
      ["M", "70", "58", "62"],
      ["L", "73", "61", "63"],
      ["XL", "75", "64", "64"],
      ["2XL", "77", "67", "65"]
    ]
  };
  var SIZE_CHART_PANTS = {
    headers: ["Размер", "Длина", "Талия", "Бёдра"],
    rows: [
      ["S", "100", "68", "96"],
      ["M", "102", "74", "102"],
      ["L", "104", "80", "108"],
      ["XL", "106", "86", "114"],
      ["2XL", "108", "92", "120"]
    ]
  };
  var SIZE_CHART_SHORTS = {
    headers: ["Размер", "Длина", "Талия", "Бёдра"],
    rows: [
      ["S", "48", "68", "96"],
      ["M", "50", "74", "102"],
      ["L", "52", "80", "108"],
      ["XL", "54", "86", "114"],
      ["2XL", "56", "92", "120"]
    ]
  };
  var SIZE_CHART_POLO = {
    headers: ["Размер", "Длина", "Ширина", "Рукав"],
    rows: [
      ["S", "69", "49", "20"],
      ["M", "72", "52", "21"],
      ["L", "74", "55", "22"],
      ["XL", "76", "58", "23"],
      ["2XL", "78", "61", "24"]
    ]
  };
  var SIZE_CHART_BOMBER = {
    headers: ["Размер", "Длина", "Ширина", "Рукав"],
    rows: [
      ["S", "64", "54", "62"],
      ["M", "67", "57", "64"],
      ["L", "70", "60", "65"],
      ["XL", "72", "63", "66"],
      ["2XL", "74", "66", "67"]
    ]
  };
  var SKU_CATALOG_DEFAULT = [
    // ── ФУТБОЛКИ ──────────────────────────────────────────
    { code: "T-001", name: "Футболка Classic woman", category: "tshirts", fit: "classic", sewingPrice: 141, mainFabricUsage: 0.95, trimCode: "ribana-1x1", trimUsage: 0.15, mockupType: "tee", zones: ["front", "back", "sleeve-l", "sleeve-r"], description: "Классический женский крой, рибана 1×1 на вороте", sizeChart: SIZE_CHART_TEE },
    { code: "T-002", name: "Футболка Classic man", category: "tshirts", fit: "classic", sewingPrice: 141, mainFabricUsage: 0.9, trimCode: "ribana-1x1", trimUsage: 0.15, mockupType: "tee", zones: ["front", "back", "sleeve-l", "sleeve-r"], description: "Классический мужской крой, рибана 1×1 на вороте", sizeChart: SIZE_CHART_TEE },
    { code: "T-003", name: "Футболка Regular", category: "tshirts", fit: "regular", sewingPrice: 141, mainFabricUsage: 0.8, trimCode: "ribana-1x1", trimUsage: 0.02, mockupType: "tee", zones: ["front", "back", "sleeve-l", "sleeve-r"], description: "Прямой крой, рибана 1×1 на вороте", sizeChart: SIZE_CHART_TEE },
    { code: "T-004", name: "Футболка Free Fit", category: "tshirts", fit: "free", sewingPrice: 141, mainFabricUsage: 1, trimCode: "ribana-1x1", trimUsage: 0.02, mockupType: "tee", zones: ["front", "back", "sleeve-l", "sleeve-r"], description: "Свободный крой, рибана 1×1 на вороте", sizeChart: SIZE_CHART_TEE },
    { code: "T-005", name: "Футболка Oversize", category: "tshirts", fit: "oversize", sewingPrice: 143, mainFabricUsage: 1, trimCode: "ribana-1x1", trimUsage: 0.02, mockupType: "tee", zones: ["front", "back", "sleeve-l", "sleeve-r"], description: "Oversized крой, рибана 1×1 на вороте, спущенное плечо", sizeChart: SIZE_CHART_TEE },
    { code: "T-006", name: "Футболка Oversize Cropped", category: "tshirts", fit: "oversize", sewingPrice: 141, mainFabricUsage: 1, trimCode: "ribana-1x1", trimUsage: 0.02, mockupType: "tee", zones: ["front", "back", "sleeve-l", "sleeve-r"], description: "Укороченный oversized крой, рибана 1×1 на вороте", sizeChart: SIZE_CHART_TEE },
    // ── ЛОНГСЛИВЫ ─────────────────────────────────────────
    { code: "LS-001", name: "Лонгслив Classic woman", category: "longsleeves", fit: "classic", sewingPrice: 146, mainFabricUsage: 0.8, trimCode: "ribana-1x1", trimUsage: 0.02, mockupType: "longsleeve", zones: ["front", "back", "sleeve-l", "sleeve-r"], description: "Классический женский крой с длинным рукавом, манжеты рибана", sizeChart: SIZE_CHART_LONGSLEEVE },
    { code: "LS-002", name: "Лонгслив Regular", category: "longsleeves", fit: "regular", sewingPrice: 146, mainFabricUsage: 1.1, trimCode: "ribana-1x1", trimUsage: 0.02, mockupType: "longsleeve", zones: ["front", "back", "sleeve-l", "sleeve-r"], description: "Прямой крой с длинным рукавом, манжеты рибана", sizeChart: SIZE_CHART_LONGSLEEVE },
    { code: "LS-003", name: "Лонгслив Free Fit", category: "longsleeves", fit: "free", sewingPrice: 146, mainFabricUsage: 1.1, trimCode: "ribana-1x1", trimUsage: 0.02, mockupType: "longsleeve", zones: ["front", "back", "sleeve-l", "sleeve-r"], description: "Свободный крой с длинным рукавом, манжеты рибана", sizeChart: SIZE_CHART_LONGSLEEVE },
    { code: "LS-004", name: "Лонгслив Oversize", category: "longsleeves", fit: "oversize", sewingPrice: 146, mainFabricUsage: 1.2, trimCode: "ribana-1x1", trimUsage: 0.02, mockupType: "longsleeve", zones: ["front", "back", "sleeve-l", "sleeve-r"], description: "Oversized крой с длинным рукавом, спущенное плечо, манжеты рибана", sizeChart: SIZE_CHART_LONGSLEEVE },
    // ── СВИТШОТЫ ──────────────────────────────────────────
    { code: "SW-001", name: "Свитшот Classic", category: "sweatshirts", fit: "classic", sewingPrice: 156, mainFabricUsage: 1.2, trimCode: "kashkorse", trimUsage: 0.25, mockupType: "sweat", zones: ["front", "back", "sleeve-l", "sleeve-r"], description: "Классический крой, начёс, рибана на вороте и манжетах", sizeChart: SIZE_CHART_SWEAT },
    { code: "SW-002", name: "Свитшот Regular", category: "sweatshirts", fit: "regular", sewingPrice: 156, mainFabricUsage: 1.1, trimCode: "kashkorse", trimUsage: 0.25, mockupType: "sweat", zones: ["front", "back", "sleeve-l", "sleeve-r"], description: "Прямой крой, начёс, рибана на вороте и манжетах", sizeChart: SIZE_CHART_SWEAT },
    { code: "SW-003", name: "Свитшот Free Fit", category: "sweatshirts", fit: "free", sewingPrice: 156, mainFabricUsage: 1.1, trimCode: "kashkorse", trimUsage: 0.25, mockupType: "sweat", zones: ["front", "back", "sleeve-l", "sleeve-r"], description: "Свободный крой, начёс, рибана на вороте и манжетах", sizeChart: SIZE_CHART_SWEAT },
    { code: "SW-004", name: "Свитшот Oversize", category: "sweatshirts", fit: "oversize", sewingPrice: 156, mainFabricUsage: 1.2, trimCode: "kashkorse", trimUsage: 0.25, mockupType: "sweat", zones: ["front", "back", "sleeve-l", "sleeve-r"], description: "Oversized крой, начёс, спущенное плечо, рибана на вороте и манжетах", sizeChart: SIZE_CHART_SWEAT },
    // ── ХАЛФ-ЗИПЫ ─────────────────────────────────────────
    { code: "HZ-001", name: "Свитшот-халф-зип Regular", category: "halfzips", fit: "regular", sewingPrice: 350, mainFabricUsage: 1.2, trimCode: "kashkorse", trimUsage: 0.25, mockupType: "half-zip", zones: ["front", "back", "sleeve-l", "sleeve-r"], description: "Молния до груди, прямой крой, рибана на манжетах и поясе", sizeChart: SIZE_CHART_SWEAT },
    { code: "HZ-002", name: "Свитшот-халф-зип Regular без пояса", category: "halfzips", fit: "regular", sewingPrice: 350, mainFabricUsage: 1.2, trimCode: "kashkorse", trimUsage: 0.25, mockupType: "half-zip", zones: ["front", "back", "sleeve-l", "sleeve-r"], description: "Молния до груди, прямой крой без пояса, рибана на манжетах", sizeChart: SIZE_CHART_SWEAT },
    { code: "HZ-003", name: "Свитшот-халф-зип Free Fit", category: "halfzips", fit: "free", sewingPrice: 350, mainFabricUsage: 1.2, trimCode: "kashkorse", trimUsage: 0.25, mockupType: "half-zip", zones: ["front", "back", "sleeve-l", "sleeve-r"], description: "Молния до груди, свободный крой, рибана на манжетах и поясе", sizeChart: SIZE_CHART_SWEAT },
    { code: "HZ-004", name: "Свитшот-халф-зип Free Fit без пояса", category: "halfzips", fit: "free", sewingPrice: 350, mainFabricUsage: 1.3, trimCode: "kashkorse", trimUsage: 0.25, mockupType: "half-zip", zones: ["front", "back", "sleeve-l", "sleeve-r"], description: "Молния до груди, свободный крой без пояса, рибана на манжетах", sizeChart: SIZE_CHART_SWEAT },
    { code: "HZ-005", name: "Свитшот-халф-зип Oversize", category: "halfzips", fit: "oversize", sewingPrice: 350, mainFabricUsage: 1.3, trimCode: "kashkorse", trimUsage: 0.25, mockupType: "half-zip", zones: ["front", "back", "sleeve-l", "sleeve-r"], description: "Молния до груди, oversized крой, спущенное плечо, рибана", sizeChart: SIZE_CHART_SWEAT },
    { code: "HZ-006", name: "Свитшот-халф-зип Oversize без пояса", category: "halfzips", fit: "oversize", sewingPrice: 350, mainFabricUsage: 1.4, trimCode: "kashkorse", trimUsage: 0.25, mockupType: "half-zip", zones: ["front", "back", "sleeve-l", "sleeve-r"], description: "Молния до груди, oversized крой без пояса, спущенное плечо", sizeChart: SIZE_CHART_SWEAT },
    // ── ХУДИ ──────────────────────────────────────────────
    { code: "H-001", name: "Худи Classic", category: "hoodies", fit: "classic", sewingPrice: 251, mainFabricUsage: 1.4, trimCode: "kashkorse", trimUsage: 0.2, mockupType: "hoodie", zones: ["front", "back", "sleeve-l", "sleeve-r", "hood"], description: "Классический крой, капюшон на шнурке, карман-кенгуру, рибана", sizeChart: SIZE_CHART_HOODIE, hasHood: true, hasPocket: true },
    { code: "H-002", name: "Худи Regular", category: "hoodies", fit: "regular", sewingPrice: 251, mainFabricUsage: 1.3, trimCode: "kashkorse", trimUsage: 0.2, mockupType: "hoodie", zones: ["front", "back", "sleeve-l", "sleeve-r", "hood"], description: "Прямой крой, капюшон на шнурке, карман-кенгуру, рибана", sizeChart: SIZE_CHART_HOODIE, hasHood: true, hasPocket: true },
    { code: "H-003", name: "Худи Free Fit", category: "hoodies", fit: "free", sewingPrice: 251, mainFabricUsage: 1.4, trimCode: "kashkorse", trimUsage: 0.2, mockupType: "hoodie", zones: ["front", "back", "sleeve-l", "sleeve-r", "hood"], description: "Свободный крой, капюшон на шнурке, карман-кенгуру, рибана", sizeChart: SIZE_CHART_HOODIE, hasHood: true, hasPocket: true },
    { code: "H-004", name: "Худи Oversize", category: "hoodies", fit: "oversize", sewingPrice: 282, mainFabricUsage: 1.5, trimCode: "kashkorse", trimUsage: 0.2, mockupType: "hoodie", zones: ["front", "back", "sleeve-l", "sleeve-r", "hood"], description: "Oversized крой, капюшон на шнурке, карман-кенгуру, спущенное плечо, рибана", sizeChart: SIZE_CHART_HOODIE, hasHood: true, hasPocket: true },
    { code: "H-005", name: "Худи Reglan", category: "hoodies", fit: "regular", sewingPrice: 244, mainFabricUsage: 1.5, trimCode: "kashkorse", trimUsage: 0.2, mockupType: "hoodie", zones: ["front", "back", "sleeve-l", "sleeve-r", "hood"], description: "Реглан, капюшон на шнурке, карман-кенгуру, рибана", sizeChart: SIZE_CHART_HOODIE, hasHood: true, hasPocket: true },
    // ── ЗИП-ХУДИ ──────────────────────────────────────────
    { code: "ZH-001", name: "Худи-зип Regular", category: "ziphoodies", fit: "regular", sewingPrice: 312, mainFabricUsage: 1.3, trimCode: "kashkorse", trimUsage: 0.2, mockupType: "zip-hoodie", zones: ["front", "back", "sleeve-l", "sleeve-r", "hood"], description: "Молния по всей длине, прямой крой, капюшон, рибана", sizeChart: SIZE_CHART_HOODIE, hasHood: true },
    { code: "ZH-002", name: "Худи-зип Free Fit", category: "ziphoodies", fit: "free", sewingPrice: 312, mainFabricUsage: 1.4, trimCode: "kashkorse", trimUsage: 0.2, mockupType: "zip-hoodie", zones: ["front", "back", "sleeve-l", "sleeve-r", "hood"], description: "Молния по всей длине, свободный крой, капюшон, рибана", sizeChart: SIZE_CHART_HOODIE, hasHood: true },
    { code: "ZH-003", name: "Худи-зип Oversize", category: "ziphoodies", fit: "oversize", sewingPrice: 312, mainFabricUsage: 1.5, trimCode: "kashkorse", trimUsage: 0.2, mockupType: "zip-hoodie", zones: ["front", "back", "sleeve-l", "sleeve-r", "hood"], description: "Молния по всей длине, oversized крой, спущенное плечо, капюшон, рибана", sizeChart: SIZE_CHART_HOODIE, hasHood: true },
    { code: "ZH-004", name: "Худи-зип Regular с капюшоном стойкой", category: "ziphoodies", fit: "regular", sewingPrice: 312, mainFabricUsage: 1.4, trimCode: "kashkorse", trimUsage: 0.2, mockupType: "zip-hoodie", zones: ["front", "back", "sleeve-l", "sleeve-r"], description: "Молния по всей длине, прямой крой, капюшон-стойка, рибана", sizeChart: SIZE_CHART_HOODIE, hasHood: true },
    { code: "ZH-005", name: "Худи-зип Free Fit с капюшоном стойкой", category: "ziphoodies", fit: "free", sewingPrice: 312, mainFabricUsage: 1.4, trimCode: "kashkorse", trimUsage: 0.2, mockupType: "zip-hoodie", zones: ["front", "back", "sleeve-l", "sleeve-r"], description: "Молния по всей длине, свободный крой, капюшон-стойка, рибана", sizeChart: SIZE_CHART_HOODIE, hasHood: true },
    { code: "ZH-006", name: "Худи-зип Oversize с капюшоном стойкой", category: "ziphoodies", fit: "oversize", sewingPrice: 312, mainFabricUsage: 1.4, trimCode: "kashkorse", trimUsage: 0.2, mockupType: "zip-hoodie", zones: ["front", "back", "sleeve-l", "sleeve-r"], description: "Молния по всей длине, oversized крой, капюшон-стойка, спущенное плечо, рибана", sizeChart: SIZE_CHART_HOODIE, hasHood: true },
    // ── ПОЛО / РЕГБИЙКА / ОЛИМПИЙКА ───────────────────────
    { code: "PL-001", name: "Поло Regular", category: "polo", fit: "regular", sewingPrice: 245, mainFabricUsage: 0.8, trimCode: "collar-cotton", trimUsage: 1, mockupType: "polo", zones: ["front", "back", "sleeve-l", "sleeve-r"], description: "Рубашка поло, прямой крой, планка на пуговицах", sizeChart: SIZE_CHART_POLO, extraMaterials: 37.08 },
    { code: "PL-002", name: "Поло Oversize", category: "polo", fit: "oversize", sewingPrice: 273, mainFabricUsage: 0.9, trimCode: "collar-cotton", trimUsage: 1, mockupType: "polo", zones: ["front", "back", "sleeve-l", "sleeve-r"], description: "Рубашка поло, oversized крой, спущенное плечо, планка на пуговицах", sizeChart: SIZE_CHART_POLO, extraMaterials: 37.08 },
    { code: "RG-001", name: "Регбийка Regular", category: "polo", fit: "regular", sewingPrice: 250, mainFabricUsage: 1, trimCode: "collar-cotton", trimUsage: 1, mockupType: "longsleeve", zones: ["front", "back", "sleeve-l", "sleeve-r"], description: "Регбийка, прямой крой, планка на пуговицах, длинный рукав", sizeChart: SIZE_CHART_LONGSLEEVE, extraMaterials: 37.08 },
    { code: "RG-002", name: "Регбийка Oversize", category: "polo", fit: "oversize", sewingPrice: 250, mainFabricUsage: 1.3, trimCode: "collar-cotton", trimUsage: 1, mockupType: "longsleeve", zones: ["front", "back", "sleeve-l", "sleeve-r"], description: "Регбийка, oversized крой, спущенное плечо, длинный рукав", sizeChart: SIZE_CHART_LONGSLEEVE, extraMaterials: 37.08 },
    // Олимпийка — мокап убран (нет подходящего силуэта)
    { code: "OL-001", name: "Олимпийка Free Fit", category: "polo", fit: "free", sewingPrice: 285.9, mainFabricUsage: 1.2, trimCode: "kashkorse", trimUsage: 0.2, mockupType: null, zones: ["front", "back", "sleeve-l", "sleeve-r"], description: "Олимпийка, свободный крой, молния, рибана на манжетах и поясе", sizeChart: SIZE_CHART_LONGSLEEVE, markupGroup: "A" },
    // ── БОМБЕРЫ ───────────────────────────────────────────
    // Мокап убран (нет подходящего силуэта)
    { code: "BM-001", name: "Бомбер-basic на кнопках", category: "bombers", fit: "regular", sewingPrice: 550, mainFabricUsage: 1.3, trimCode: "kashkorse", trimUsage: 0.3, mockupType: null, zones: ["front", "back", "sleeve-l", "sleeve-r"], description: "Бомбер на кнопках, подкладка, рибана на манжетах и поясе", sizeChart: SIZE_CHART_BOMBER },
    { code: "BM-002", name: "Бомбер-zipped на молнии", category: "bombers", fit: "regular", sewingPrice: 550, mainFabricUsage: 1.2, trimCode: "kashkorse", trimUsage: 0.3, mockupType: null, zones: ["front", "back", "sleeve-l", "sleeve-r"], description: "Бомбер на молнии, подкладка, рибана на манжетах и поясе", sizeChart: SIZE_CHART_BOMBER },
    // ── ШТАНЫ ─────────────────────────────────────────────
    { code: "P-001", name: "Штаны Regular woman", category: "pants", fit: "regular", sewingPrice: 184, mainFabricUsage: 1.2, trimCode: null, trimUsage: 0, mockupType: "pants", zones: ["pants-front", "pants-back", "leg-l", "leg-r"], description: "Прямые женские штаны, резинка на поясе, карманы", sizeChart: SIZE_CHART_PANTS, hasPocket: true },
    { code: "P-002", name: "Штаны-отрезные Regular woman", category: "pants", fit: "regular", sewingPrice: 184, mainFabricUsage: 1.3, trimCode: null, trimUsage: 0, mockupType: "pants", zones: ["pants-front", "pants-back", "leg-l", "leg-r"], description: "Отрезные женские штаны, резинка на поясе, карманы", sizeChart: SIZE_CHART_PANTS, hasPocket: true },
    { code: "P-003", name: "Штаны Regular man", category: "pants", fit: "regular", sewingPrice: 184, mainFabricUsage: 1.2, trimCode: null, trimUsage: 0, mockupType: "pants", zones: ["pants-front", "pants-back", "leg-l", "leg-r"], description: "Прямые мужские штаны, резинка на поясе, карманы", sizeChart: SIZE_CHART_PANTS, hasPocket: true },
    { code: "P-004", name: "Штаны-отрезные Regular man", category: "pants", fit: "regular", sewingPrice: 184, mainFabricUsage: 1.3, trimCode: null, trimUsage: 0, mockupType: "pants", zones: ["pants-front", "pants-back", "leg-l", "leg-r"], description: "Отрезные мужские штаны, резинка на поясе, карманы", sizeChart: SIZE_CHART_PANTS, hasPocket: true },
    { code: "P-005", name: "Штаны Free Fit man", category: "pants", fit: "free", sewingPrice: 184, mainFabricUsage: 1.3, trimCode: null, trimUsage: 0, mockupType: "pants", zones: ["pants-front", "pants-back", "leg-l", "leg-r"], description: "Свободные мужские штаны, резинка на поясе, карманы", sizeChart: SIZE_CHART_PANTS, hasPocket: true },
    { code: "P-006", name: "Штаны-отрезные Free Fit man", category: "pants", fit: "free", sewingPrice: 184, mainFabricUsage: 1.3, trimCode: null, trimUsage: 0, mockupType: "pants", zones: ["pants-front", "pants-back", "leg-l", "leg-r"], description: "Отрезные свободные мужские штаны, резинка на поясе, карманы", sizeChart: SIZE_CHART_PANTS, hasPocket: true },
    // ── ШОРТЫ ─────────────────────────────────────────────
    { code: "SH-001", name: "Шорты man", category: "shorts", fit: "regular", sewingPrice: 162, mainFabricUsage: 1, trimCode: null, trimUsage: 0, mockupType: "shorts", zones: ["front", "back", "leg-l", "leg-r"], description: "Мужские шорты до колена, резинка на поясе", sizeChart: SIZE_CHART_SHORTS },
    { code: "SH-002", name: "Шорты woman", category: "shorts", fit: "regular", sewingPrice: 162, mainFabricUsage: 0.9, trimCode: null, trimUsage: 0, mockupType: "shorts", zones: ["front", "back", "leg-l", "leg-r"], description: "Женские шорты до колена, резинка на поясе", sizeChart: SIZE_CHART_SHORTS },
    // ── ШОППЕРЫ ───────────────────────────────────────────
    { code: "BAG-001", name: "Шоппер Classic Bag", category: "accessories", fit: null, sewingPrice: 57, mainFabricUsage: 0.5, trimCode: null, trimUsage: 0, mockupType: "shopper", zones: ["side-a", "side-b"], description: "Классический шоппер, хлопок", sizeChart: null },
    { code: "BAG-002", name: "Шоппер Composite bag", category: "accessories", fit: null, sewingPrice: 63, mainFabricUsage: 0.9, trimCode: null, trimUsage: 0, mockupType: "shopper", zones: ["side-a", "side-b"], description: "Шоппер с составным дном, хлопок", sizeChart: null },
    { code: "BAG-003", name: "Шоппер Contraction bag", category: "accessories", fit: null, sewingPrice: 63, mainFabricUsage: 0.8, trimCode: null, trimUsage: 0, mockupType: "shopper", zones: ["side-a", "side-b"], description: "Шоппер на стяжке, хлопок", sizeChart: null },
    { code: "BAG-004", name: "Шоппер Horizontal bag", category: "accessories", fit: null, sewingPrice: 76, mainFabricUsage: 0.7, trimCode: null, trimUsage: 0, mockupType: "shopper", zones: ["side-a", "side-b"], description: "Горизонтальный шоппер, хлопок", sizeChart: null }
  ];

  // src/data/fabricsCatalog.js
  var FABRICS_CATALOG_DEFAULT = [
    // ── МЕДАС — ЛЁГКИЕ ──
    { code: "medas-kulirnaya-100-160", name: "Кулирка", supplier: "Медас", composition: "100% хб", density: 160, priceRub: 307.12, unit: "m", mPerKg: 3.29, priceUSD: 0, forCategories: ["tshirts", "longsleeves", "polo"] },
    { code: "medas-kulirnaya-100-180", name: "Кулирка", supplier: "Медас", composition: "100% хб", density: 180, priceRub: 308.09, unit: "m", mPerKg: 3.09, priceUSD: 0, forCategories: ["tshirts", "longsleeves", "polo"] },
    { code: "medas-kulirnaya-100-250", name: "Кулирка", supplier: "Медас", composition: "100% хб", density: 250, priceRub: 503.7, unit: "m", mPerKg: 2.16, priceUSD: 0, forCategories: ["tshirts", "longsleeves", "polo"] },
    { code: "medas-kulirnaya-100-300", name: "Кулирка", supplier: "Медас", composition: "100% хб", density: 300, priceRub: 685.96, unit: "m", mPerKg: 1.71, priceUSD: 0, forCategories: ["tshirts", "longsleeves", "polo"] },
    { code: "medas-kulirnaya-92-165", name: "Кулирка", supplier: "Медас", composition: "92% хб / 8% лайкра", density: 165, priceRub: 316.16, unit: "m", mPerKg: 3.28, priceUSD: 0, forCategories: ["tshirts", "longsleeves", "polo"] },
    { code: "medas-kulirnaya-92-200", name: "Кулирка", supplier: "Медас", composition: "92% хб / 8% лайкра", density: 200, priceRub: 371.48, unit: "m", mPerKg: 2.7, priceUSD: 0, forCategories: ["tshirts", "longsleeves", "polo"] },
    { code: "medas-kulirnaya-92-230", name: "Кулирка", supplier: "Медас", composition: "92% хб / 8% лайкра", density: 230, priceRub: 441.28, unit: "m", mPerKg: 2.35, priceUSD: 0, forCategories: ["tshirts", "longsleeves"] },
    { code: "medas-pike-100-190", name: "Пике пачка", supplier: "Медас", composition: "100% хб", density: 190, priceRub: 443.13, unit: "m", mPerKg: 2.11, priceUSD: 0, forCategories: ["tshirts", "polo"] },
    { code: "medas-french-92-240", name: "Френч-терри (2-х нитка)", supplier: "Медас", composition: "92% хб / 8% лайкра", density: 240, priceRub: 457.99, unit: "m", mPerKg: 2.19, priceUSD: 0, forCategories: ["sweatshirts", "halfzips"] },
    { code: "medas-french-peach-92-240", name: "Френч-терри Peach с начёсом", supplier: "Медас", composition: "92% хб / 8% лайкра", density: 240, priceRub: 469.86, unit: "m", mPerKg: 2.19, priceUSD: 0, forCategories: ["sweatshirts", "halfzips"] },
    { code: "medas-french-pich-92-240", name: "Френч-терри Пич", supplier: "Медас", composition: "92% хб / 8% лайкра", density: 240, priceRub: 457.33, unit: "m", mPerKg: 2.19, priceUSD: 0, forCategories: ["sweatshirts", "halfzips"] },
    // ── МЕДАС — ТЯЖЁЛЫЕ ──
    { code: "medas-futher-petlya-65-320", name: "Футер 3-х нитка петля", supplier: "Медас", composition: "65% хб / 35% ПЭ", density: 320, priceRub: 488.17, unit: "m", mPerKg: 1.69, priceUSD: 0, forCategories: ["hoodies", "sweatshirts", "halfzips", "ziphoodies", "pants", "shorts"] },
    { code: "medas-futher-diag-65-320", name: "Футер 3-х нитка диагональ", supplier: "Медас", composition: "65% хб / 35% ПЭ", density: 320, priceRub: 543.2, unit: "m", mPerKg: 1.69, priceUSD: 0, forCategories: ["hoodies", "sweatshirts", "halfzips", "ziphoodies", "pants", "shorts"] },
    { code: "medas-futher-diag-100-350", name: "Футер 3-х нитка диагональ", supplier: "Медас", composition: "100% хб", density: 350, priceRub: 717.01, unit: "m", mPerKg: 1.47, priceUSD: 0, forCategories: ["hoodies", "sweatshirts", "halfzips", "ziphoodies", "pants"] },
    { code: "medas-futher-diag-80-320", name: "Футер 3-х нитка диагональ", supplier: "Медас", composition: "80% хб / 20% ПЭ", density: 320, priceRub: 580.49, unit: "m", mPerKg: 1.64, priceUSD: 0, forCategories: ["hoodies", "sweatshirts", "halfzips", "ziphoodies", "pants", "shorts"] },
    { code: "medas-futher-diag-excl-335", name: "Футер 3-х нитка диагональ эксклюзив", supplier: "Медас", composition: "85% хб / 15% ПЭ", density: 335, priceRub: 660.25, unit: "m", mPerKg: 1.61, priceUSD: 0, forCategories: ["hoodies", "sweatshirts", "ziphoodies"] },
    { code: "medas-futher-velour-100-350", name: "Футер 3-х нитка велюр", supplier: "Медас", composition: "100% хб", density: 350, priceRub: 728.57, unit: "m", mPerKg: 1.54, priceUSD: 0, forCategories: ["hoodies", "ziphoodies"] },
    { code: "medas-futher-80-400", name: "Футер 3-х нитка диагональ эксклюзив", supplier: "Медас", composition: "80% хб / 20% ПЭ", density: 400, priceRub: 807.19, unit: "m", mPerKg: 1.39, priceUSD: 0, forCategories: ["hoodies", "ziphoodies", "pants", "bombers"] },
    { code: "medas-futher-barkhat-100-470", name: "Футер 3-х нитка диагональ бархатная", supplier: "Медас", composition: "100% хб", density: 470, priceRub: 1154.13, unit: "m", mPerKg: 1.09, priceUSD: 0, forCategories: ["hoodies", "ziphoodies"] },
    { code: "medas-futher-diag-100-470", name: "Футер 3-х нитка диагональ", supplier: "Медас", composition: "100% хб", density: 470, priceRub: 1107.34, unit: "m", mPerKg: 1.09, priceUSD: 0, forCategories: ["hoodies", "sweatshirts", "halfzips", "ziphoodies", "pants"] },
    { code: "medas-futher-nachez-65-320", name: "Футер 3-х нитка с начёсом", supplier: "Медас", composition: "65% хб / 35% ПЭ", density: 320, priceRub: 543.2, unit: "m", mPerKg: 1.69, priceUSD: 0, forCategories: ["hoodies", "sweatshirts", "halfzips", "ziphoodies"] },
    // ── ТД КОТТОН — ЛЁГКИЕ ──
    { code: "cotton-kulirnaya-100-180", name: "Кулирка", supplier: "ТД Коттон", composition: "100% хб", density: 180, priceRub: 311.97, unit: "m", mPerKg: 3.12, priceUSD: 0, forCategories: ["tshirts", "longsleeves", "polo"] },
    { code: "cotton-kulirnaya-100-230", name: "Кулирка", supplier: "ТД Коттон", composition: "100% хб", density: 230, priceRub: 415.42, unit: "m", mPerKg: 2.41, priceUSD: 0, forCategories: ["tshirts", "longsleeves", "polo"] },
    { code: "cotton-kulirnaya-100-270", name: "Кулирка", supplier: "ТД Коттон", composition: "100% хб", density: 270, priceRub: 524.55, unit: "m", mPerKg: 2.05, priceUSD: 0, forCategories: ["tshirts", "longsleeves", "polo"] },
    { code: "cotton-kulirnaya-90-200", name: "Кулирка", supplier: "ТД Коттон", composition: "90% хб / 10% лайкра", density: 200, priceRub: 345.99, unit: "m", mPerKg: 2.84, priceUSD: 0, forCategories: ["tshirts", "longsleeves", "polo"] },
    { code: "cotton-pike-100-215", name: "Пике рулон", supplier: "ТД Коттон", composition: "100% хб", density: 215, priceRub: 399.96, unit: "m", mPerKg: 2.48, priceUSD: 0, forCategories: ["tshirts", "polo"] },
    { code: "cotton-french-95-250", name: "Френч-терри (2-х нитка)", supplier: "ТД Коттон", composition: "95% хб / 5% лайкра", density: 250, priceRub: 454.92, unit: "m", mPerKg: 2.16, priceUSD: 0, forCategories: ["sweatshirts", "halfzips"] },
    // ── ТД КОТТОН — ТЯЖЁЛЫЕ ──
    { code: "cotton-futher-petlya-70-350", name: "Футер 3-х нитка петля", supplier: "ТД Коттон", composition: "70% хб / 30% ПЭ", density: 350, priceRub: 559.81, unit: "m", mPerKg: 1.54, priceUSD: 0, forCategories: ["hoodies", "sweatshirts", "ziphoodies", "pants", "shorts"] },
    { code: "cotton-futher-100-400", name: "Футер 3-х нитка", supplier: "ТД Коттон", composition: "100% хб", density: 400, priceRub: 767.67, unit: "m", mPerKg: 1.28, priceUSD: 0, forCategories: ["hoodies", "sweatshirts", "ziphoodies", "pants", "bombers"] },
    { code: "cotton-futher-100-500", name: "Футер 3-х нитка", supplier: "ТД Коттон", composition: "100% хб", density: 500, priceRub: 999.71, unit: "m", mPerKg: 1.02, priceUSD: 0, forCategories: ["hoodies", "ziphoodies"] },
    { code: "cotton-futher-nachez-70-330", name: "Футер 3-х нитка с начёсом", supplier: "ТД Коттон", composition: "70% хб / 30% ПЭ", density: 330, priceRub: 540.28, unit: "m", mPerKg: 1.63, priceUSD: 0, forCategories: ["hoodies", "sweatshirts", "halfzips", "ziphoodies"] },
    { code: "cotton-intersoft-65-320", name: "Интерсофт", supplier: "ТД Коттон", composition: "65% хб / 35% ПЭ", density: 320, priceRub: 556.2, unit: "m", mPerKg: 1.6, priceUSD: 0, forCategories: ["hoodies", "sweatshirts", "halfzips", "ziphoodies", "pants"] },
    // ── ТОНИТЕКС — ЛЁГКИЕ ──
    { code: "tonitex-kulirnaya-100-180", name: "Кулирка", supplier: "ТониТекс", composition: "100% хб", density: 180, priceRub: 372.17, unit: "m", mPerKg: 3.09, priceUSD: 0, forCategories: ["tshirts", "longsleeves", "polo"] },
    { code: "tonitex-kulirnaya-92-200", name: "Кулирка", supplier: "ТониТекс", composition: "92% хб / 8% лайкра", density: 200, priceRub: 425.93, unit: "m", mPerKg: 2.7, priceUSD: 0, forCategories: ["tshirts", "longsleeves", "polo"] },
    // ── ТОНИТЕКС — ТЯЖЁЛЫЕ ──
    { code: "tonitex-futher-100-340", name: "Футер 3-х нитка диагональ", supplier: "ТониТекс", composition: "100% хб", density: 340, priceRub: 644.35, unit: "m", mPerKg: 1.63, priceUSD: 0, forCategories: ["hoodies", "sweatshirts", "halfzips", "ziphoodies", "pants"] },
    { code: "tonitex-futher-90-330", name: "Футер 3-х нитка диагональ", supplier: "ТониТекс", composition: "90% хб / 10% ПЭ", density: 330, priceRub: 684.21, unit: "m", mPerKg: 1.68, priceUSD: 0, forCategories: ["hoodies", "sweatshirts", "halfzips", "ziphoodies", "pants"] },
    { code: "tonitex-futher-100-380", name: "Футер 3-х нитка диагональ", supplier: "ТониТекс", composition: "100% хб", density: 380, priceRub: 809.86, unit: "m", mPerKg: 1.42, priceUSD: 0, forCategories: ["hoodies", "sweatshirts", "ziphoodies", "pants", "bombers"] },
    { code: "tonitex-futher-100-430", name: "Футер 3-х нитка диагональ", supplier: "ТониТекс", composition: "100% хб", density: 430, priceRub: 891.47, unit: "m", mPerKg: 1.29, priceUSD: 0, forCategories: ["hoodies", "ziphoodies"] },
    { code: "tonitex-futher-100-490", name: "Футер 3-х нитка", supplier: "ТониТекс", composition: "100% хб", density: 490, priceRub: 1238.94, unit: "m", mPerKg: 1.13, priceUSD: 0, forCategories: ["hoodies", "ziphoodies"] },
    // ── ШОППЕРЫ (первая — ткань по умолчанию для сумок: Composite bag 0,9 м × 324,45 = 292,01 ₽) ──
    { code: "zenit-sarzha-100-270", name: "Саржа", supplier: "Зенит", composition: "100% хб", density: 270, priceRub: 324.45, unit: "m", mPerKg: null, priceUSD: 0, forCategories: ["accessories"] },
    { code: "canvas-55-280", name: "Канвас", supplier: "Не указан", composition: "55% хб / 45% ПЭ", density: 280, priceRub: 367.09, unit: "m", mPerKg: null, priceUSD: 0, forCategories: ["accessories"] },
    { code: "canvas-65-280", name: "Канвас", supplier: "Не указан", composition: "65% хб / 35% ПЭ", density: 280, priceRub: 329.09, unit: "m", mPerKg: null, priceUSD: 0, forCategories: ["accessories"] },
    { code: "baltex-sarzha-100-260", name: "Саржа суровая", supplier: "Балтекс", composition: "100% хб", density: 260, priceRub: 310.55, unit: "m", mPerKg: null, priceUSD: 0, forCategories: ["accessories"] },
    { code: "startex-canvas-100-260", name: "Канвас (беж, черн, хаки)", supplier: "Стартекс", composition: "100% хб", density: 260, priceRub: 477.41, unit: "m", mPerKg: null, priceUSD: 0, forCategories: ["accessories"] },
    { code: "startex-canvas-black-100-375", name: "Канвас (черн)", supplier: "Стартекс", composition: "100% хб", density: 375, priceRub: 740.67, unit: "m", mPerKg: null, priceUSD: 0, forCategories: ["accessories"] },
    { code: "bestfabrics-canvas-100-250", name: "Канвас", supplier: "Бест фабрикс", composition: "100% хб", density: 250, priceRub: 927, unit: "m", mPerKg: null, priceUSD: 0, forCategories: ["accessories"] },
    { code: "bestfabrics-canvas-100-340", name: "Канвас", supplier: "Бест фабрикс", composition: "100% хб", density: 340, priceRub: 927, unit: "m", mPerKg: null, priceUSD: 0, forCategories: ["accessories"] },
    { code: "bestfabrics-canvas-100-435", name: "Канвас", supplier: "Бест фабрикс", composition: "100% хб", density: 435, priceRub: 1066.05, unit: "m", mPerKg: null, priceUSD: 0, forCategories: ["accessories"] }
  ];
  var TRIM_CATALOG_DEFAULT = [
    { code: "ribana-medas", name: "Рибана", supplier: "Медас", kind: "ribana", priceRub: 600, unit: "m", mPerKg: 2, priceUSD: 0 },
    { code: "kashkorse-medas", name: "Кашкорсе", supplier: "Медас", kind: "kashkorse", priceRub: 600, unit: "m", mPerKg: 2, priceUSD: 0 },
    { code: "ribana-cotton", name: "Рибана", supplier: "ТД Коттон", kind: "ribana", priceRub: 579.38, unit: "m", mPerKg: 2, priceUSD: 0 },
    { code: "kashkorse-cotton", name: "Кашкорсе", supplier: "ТД Коттон", kind: "kashkorse", priceRub: 579.38, unit: "m", mPerKg: 2, priceUSD: 0 },
    { code: "ribana-tonitex", name: "Рибана", supplier: "ТониТекс", kind: "ribana", priceRub: 450.78, unit: "m", mPerKg: 2.55, priceUSD: 0 },
    { code: "kashkorse-tonitex", name: "Кашкорсе", supplier: "ТониТекс", kind: "kashkorse", priceRub: 645.78, unit: "m", mPerKg: 1.78, priceUSD: 0 },
    { code: "ribana-tkanel", name: "Рибана", supplier: "Тканел", kind: "ribana", priceRub: 772.5, unit: "m", mPerKg: 2.1, priceUSD: 0 },
    { code: "kashkorse-tkanel", name: "Кашкорсе", supplier: "Тканел", kind: "kashkorse", priceRub: 820.17, unit: "m", mPerKg: 2.1, priceUSD: 0 },
    { code: "ribana-rutex", name: "Рибана", supplier: "Рутекс", kind: "ribana", priceRub: 413.29, unit: "m", mPerKg: 2.4, priceUSD: 0 },
    { code: "kashkorse-rutex", name: "Кашкорсе", supplier: "Рутекс", kind: "kashkorse", priceRub: 330.63, unit: "m", mPerKg: 3, priceUSD: 0 },
    { code: "collar-cotton", name: "Воротник к пике", supplier: "ТД Коттон", kind: "collar", priceRub: 37.1, unit: "pcs", mPerKg: null, priceUSD: 0 },
    { code: "collar-tonitex", name: "Воротник", supplier: "ТониТекс", kind: "collar", priceRub: 49.2, unit: "pcs", mPerKg: null, priceUSD: 0 },
    // legacy-коды моделей — обратная совместимость
    { code: "ribana-1x1", name: "Рибана 1×1", supplier: "Медас", kind: "ribana", priceRub: 600, unit: "m", mPerKg: 2, priceUSD: 0 },
    { code: "ribana-2x2", name: "Рибана 2×2", supplier: "Медас", kind: "ribana", priceRub: 600, unit: "m", mPerKg: 2, priceUSD: 0 },
    { code: "kashkorse", name: "Кашкорсе", supplier: "Медас", kind: "kashkorse", priceRub: 600, unit: "m", mPerKg: 2, priceUSD: 0 }
  ];

  // src/data/extras.js
  var EXTRAS_GROUPS = [
    { id: "construction", name: "Конструктивные" },
    { id: "neck", name: "Отделка горловины" },
    { id: "cords", name: "Шнурки и фурнитура" },
    { id: "zippers", name: "Молнии" },
    { id: "labels", name: "Бирки и лейблы" },
    { id: "bags", name: "Аксессуары" }
  ];
  var EXTRAS_CATALOG_DEFAULT = [
    // Конструктивные
    { code: "hanger-loop", group: "construction", name: "Петля для вешалки", price: 15, forCategories: ["tshirts", "longsleeves", "polo", "hoodies", "sweatshirts", "ziphoodies", "halfzips", "bombers", "pants", "shorts"] },
    { code: "reinforced-seam", group: "construction", name: "Усиление плечевых швов", price: 40, forCategories: ["tshirts", "longsleeves", "polo", "hoodies", "sweatshirts", "ziphoodies", "halfzips", "bombers"] },
    { code: "double-stitch", group: "construction", name: "Двойная отстрочка", price: 30, forCategories: ["tshirts", "longsleeves", "polo", "hoodies", "sweatshirts", "ziphoodies", "halfzips", "bombers", "pants", "shorts"] },
    { code: "cuff-ribana", group: "construction", name: "Подгиб рукавов рибана", price: 25, forCategories: ["longsleeves", "hoodies", "sweatshirts", "ziphoodies", "halfzips", "bombers"] },
    // Отделка горловины
    { code: "neck-stitch", group: "neck", name: "Отстрочка по горловине", price: 10, forCategories: ["tshirts", "longsleeves", "polo", "hoodies", "sweatshirts", "ziphoodies", "halfzips", "bombers"] },
    { code: "neck-flatlock", group: "neck", name: "Распошив по горловине", price: 10, forCategories: ["tshirts", "longsleeves", "polo", "hoodies", "sweatshirts", "ziphoodies", "halfzips", "bombers"] },
    { code: "neck-twill", group: "neck", name: "Закрытие киперной тесьмой", price: 24, forCategories: ["tshirts", "longsleeves", "polo", "hoodies", "sweatshirts", "ziphoodies", "halfzips", "bombers"] },
    // Шнурки и фурнитура
    { code: "grommet", group: "cords", name: "Люверсы на капюшон", price: 35, forCategories: ["hoodies", "ziphoodies", "halfzips"] },
    { code: "lace-flat", group: "cords", name: "Шнурок плоский", price: 20, forCategories: ["hoodies", "ziphoodies", "halfzips"] },
    { code: "lace-waxed", group: "cords", name: "Шнурок вощёный", price: 25, forCategories: ["hoodies", "ziphoodies", "halfzips"] },
    { code: "lace-lock", group: "cords", name: "Фиксатор шнурка", price: 15, forCategories: ["hoodies", "ziphoodies", "halfzips"] },
    // Молнии
    { code: "zipper-ykk", group: "zippers", name: "Молния YKK", price: 120, forCategories: ["ziphoodies", "bombers"] },
    { code: "zipper-half", group: "zippers", name: "Молния полузакрытая", price: 80, forCategories: ["halfzips"] },
    // Бирки и лейблы
    { code: "patch-woven", group: "labels", name: "Нашивка тканая (ворот)", price: 30, forCategories: ["tshirts", "longsleeves", "polo", "hoodies", "sweatshirts", "ziphoodies", "halfzips", "bombers", "pants", "shorts"] },
    { code: "patch-jacquard", group: "labels", name: "Нашивка жаккардовая", price: 45, forCategories: ["tshirts", "longsleeves", "polo", "hoodies", "sweatshirts", "ziphoodies", "halfzips", "bombers", "pants", "shorts"] },
    { code: "label-hem", group: "labels", name: "Лейбл на подоле", price: 20, forCategories: ["tshirts", "longsleeves", "polo", "hoodies", "sweatshirts", "ziphoodies", "halfzips", "bombers"] },
    { code: "tag-size", group: "labels", name: "Бирка размерная (вшивная)", price: 10, forCategories: ["tshirts", "longsleeves", "polo", "hoodies", "sweatshirts", "ziphoodies", "halfzips", "bombers", "pants", "shorts", "accessories"] },
    { code: "hang-tag", group: "labels", name: "Хэнг-тег (картон)", price: 15, forCategories: ["tshirts", "longsleeves", "polo", "hoodies", "sweatshirts", "ziphoodies", "halfzips", "bombers", "pants", "shorts", "accessories"] },
    { code: "label-seam", group: "labels", name: "Притачивание бирки (в шов)", price: 7, forCategories: ["tshirts", "longsleeves", "polo", "hoodies", "sweatshirts", "ziphoodies", "halfzips", "bombers", "pants", "shorts"] },
    { code: "label-sew", group: "labels", name: "Пришив бирки (не в шов)", price: 35, forCategories: ["tshirts", "longsleeves", "polo", "hoodies", "sweatshirts", "ziphoodies", "halfzips", "bombers", "pants", "shorts", "accessories"] },
    // Аксессуары
    { code: "strap-reinforce", group: "bags", name: "Усиление ручек", price: 20, forCategories: ["accessories"] },
    { code: "magnet-snap", group: "bags", name: "Кнопка магнитная", price: 30, forCategories: ["accessories"] }
  ];
  var LABEL_CONFIG = {
    careLabel: {
      id: "care-label",
      name: "Бирка по уходу",
      nameShort: "Составник",
      basePrice: 10,
      options: [
        { key: "my-logo", name: "Мой логотип бренда", priceDelta: 20 },
        { key: "no-logo", name: "Без логотипа", priceDelta: 0 },
        { key: "standard", name: "Стандартный", priceDelta: 0 }
      ]
    },
    mainLabel: {
      id: "main-label",
      name: "Основная бирка",
      nameShort: "Нашивка",
      options: [
        { key: "none", name: "Без бирки", price: 0 },
        { key: "send-own", name: "Пришлю свои", price: 0 },
        { key: "standard", name: "Стандартная", price: 30 },
        { key: "custom", name: "Кастомная", price: 45 }
      ],
      placements: [
        { key: "neck", name: "На воротнике (спина)" },
        { key: "inseam", name: "Петля вшивная (шов)" }
      ],
      materials: [
        { key: "woven", name: "Тканая", priceDelta: 0 },
        { key: "polyester", name: "Полиэстер", priceDelta: -5 },
        { key: "canvas", name: "Хлопковый канвас", priceDelta: 10 }
      ],
      colors: [
        { key: "white", name: "Белая", hex: "#FFFFFF" },
        { key: "black", name: "Чёрная", hex: "#000000" }
      ],
      dimensions: { width: 3, height: 6, unit: "см" }
    },
    hangTag: {
      id: "hang-tag",
      name: "Хэнг-тег (картон)",
      nameShort: "Хэнг-тег",
      options: [
        { key: "none", name: "Без хэнг-тега", price: 0 },
        { key: "standard", name: "Стандартный", price: 15 },
        { key: "custom", name: "Кастомный", price: 25 }
      ]
    }
  };
  var HARDWARE_GROUPS = [
    { id: "zippers", name: "Молнии" },
    { id: "cords", name: "Шнурки и завязки" },
    { id: "elastic", name: "Резинки" },
    { id: "metal", name: "Металлическая фурнитура" },
    { id: "plastic", name: "Пластиковая фурнитура" },
    { id: "labels", name: "Этикетки и бирки" }
  ];
  var HARDWARE_CATALOG_DEFAULT = [
    { code: "zipper-ykk", name: "Молния YKK", price: 80, group: "zippers" },
    { code: "zipper-auto", name: "Замок автомат", price: 45, group: "zippers" },
    { code: "zipper-reverse", name: "Молния реверсивная", price: 90, group: "zippers" },
    { code: "lace-waxed", name: "Шнурок вощёный", price: 25, group: "cords" },
    { code: "lace-flat", name: "Шнурок плоский", price: 20, group: "cords" },
    { code: "lace-round", name: "Шнурок круглый", price: 20, group: "cords" },
    { code: "drawstring", name: "Кулиска", price: 15, group: "cords" },
    { code: "elastic-waist", name: "Резинка в пояс", price: 20, group: "elastic" },
    { code: "elastic-cuff", name: "Резинка манжетная", price: 15, group: "elastic" },
    { code: "elastic-hem", name: "Резинка подол", price: 15, group: "elastic" },
    { code: "grommet", name: "Люверсы", price: 35, group: "metal" },
    { code: "snap-button", name: "Кнопка кольцевая", price: 20, group: "metal" },
    { code: "d-ring", name: "Полукольцо D", price: 15, group: "metal" },
    { code: "hook", name: "Карабин", price: 25, group: "metal" },
    { code: "cord-stopper", name: "Фиксатор шнурка", price: 10, group: "plastic" },
    { code: "buckle", name: "Фастекс", price: 20, group: "plastic" },
    { code: "cord-end", name: "Наконечник шнурка", price: 8, group: "plastic" },
    { code: "label-woven", name: "Нашивка тканая", price: 30, group: "labels" },
    { code: "label-printed", name: "Бирка печатная", price: 15, group: "labels" },
    { code: "label-leather", name: "Кожаная нашивка", price: 40, group: "labels" },
    { code: "hangtag", name: "Хенгтег (бирка навес.)", price: 10, group: "labels" }
  ];

  // src/data/constants.js
  var SIZES = ["2XS", "XS", "S", "M", "L", "XL", "2XL", "3XL"];
  var DEFAULT_USD_RATE = 92;
  var SLEEVE_CATEGORIES = ["tshirts", "longsleeves", "sweatshirts", "halfzips", "hoodies", "ziphoodies", "polo", "bombers"];
  var ZONES_CATALOG_DEFAULT = [
    { id: "front", name: "Грудь (перед)", forCategories: ["tshirts", "longsleeves", "sweatshirts", "halfzips", "hoodies", "ziphoodies", "polo", "bombers", "shorts"], sortOrder: 1 },
    { id: "back", name: "Спина", forCategories: ["tshirts", "longsleeves", "sweatshirts", "halfzips", "hoodies", "ziphoodies", "polo", "bombers", "shorts"], sortOrder: 2 },
    { id: "sleeve-l", name: "Левый рукав", forCategories: SLEEVE_CATEGORIES, sortOrder: 3 },
    { id: "sleeve-r", name: "Правый рукав", forCategories: SLEEVE_CATEGORIES, sortOrder: 4 },
    { id: "hood", name: "Капюшон", forCategories: null, requiresHood: true, sortOrder: 5 },
    { id: "pocket", name: "Карман", forCategories: null, requiresPocket: true, sortOrder: 6 },
    { id: "side-a", name: "Сторона A", forCategories: ["accessories"], sortOrder: 7 },
    { id: "side-b", name: "Сторона B", forCategories: ["accessories"], sortOrder: 8 },
    { id: "leg-l", name: "Левая штанина", forCategories: ["pants", "shorts"], sortOrder: 9 },
    { id: "leg-r", name: "Правая штанина", forCategories: ["pants", "shorts"], sortOrder: 10 },
    // Веха 5а (ответ владельца 17.10): у штанов перед и зад — свои зоны, опора — пояс;
    // «Грудь (перед)» и «Спина» штанам не предлагаются. Живой справочник дописывает миграция H
    { id: "pants-front", name: "Штанина перед", forCategories: ["pants"], sortOrder: 11 },
    { id: "pants-back", name: "Штанина зад", forCategories: ["pants"], sortOrder: 12 }
  ];

  // src/data/colors.js
  var MEDASTEX_COLORS = [
    { code: "01-01", name: "Белый", hex: "#F8F7F2" },
    { code: "01-02", name: "Молочный", hex: "#F0EAD6" },
    { code: "02-01", name: "Кремовый", hex: "#E8DABB" },
    { code: "02-02", name: "Бежевый", hex: "#D9C9A3" },
    { code: "03-01", name: "Ванильный", hex: "#F5E6A0" },
    { code: "03-02", name: "Светло-жёлтый", hex: "#F0D060" },
    { code: "04-01", name: "Лимонный", hex: "#F5E020" },
    { code: "04-02", name: "Жёлтый", hex: "#F0C800" },
    { code: "04-03", name: "Золотистый", hex: "#D4A017" },
    { code: "04-04", name: "Горчица", hex: "#C8920A" },
    { code: "05-01", name: "Персик", hex: "#F5C095" },
    { code: "05-02", name: "Оранжевый", hex: "#F07020" },
    { code: "05-03", name: "Тёмно-оранжевый", hex: "#D05010" },
    { code: "06-01", name: "Пудровый", hex: "#EFB8C0" },
    { code: "06-02", name: "Нежно-розовый", hex: "#E0789A" },
    { code: "06-03", name: "Розовый яркий", hex: "#E0305A" },
    { code: "07-01", name: "Коралловый", hex: "#E84040" },
    { code: "07-02", name: "Красный", hex: "#C81010" },
    { code: "08-01", name: "Бордо", hex: "#901828" },
    { code: "08-02", name: "Марсала", hex: "#6E1520" },
    { code: "09-01", name: "Лиловый", hex: "#CC70A0" },
    { code: "09-02", name: "Фуксия", hex: "#B81870" },
    { code: "09-19", name: "Пыльная фуксия", hex: "#8C4060" },
    { code: "10-01", name: "Голубой", hex: "#90C8E8" },
    { code: "10-02", name: "Васильковый", hex: "#4890D0" },
    { code: "10-03", name: "Синий", hex: "#1858A8" },
    { code: "11-01", name: "Небесный", hex: "#60A8E0" },
    { code: "11-02", name: "Электрик", hex: "#2050C8" },
    { code: "11-03", name: "Ярко-синий", hex: "#1030A0" },
    { code: "12-01", name: "Синий тёмный", hex: "#183080" },
    { code: "12-02", name: "Navy", hex: "#101C58" },
    { code: "13-01", name: "Индиго", hex: "#1C1848" },
    { code: "13-02", name: "Тёмный индиго", hex: "#120E30" },
    { code: "14-01", name: "Лаванда", hex: "#C8A8DC" },
    { code: "14-02", name: "Сиреневый", hex: "#9060B8" },
    { code: "15-01", name: "Светло-фиолетовый", hex: "#B080D0" },
    { code: "15-02", name: "Фиолетовый", hex: "#7030A0" },
    { code: "15-03", name: "Тёмно-фиолетовый", hex: "#501880" },
    { code: "16-01", name: "Мятный", hex: "#90D8C0" },
    { code: "16-02", name: "Бирюзовый", hex: "#30B090" },
    { code: "16-03", name: "Тёмная бирюза", hex: "#188068" },
    { code: "17-01", name: "Светло-зелёный", hex: "#70C870" },
    { code: "17-05", name: "Зелёный", hex: "#208820" },
    { code: "18-01", name: "Изумрудный", hex: "#107050" },
    { code: "18-02", name: "Тёмно-зелёный", hex: "#0C5030" },
    { code: "18-03", name: "Хаки зелёный", hex: "#4A6040" },
    { code: "18-04", name: "Оливковый", hex: "#6A6830" },
    { code: "18-05", name: "Тёмная олива", hex: "#484020" },
    { code: "19-01", name: "Светлый хаки", hex: "#B0A878" },
    { code: "19-02", name: "Хаки", hex: "#8A7848" },
    { code: "19-4151", name: "Милитари", hex: "#505830" },
    { code: "20-01", name: "Светло-коричневый", hex: "#A06838" },
    { code: "20-02", name: "Коричневый", hex: "#784020" },
    { code: "20-04", name: "Тёмно-коричневый", hex: "#502810" },
    { code: "20-05", name: "Шоколадный", hex: "#381808" },
    { code: "21-01", name: "Кэмел", hex: "#C89050" },
    { code: "21-02", name: "Тёмный кэмел", hex: "#A87030" },
    { code: "21-03", name: "Терракота", hex: "#C05030" },
    { code: "21-04", name: "Кирпичный", hex: "#A03820" },
    { code: "22-01", name: "Светлый песок", hex: "#E0D0A8" },
    { code: "22-02", name: "Песок", hex: "#C8B880" },
    { code: "23-01", name: "Светлый тауп", hex: "#C0A888" },
    { code: "23-02", name: "Тауп", hex: "#9A8060" },
    { code: "23-03", name: "Мокко", hex: "#785840" },
    { code: "24-01", name: "Светлый камень", hex: "#C8C0B0" },
    { code: "24-02", name: "Камень", hex: "#A09880" },
    { code: "24-03", name: "Тёмный камень", hex: "#807870" },
    { code: "25-01", name: "Пепельно-розовый", hex: "#D4C0B8" },
    { code: "25-02", name: "Серо-розовый", hex: "#BCA8A0" },
    { code: "26-01", name: "Тёмно-серый", hex: "#585858" },
    { code: "26-02", name: "Антрацит", hex: "#3A3A3A" },
    { code: "27-01", name: "Угольный", hex: "#2E2E2E" },
    { code: "28-01", name: "Тёмный уголь", hex: "#242424" },
    { code: "28-02", name: "Графит", hex: "#1E1E1E" },
    { code: "28-05", name: "Тёмный графит", hex: "#181818" },
    { code: "29-01", name: "Глубокий серый", hex: "#202020" },
    { code: "29-02", name: "Почти чёрный", hex: "#161616" },
    { code: "29-03", name: "Navy-Black", hex: "#101820" },
    { code: "30-01", name: "Тёмный navy", hex: "#0C1428" },
    { code: "30-02", name: "Ночной синий", hex: "#101830" },
    { code: "30-03", name: "Тёмный navy-2", hex: "#141E40" },
    { code: "40-01", name: "Чёрный", hex: "#0F0F0F" },
    { code: "40-02", name: "Глубокий чёрный", hex: "#080808" },
    { code: "50-01", name: "Белый меланж", hex: "#EEEEEC" },
    { code: "50-03", name: "Светлый меланж", hex: "#E2E2E0" },
    { code: "50-04", name: "Серый меланж св.", hex: "#D0D0CE" },
    { code: "50-05", name: "Серый меланж", hex: "#BCBCBA" },
    { code: "50-07", name: "Серебро меланж", hex: "#ABABAA" },
    { code: "50-08", name: "Средний меланж", hex: "#9A9A98" },
    { code: "51-01", name: "Розовый меланж", hex: "#D8AABA" },
    { code: "51-02", name: "Голубой меланж", hex: "#A8C0D8" },
    { code: "51-03", name: "Зелёный меланж", hex: "#A0B898" },
    { code: "51-04", name: "Бежевый меланж", hex: "#D0C0A8" },
    { code: "51-05", name: "Navy меланж", hex: "#5A6070" },
    { code: "51-06", name: "Синий меланж", hex: "#7080A0" },
    { code: "51-07", name: "Серо-синий меланж", hex: "#8090A8" },
    { code: "51-08", name: "Тёмный меланж", hex: "#686868" }
  ];
  var COLOR_GROUPS = [
    { label: "Белые / Кремовые", codes: ["01-01", "01-02", "02-01", "02-02"] },
    { label: "Жёлтые / Оранжевые", codes: ["03-01", "03-02", "04-01", "04-02", "04-03", "04-04", "05-01", "05-02", "05-03"] },
    { label: "Розовые / Красные", codes: ["06-01", "06-02", "06-03", "07-01", "07-02", "08-01", "08-02", "09-01", "09-02", "09-19"] },
    { label: "Синие / Фиолетовые", codes: ["10-01", "10-02", "10-03", "11-01", "11-02", "11-03", "12-01", "12-02", "13-01", "13-02", "14-01", "14-02", "15-01", "15-02", "15-03"] },
    { label: "Зелёные / Хаки", codes: ["16-01", "16-02", "16-03", "17-01", "17-05", "18-01", "18-02", "18-03", "18-04", "18-05", "19-01", "19-02", "19-4151"] },
    { label: "Коричневые / Земля", codes: ["20-01", "20-02", "20-04", "20-05", "21-01", "21-02", "21-03", "21-04", "22-01", "22-02", "23-01", "23-02", "23-03", "24-01", "24-02", "24-03", "25-01", "25-02"] },
    { label: "Серые / Чёрные", codes: ["26-01", "26-02", "27-01", "28-01", "28-02", "28-05", "29-01", "29-02", "29-03", "30-01", "30-02", "30-03", "40-01", "40-02"] },
    { label: "Меланжи", codes: ["50-01", "50-03", "50-04", "50-05", "50-07", "50-08", "51-01", "51-02", "51-03", "51-04", "51-05", "51-06", "51-07", "51-08"] }
  ];
  var COTTONPROM_COLORS = [
    { code: "5001", name: "Белый", hex: "#FFFFFF" },
    { code: "5002", name: "Молочный", hex: "#FAF6F0" },
    { code: "5003", name: "Слоновая кость", hex: "#F5EDE0" },
    { code: "5004", name: "Бежевый светлый", hex: "#C9A882" },
    { code: "5005", name: "Бежевый", hex: "#BE9470" },
    { code: "5006", name: "Бежево-коричневый", hex: "#AA8060" },
    { code: "5007", name: "Тауп", hex: "#7D6960" },
    { code: "5008", name: "Пудровый розовый", hex: "#D4A898" },
    { code: "5009", name: "Пыльная роза", hex: "#C08878" },
    { code: "5010", name: "Серо-бежевый", hex: "#8A7870" },
    { code: "5011", name: "Серо-лиловый", hex: "#705870" },
    { code: "5012", name: "Сливовый", hex: "#685068" },
    { code: "5013", name: "Нежно-розовый", hex: "#F2C8D0" },
    { code: "5014", name: "Светло-розовый", hex: "#EEC4CC" },
    { code: "5015", name: "Розовый", hex: "#E8A8BC" },
    { code: "5016", name: "Розово-лиловый", hex: "#D898C8" },
    { code: "5017", name: "Лиловый", hex: "#C888C0" },
    { code: "5018", name: "Фуксия", hex: "#960880" },
    { code: "5019", name: "Лососевый", hex: "#EE6878" },
    { code: "5020", name: "Коралловый красный", hex: "#E84858" },
    { code: "5021", name: "Малиновый", hex: "#B01858" },
    { code: "5022", name: "Красный", hex: "#C01838" },
    { code: "5023", name: "Светло-малиновый", hex: "#C05878" },
    { code: "5024", name: "Алый", hex: "#C81030" },
    { code: "5025", name: "Бордо", hex: "#8C0020" },
    { code: "5026", name: "Тёмное бордо", hex: "#780018" },
    { code: "5027", name: "Пурпурно-коричневый", hex: "#582838" },
    { code: "5028", name: "Коричнево-серый", hex: "#5A4A40" },
    { code: "5029", name: "Тёмный шоколад", hex: "#2C1818" },
    { code: "5030", name: "Чёрно-коричневый", hex: "#200C0C" },
    { code: "5031", name: "Светлый оранжевый", hex: "#F87840" },
    { code: "5032", name: "Оранжевый", hex: "#F07000" },
    { code: "5033", name: "Карамельный", hex: "#C87830" },
    { code: "5034", name: "Тёмно-коричневый", hex: "#983800" },
    { code: "5035", name: "Лососево-розовый", hex: "#F07868" },
    { code: "5036", name: "Ярко-оранжевый", hex: "#F05800" },
    { code: "5037", name: "Кремово-жёлтый", hex: "#F5E098" },
    { code: "5038", name: "Лаймово-жёлтый", hex: "#D8E000" },
    { code: "5039", name: "Жёлтый", hex: "#F0D030" },
    { code: "5040", name: "Янтарный", hex: "#F0B000" },
    { code: "5041", name: "Золотистый", hex: "#C89800" },
    { code: "5042", name: "Лайм", hex: "#D0E038" },
    { code: "5043", name: "Салатовый", hex: "#B8D028" },
    { code: "5044", name: "Светло-зелёный", hex: "#60C038" },
    { code: "5045", name: "Зелёный", hex: "#40A828" },
    { code: "5046", name: "Изумрудный", hex: "#187838" },
    { code: "5047", name: "Тёмно-зелёный", hex: "#0C6838" },
    { code: "5048", name: "Хвойный", hex: "#084830" },
    { code: "5049", name: "Голубой ледяной", hex: "#CCE8F8" },
    { code: "5050", name: "Мятный", hex: "#A8F0D8" },
    { code: "5051", name: "Бирюзово-мятный", hex: "#70E8C0" },
    { code: "5052", name: "Бирюзовый", hex: "#30C8A0" },
    { code: "5053", name: "Изумрудно-морской", hex: "#009870" },
    { code: "5054", name: "Тёмно-морской", hex: "#004030" },
    { code: "5055", name: "Лавандово-голубой", hex: "#A8B8E8" },
    { code: "5056", name: "Ярко-голубой", hex: "#28C0E8" },
    { code: "5057", name: "Небесно-голубой", hex: "#48A8E8" },
    { code: "5058", name: "Синевато-голубой", hex: "#4870C0" },
    { code: "5059", name: "Ледяной", hex: "#C8F0F8" },
    { code: "5060", name: "Циановый", hex: "#00C8E0" },
    { code: "5061", name: "Ярко-синий", hex: "#0090D0" },
    { code: "5062", name: "Тёмно-бирюзовый", hex: "#008898" },
    { code: "5063", name: "Серо-синий", hex: "#507080" },
    { code: "5064", name: "Стальной голубой", hex: "#8098B8" },
    { code: "5065", name: "Серо-голубой", hex: "#6880A0" },
    { code: "5066", name: "Электрик", hex: "#1848D8" },
    { code: "5067", name: "Морской синий", hex: "#0050A8" },
    { code: "5068", name: "Тёмно-синий", hex: "#003888" },
    { code: "5069", name: "Морская волна", hex: "#1C5878" },
    { code: "5070", name: "Тёмно-стальной", hex: "#283848" },
    { code: "5071", name: "Ночной", hex: "#101828" },
    { code: "5072", name: "Индиго", hex: "#202870" },
    { code: "5073", name: "Светло-серый", hex: "#C8D0D4" },
    { code: "5074", name: "Тёплый серый", hex: "#A09890" },
    { code: "5075", name: "Голубовато-серый", hex: "#98B4C0" },
    { code: "5076", name: "Сине-серый", hex: "#7890A0" },
    { code: "5077", name: "Тёмно-серый", hex: "#3C4448" },
    { code: "5078", name: "Антрацит", hex: "#2C3440" },
    { code: "5079", name: "Нежно-розово-лиловый", hex: "#E8D0D8" },
    { code: "5080", name: "Сиреневый", hex: "#B0A8C8" },
    { code: "5081", name: "Светло-сиреневый", hex: "#D0B8DC" },
    { code: "5082", name: "Лавандовый", hex: "#B890C8" },
    { code: "5083", name: "Ярко-фиолетовый", hex: "#5048B8" },
    { code: "5084", name: "Фиолетовый", hex: "#7830A0" },
    { code: "5085", name: "Лилово-серый", hex: "#7C6898" },
    { code: "5086", name: "Тёмно-фиолетовый", hex: "#502870" },
    { code: "5087", name: "Оливковый", hex: "#A8A848" },
    { code: "5088", name: "Хаки-зелёный", hex: "#608858" },
    { code: "5089", name: "Хаки", hex: "#685E30" },
    { code: "5090", name: "Тёмное хаки", hex: "#545020" },
    { code: "5091", name: "Тёмно-полночный", hex: "#181C30" },
    { code: "5092", name: "Чёрный", hex: "#141010" },
    { code: "5093", name: "Меланж светлый", hex: "#D0D0CC" },
    { code: "5094", name: "Меланж серый", hex: "#B0B0A8" },
    { code: "5095", name: "Меланж тёмный", hex: "#909088" },
    { code: "5096", name: "Меланж тёмно-серый", hex: "#707068" }
  ];
  var COTTONPROM_GROUPS = [
    { label: "Белые / Кремовые", codes: ["5001", "5002", "5003"] },
    { label: "Бежевые / Коричневые", codes: ["5004", "5005", "5006", "5007", "5008", "5009", "5010", "5011", "5012"] },
    { label: "Розовые / Малиновые", codes: ["5013", "5014", "5015", "5016", "5017", "5018", "5019", "5020", "5021", "5022", "5023", "5024"] },
    { label: "Бордо / Тёмные", codes: ["5025", "5026", "5027", "5028", "5029", "5030"] },
    { label: "Оранжевые", codes: ["5031", "5032", "5033", "5034", "5035", "5036"] },
    { label: "Жёлтые", codes: ["5037", "5038", "5039", "5040", "5041", "5042"] },
    { label: "Зелёные", codes: ["5043", "5044", "5045", "5046", "5047", "5048"] },
    { label: "Бирюзовые / Мятные", codes: ["5049", "5050", "5051", "5052", "5053", "5054"] },
    { label: "Голубые", codes: ["5055", "5056", "5057", "5058", "5059", "5060"] },
    { label: "Синие", codes: ["5061", "5062", "5063", "5064", "5065", "5066", "5067", "5068", "5069", "5070", "5071", "5072"] },
    { label: "Серые / Антрацит", codes: ["5073", "5074", "5075", "5076", "5077", "5078"] },
    { label: "Сиреневые / Фиолетовые", codes: ["5079", "5080", "5081", "5082", "5083", "5084", "5085", "5086"] },
    { label: "Оливковые / Хаки", codes: ["5087", "5088", "5089", "5090"] },
    { label: "Тёмные / Чёрные", codes: ["5091", "5092"] },
    { label: "Меланж", codes: ["5093", "5094", "5095", "5096"] }
  ];

  // src/orderstudio/bridge/erpNames.ts
  var LABEL_TYPE_TO_ERP = {
    size: "Размерник",
    composition: "Составник",
    brand: "Брендовая бирка",
    care: "Бирка по уходу",
    extra: "Дополнительная бирка",
    hangtag: "Хэнгтег",
    sticker: "Стикер на упаковку",
    patch: "Флажок / патч"
  };

  // src/orderstudio/catalog/seeds.ts
  function paletteOf(prefix, colors, groups) {
    const groupIds = groups.map((_, i) => `${prefix}-${i + 1}`);
    const groupOf = (code) => {
      const i = groups.findIndex((g) => g.codes.includes(code));
      return i < 0 ? "" : groupIds[i];
    };
    return {
      groups: groups.map((g, i) => ({ id: groupIds[i], label: g.label })),
      colors: colors.map((c) => ({ code: c.code, name: c.name, hex: c.hex, group: groupOf(c.code), active: true }))
    };
  }
  var SUPPLIERS_SEED = [
    {
      id: "medastex",
      name: "Медастекс",
      isDefault: false,
      fabricSupplierNames: ["Медас"],
      active: true,
      palette: paletteOf("medastex", MEDASTEX_COLORS, COLOR_GROUPS)
    },
    {
      id: "cottonprom",
      name: "Коттонпром",
      isDefault: true,
      fabricSupplierNames: [],
      active: true,
      palette: paletteOf("cottonprom", COTTONPROM_COLORS, COTTONPROM_GROUPS)
    }
  ];
  var BRAND_MATERIALS = LABEL_CONFIG.mainLabel.materials.map((m) => ({
    key: m.key,
    name: m.name,
    priceDelta: m.priceDelta,
    active: true
  }));
  var PRICED_KINDS = {
    composition: {
      variants: [
        { id: "standard", name: "Стандартный", price: careLabelPrice("standard"), withMaterial: false, active: true },
        { id: "my-logo", name: "С логотипом", price: careLabelPrice("my-logo"), withMaterial: false, active: true },
        { id: "no-logo", name: "Без логотипа", price: careLabelPrice("no-logo"), withMaterial: false, active: true }
      ],
      materials: []
    },
    brand: {
      variants: [
        { id: "standard", name: "Стандартная", price: mainLabelPrice("standard"), withMaterial: true, active: true },
        { id: "custom", name: "Своя (дизайн клиента)", price: mainLabelPrice("custom"), withMaterial: true, active: true },
        { id: "send-own", name: "Бирка клиента — пришлёт сам", price: mainLabelPrice("send-own"), withMaterial: false, active: true }
      ],
      materials: BRAND_MATERIALS
    },
    hangtag: {
      variants: [
        { id: "standard", name: "Стандартный", price: hangTagPrice("standard"), withMaterial: false, active: true },
        { id: "custom", name: "Свой", price: hangTagPrice("custom"), withMaterial: false, active: true }
      ],
      materials: []
    }
  };
  var LABEL_LIBRARY_SEED = {
    kinds: Object.entries(LABEL_TYPE_TO_ERP).map(([type, name]) => ({
      type,
      name,
      variants: PRICED_KINDS[type]?.variants ?? [],
      materials: PRICED_KINDS[type]?.materials ?? [],
      active: true
    })),
    schemes: LABEL_CONFIG.mainLabel.placements.map((p) => ({ id: p.key, name: p.name, active: true }))
  };
  var TZ_SETTINGS_SEED = {
    footerText: "Допуск по размещению нанесения — до 2 см"
  };
  var PACK_OPTIONS_SEED = [
    { key: "none", name: "Без упаковки", price: 0 },
    { key: "bopp", name: "БОПП пакет", price: 20 },
    { key: "zip", name: "ЗИП пакет", price: 40 },
    { key: "other", name: "Другая — опишите в требованиях", price: 0 }
  ];

  // src/orderstudio/catalog/suppliers.ts
  function defaultSupplier(suppliers) {
    return suppliers.find((s) => s.isDefault) ?? suppliers[0] ?? null;
  }
  function supplierForFabric(fabric, suppliers) {
    if (!fabric) return null;
    const name = (fabric.supplier ?? "").trim();
    const bound = name ? suppliers.find((s) => s.active && s.fabricSupplierNames.some((n) => n.trim() === name)) : void 0;
    return bound ?? defaultSupplier(suppliers);
  }
  function findPaletteColor(code, suppliers, preferred) {
    const c = (code ?? "").trim();
    if (!c) return null;
    const own = preferred?.palette.colors.find((x) => x.code === c);
    if (own) return own;
    for (const s of suppliers) {
      const hit = s.palette.colors.find((x) => x.code === c);
      if (hit) return hit;
    }
    return null;
  }
  function offeredColors(supplier) {
    return supplier ? supplier.palette.colors.filter((c) => c.active) : [];
  }

  // src/orderstudio/catalog/fabricDensity.ts
  var TIER_LABELS = {
    light: "Легче",
    standard: "Стандарт",
    heavy: "Плотнее"
  };
  var STANDARD = {
    tshirts: { from: 180, to: 215 },
    longsleeves: { from: 180, to: 215 },
    polo: { from: 180, to: 215 },
    sweatshirts: { from: 320, to: 360 },
    halfzips: { from: 320, to: 360 },
    hoodies: { from: 320, to: 360 },
    ziphoodies: { from: 320, to: 360 },
    pants: { from: 320, to: 360 },
    shorts: { from: 320, to: 360 },
    bombers: { from: 320, to: 360 }
  };
  function densityTier(category, density) {
    const std = category ? STANDARD[category] : void 0;
    if (!std || !density) return null;
    if (density < std.from) return "light";
    return density > std.to ? "heavy" : "standard";
  }
  function groupByDensity(category, fabrics) {
    if (!category || !STANDARD[category]) return null;
    const order = ["light", "standard", "heavy"];
    return order.map((tier) => {
      const list = fabrics.filter((f) => (densityTier(category, f.density) ?? "standard") === tier).sort((a, b) => (a.density ?? 0) - (b.density ?? 0));
      const ds = list.map((f) => f.density).filter((d) => Boolean(d));
      const lo = Math.min(...ds);
      const hi = Math.max(...ds);
      const range = ds.length === 0 ? "" : lo === hi ? `${lo} г/м²` : `${lo}–${hi} г/м²`;
      return { tier, range, fabrics: list };
    }).filter((g) => g.fabrics.length > 0);
  }
  function colorInDensity(color, density) {
    if (!color.densities?.length || !density) return true;
    return color.densities.includes(density);
  }
  function colorDensitiesText(color) {
    return color.densities?.length ? `есть в ${[...color.densities].sort((a, b) => a - b).join(", ")} г/м²` : "";
  }

  // src/orderstudio/model/printMethods.ts
  var METHOD_LABELS = {
    silkscreen: "Шелкография",
    embroidery: "Вышивка",
    dtf: "DTF",
    heat_transfer: "Флекс / термоперенос",
    dtg: "DTG",
    sublimation: "Сублимация",
    patch: "Шевроны / нашивки",
    other: "Прочее / подряд"
  };
  var METHOD_ORDER = [
    "silkscreen",
    "embroidery",
    "dtf",
    "heat_transfer",
    "dtg",
    "sublimation",
    "patch",
    "other"
  ];
  var DEFAULT_PRINT_METHOD = "silkscreen";
  var DPI_RASTER = { good: 300, min: 150 };
  var BODIES = {
    silkscreen: { short: "Шёлк", colorMode: "spot", pantone: true, dpi: { ...DPI_RASTER }, size: { minMm: 30, maxW: 400, maxH: 500 } },
    embroidery: {
      short: "Вышивка",
      colorMode: "spot",
      pantone: true,
      detail: { minLineMm: 1, minTextMm: 4 },
      size: { minMm: 15, maxW: 300, maxH: 300 }
    },
    dtf: { short: "DTF", colorMode: "cmyk", pantone: false, dpi: { ...DPI_RASTER }, size: { minMm: 20, maxW: 450, maxH: 600 } },
    heat_transfer: { short: "Флекс", colorMode: "spot", pantone: true, dpi: { ...DPI_RASTER }, size: { minMm: 20, maxW: 400, maxH: 500 } },
    dtg: { short: "DTG", colorMode: "cmyk", pantone: false, dpi: { ...DPI_RASTER }, size: { minMm: 20, maxW: 400, maxH: 450 } },
    sublimation: { short: "Сублим.", colorMode: "cmyk", pantone: false },
    patch: { short: "Шеврон", colorMode: "spot", pantone: true },
    other: { short: "Прочее", colorMode: "cmyk", pantone: false }
  };
  var PRINT_METHOD_PROFILES = Object.fromEntries(
    METHOD_ORDER.map((m) => [m, { id: m, label: METHOD_LABELS[m], ...BODIES[m] }])
  );
  var METHOD_LEAD_DAYS = {
    silkscreen: 7,
    embroidery: 7,
    dtf: 3,
    heat_transfer: 3,
    dtg: 3,
    sublimation: 5,
    patch: 10,
    other: null
  };
  function leadDaysOf(methods) {
    const days = methods.map((m) => METHOD_LEAD_DAYS[m]).filter((d) => d !== null);
    return days.length ? Math.max(...days) : null;
  }
  function methodSizeIssue(method, w, h) {
    const size = method ? PRINT_METHOD_PROFILES[method]?.size : void 0;
    if (!size || !w || !h || w <= 0 || h <= 0) return null;
    const label = METHOD_LABELS[method];
    const mm = (v) => Math.round(v * 10) / 10;
    const now = `сейчас ${mm(w)} × ${mm(h)} мм`;
    if (Math.min(w, h) < size.minMm) {
      return { kind: "min", text: `техника «${label}»: меньшая сторона — от ${size.minMm} мм, ${now}` };
    }
    const fits = w <= size.maxW && h <= size.maxH || h <= size.maxW && w <= size.maxH;
    if (!fits) {
      return { kind: "max", text: `техника «${label}»: не больше ${size.maxW} × ${size.maxH} мм, ${now}` };
    }
    return null;
  }

  // src/orderstudio/design/catalog/pickFlat.ts
  var byId = (a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  function fitOf(item, sku) {
    return item.fit || sku?.fit || "";
  }
  function flatFitsModel(flat, item, sku) {
    const category = sku?.category;
    if (category && flat.categories.includes(category)) return true;
    if (!item.sku_code || !flat.sku_codes.includes(item.sku_code)) return false;
    return !category || flat.categories.length === 0;
  }
  function flatsForModel(catalog, item, sku) {
    return catalog.flats.filter((f) => f.active && (!sku?.category || flatFitsModel(f, item, sku))).sort(byId);
  }
  function autoPickFlat(item, sku, catalog) {
    const active = catalog.flats.filter((f) => f.active).sort(byId);
    const exact = item.sku_code ? active.find((f) => f.sku_codes.includes(item.sku_code) && flatFitsModel(f, item, sku)) : void 0;
    if (exact) return { flat: exact, source: "exact" };
    const category = sku?.category;
    if (!category) return null;
    const typical = active.filter((f) => f.typical && f.categories.includes(category));
    const fit = fitOf(item, sku);
    const byFit = fit ? typical.find((f) => f.fits.includes(fit)) : void 0;
    if (byFit) return { flat: byFit, source: "typical-fit" };
    return typical[0] ? { flat: typical[0], source: "typical-category" } : null;
  }
  function pickFlat(item, sku, catalog) {
    const stored = item.flat_id ? catalog.flats.find((f) => f.id === item.flat_id) : void 0;
    if (stored && stored.active) {
      if (flatFitsModel(stored, item, sku)) return { flat: stored, source: "item", modelChanged: false, suggested: null };
      const auto2 = autoPickFlat(item, sku, catalog);
      return { flat: stored, source: "item", modelChanged: true, suggested: auto2?.flat ?? null };
    }
    const auto = autoPickFlat(item, sku, catalog);
    return { flat: auto?.flat ?? null, source: auto?.source ?? null, modelChanged: false, suggested: null };
  }

  // src/orderstudio/model/garmentTextile.ts
  var LIGHT_MIN_LUMINANCE = 0.7;
  function luminance(hex) {
    const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
    if (!m) return null;
    const [r, g, b] = m.slice(1).map((h) => {
      const c = parseInt(h, 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  function paletteHex(label, cat, fabricCode) {
    const fabric = cat.fabricsCatalog.find((f) => f.code === fabricCode);
    const preferred = supplierForFabric(fabric, cat.suppliers);
    const code = /\(([^()]+)\)\s*$/.exec(label)?.[1] ?? label.trim();
    return findPaletteColor(code, cat.suppliers, preferred)?.hex ?? null;
  }
  function textileOfColor(label, cat, fabricCode) {
    const text = (label ?? "").trim();
    if (!text) return "white";
    const hex = paletteHex(text, cat, fabricCode);
    const lum = hex ? luminance(hex) : null;
    if (lum === null) return /^бел|^white/i.test(text) ? "white" : "color";
    return lum >= LIGHT_MIN_LUMINANCE ? "white" : "color";
  }

  // src/orderstudio/design/seed/garmentFlats.seed.json
  var garmentFlats_seed_default = {
    version: 1,
    flats: [
      {
        id: "tshirt-freefit",
        name: "Футболка FreeFit (oversized) — эталон",
        garment_type: "tshirt",
        typical: true,
        active: true,
        version: 1,
        sku_codes: [],
        categories: [
          "tshirts"
        ],
        fits: [
          "free"
        ],
        base_size: "M",
        sizes: [
          "M"
        ],
        views: [
          {
            kind: "front",
            svg_path: "flats/tshirt-freefit/v1/front.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 477.6,
                y: 118.8
              },
              center_axis_x: 477.6
            },
            print_areas: [
              {
                id: "chest",
                name: "Грудь (перед)",
                zone_id: "front",
                polygon_mm: [
                  [337.6, 198.8],
                  [617.6, 198.8],
                  [617.6, 558.8],
                  [337.6, 558.8]
                ],
                safe_inset_mm: 20
              }
            ]
          },
          {
            kind: "back",
            svg_path: "flats/tshirt-freefit/v1/back.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 472.7,
                y: 36.3
              },
              center_axis_x: 472.7
            },
            print_areas: [
              {
                id: "back",
                name: "Спина",
                zone_id: "back",
                polygon_mm: [
                  [322.7, 106.3],
                  [622.7, 106.3],
                  [622.7, 506.3],
                  [322.7, 506.3]
                ],
                safe_inset_mm: 20
              },
              {
                id: "label",
                name: "Этикетка",
                zone_id: null,
                polygon_mm: [
                  [432.7, 44.3],
                  [512.7, 44.3],
                  [512.7, 79.3],
                  [432.7, 79.3]
                ],
                safe_inset_mm: 6
              }
            ]
          }
        ]
      },
      {
        id: "tshirt-classic",
        name: "Футболка Classic",
        garment_type: "tshirt",
        typical: true,
        active: true,
        version: 1,
        sku_codes: [],
        categories: [
          "tshirts"
        ],
        fits: [
          "classic"
        ],
        base_size: "M",
        sizes: [
          "M"
        ],
        views: [
          {
            kind: "front",
            svg_path: "flats/tshirt-classic/v1/front.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 332.9,
                y: 106.7
              },
              center_axis_x: 332.9
            },
            print_areas: [
              {
                id: "front",
                name: "Грудь (перед)",
                zone_id: "front",
                polygon_mm: [
                  [182.9, 166.7],
                  [482.9, 166.7],
                  [482.9, 526.7],
                  [182.9, 526.7]
                ],
                safe_inset_mm: 20
              }
            ]
          },
          {
            kind: "back",
            svg_path: "flats/tshirt-classic/v1/back.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 317.5,
                y: 34.4
              },
              center_axis_x: 317.5
            },
            print_areas: [
              {
                id: "back",
                name: "Спина",
                zone_id: "back",
                polygon_mm: [
                  [172.5, 94.4],
                  [462.5, 94.4],
                  [462.5, 454.4],
                  [172.5, 454.4]
                ],
                safe_inset_mm: 20
              }
            ]
          }
        ]
      },
      {
        id: "tshirt-oversizecrop",
        name: "Футболка OversizeCrop",
        garment_type: "tshirt",
        typical: true,
        active: true,
        version: 1,
        sku_codes: [
          "T-006"
        ],
        categories: [
          "tshirts"
        ],
        fits: [],
        base_size: "M",
        sizes: [
          "M"
        ],
        views: [
          {
            kind: "front",
            svg_path: "flats/tshirt-oversizecrop/v1/front.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 455.4,
                y: 126.4
              },
              center_axis_x: 455.4
            },
            print_areas: [
              {
                id: "front",
                name: "Грудь (перед)",
                zone_id: "front",
                polygon_mm: [
                  [295.4, 186.4],
                  [615.4, 186.4],
                  [615.4, 526.4],
                  [295.4, 526.4]
                ],
                safe_inset_mm: 20
              }
            ]
          },
          {
            kind: "back",
            svg_path: "flats/tshirt-oversizecrop/v1/back.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 454.4,
                y: 40.9
              },
              center_axis_x: 454.4
            },
            print_areas: [
              {
                id: "back",
                name: "Спина",
                zone_id: "back",
                polygon_mm: [
                  [294.4, 100.9],
                  [614.4, 100.9],
                  [614.4, 440.9],
                  [294.4, 440.9]
                ],
                safe_inset_mm: 20
              }
            ]
          }
        ]
      },
      {
        id: "tshirt-oversize",
        name: "Футболка Oversize",
        garment_type: "tshirt",
        typical: true,
        active: true,
        version: 1,
        sku_codes: [],
        categories: [
          "tshirts"
        ],
        fits: [
          "oversize"
        ],
        base_size: "M",
        sizes: [
          "M"
        ],
        views: [
          {
            kind: "front",
            svg_path: "flats/tshirt-oversize/v1/front.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 455.4,
                y: 127.9
              },
              center_axis_x: 455.4
            },
            print_areas: [
              {
                id: "front",
                name: "Грудь (перед)",
                zone_id: "front",
                polygon_mm: [
                  [295.4, 187.9],
                  [615.4, 187.9],
                  [615.4, 577.9],
                  [295.4, 577.9]
                ],
                safe_inset_mm: 20
              }
            ]
          },
          {
            kind: "back",
            svg_path: "flats/tshirt-oversize/v1/back.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 455.4,
                y: 44.6
              },
              center_axis_x: 455.4
            },
            print_areas: [
              {
                id: "back",
                name: "Спина",
                zone_id: "back",
                polygon_mm: [
                  [295.4, 104.6],
                  [615.4, 104.6],
                  [615.4, 494.6],
                  [295.4, 494.6]
                ],
                safe_inset_mm: 20
              }
            ]
          }
        ]
      },
      {
        id: "tshirt-regular",
        name: "Футболка Regular",
        garment_type: "tshirt",
        typical: true,
        active: true,
        version: 1,
        sku_codes: [],
        categories: [
          "tshirts"
        ],
        fits: [
          "regular"
        ],
        base_size: "M",
        sizes: [
          "M"
        ],
        views: [
          {
            kind: "front",
            svg_path: "flats/tshirt-regular/v1/front.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 407.4,
                y: 120.2
              },
              center_axis_x: 407.4
            },
            print_areas: [
              {
                id: "front",
                name: "Грудь (перед)",
                zone_id: "front",
                polygon_mm: [
                  [247.4, 180.2],
                  [567.4, 180.2],
                  [567.4, 540.2],
                  [247.4, 540.2]
                ],
                safe_inset_mm: 20
              }
            ]
          },
          {
            kind: "back",
            svg_path: "flats/tshirt-regular/v1/back.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 400.8,
                y: 39.6
              },
              center_axis_x: 400.8
            },
            print_areas: [
              {
                id: "back",
                name: "Спина",
                zone_id: "back",
                polygon_mm: [
                  [240.8, 99.6],
                  [560.8, 99.6],
                  [560.8, 459.6],
                  [240.8, 459.6]
                ],
                safe_inset_mm: 20
              }
            ]
          }
        ]
      },
      {
        id: "longsleeve-classic-w",
        name: "Лонгслив Classic (жен)",
        garment_type: "longsleeve",
        typical: true,
        active: true,
        version: 1,
        sku_codes: [
          "LS-001"
        ],
        categories: [
          "longsleeves"
        ],
        fits: [
          "classic"
        ],
        base_size: "M",
        sizes: [
          "M"
        ],
        views: [
          {
            kind: "front",
            svg_path: "flats/longsleeve-classic-w/v1/front.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 479.4,
                y: 173.3
              },
              center_axis_x: 479.4
            },
            print_areas: [
              {
                id: "front",
                name: "Грудь (перед)",
                zone_id: "front",
                polygon_mm: [
                  [319.4, 233.3],
                  [639.4, 233.3],
                  [639.4, 553.3],
                  [319.4, 553.3]
                ],
                safe_inset_mm: 20
              }
            ]
          },
          {
            kind: "back",
            svg_path: "flats/longsleeve-classic-w/v1/back.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 483.2,
                y: 38.9
              },
              center_axis_x: 483.2
            },
            print_areas: [
              {
                id: "back",
                name: "Спина",
                zone_id: "back",
                polygon_mm: [
                  [323.2, 98.9],
                  [643.2, 98.9],
                  [643.2, 408.9],
                  [323.2, 408.9]
                ],
                safe_inset_mm: 20
              }
            ]
          }
        ]
      },
      {
        id: "longsleeve-freefit",
        name: "Лонгслив FreeFit",
        garment_type: "longsleeve",
        typical: true,
        active: true,
        version: 1,
        sku_codes: [],
        categories: [
          "longsleeves"
        ],
        fits: [
          "free"
        ],
        base_size: "M",
        sizes: [
          "M"
        ],
        views: [
          {
            kind: "front",
            svg_path: "flats/longsleeve-freefit/v1/front.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 639.4,
                y: 120.9
              },
              center_axis_x: 639.4
            },
            print_areas: [
              {
                id: "front",
                name: "Грудь (перед)",
                zone_id: "front",
                polygon_mm: [
                  [479.4, 180.9],
                  [799.4, 180.9],
                  [799.4, 540.9],
                  [479.4, 540.9]
                ],
                safe_inset_mm: 20
              }
            ]
          },
          {
            kind: "back",
            svg_path: "flats/longsleeve-freefit/v1/back.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 632.8,
                y: 45.9
              },
              center_axis_x: 632.8
            },
            print_areas: [
              {
                id: "back",
                name: "Спина",
                zone_id: "back",
                polygon_mm: [
                  [472.8, 105.9],
                  [792.8, 105.9],
                  [792.8, 465.9],
                  [472.8, 465.9]
                ],
                safe_inset_mm: 20
              }
            ]
          }
        ]
      },
      {
        id: "longsleeve-regular",
        name: "Лонгслив Regular",
        garment_type: "longsleeve",
        typical: true,
        active: true,
        version: 1,
        sku_codes: [],
        categories: [
          "longsleeves"
        ],
        fits: [
          "regular"
        ],
        base_size: "M",
        sizes: [
          "M"
        ],
        views: [
          {
            kind: "front",
            svg_path: "flats/longsleeve-regular/v1/front.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 554.7,
                y: 129.5
              },
              center_axis_x: 554.7
            },
            print_areas: [
              {
                id: "front",
                name: "Грудь (перед)",
                zone_id: "front",
                polygon_mm: [
                  [394.7, 189.5],
                  [714.7, 189.5],
                  [714.7, 549.5],
                  [394.7, 549.5]
                ],
                safe_inset_mm: 20
              }
            ]
          },
          {
            kind: "back",
            svg_path: "flats/longsleeve-regular/v1/back.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 550.6,
                y: 42.4
              },
              center_axis_x: 550.6
            },
            print_areas: [
              {
                id: "back",
                name: "Спина",
                zone_id: "back",
                polygon_mm: [
                  [390.6, 102.4],
                  [710.6, 102.4],
                  [710.6, 472.4],
                  [390.6, 472.4]
                ],
                safe_inset_mm: 20
              }
            ]
          }
        ]
      },
      {
        id: "longsleeve-oversize",
        name: "Лонгслив Oversize",
        garment_type: "longsleeve",
        typical: true,
        active: true,
        version: 1,
        sku_codes: [],
        categories: [
          "longsleeves"
        ],
        fits: [
          "oversize"
        ],
        base_size: "M",
        sizes: [
          "M"
        ],
        views: [
          {
            kind: "front",
            svg_path: "flats/longsleeve-oversize/v1/front.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 641.3,
                y: 124.4
              },
              center_axis_x: 641.3
            },
            print_areas: [
              {
                id: "front",
                name: "Грудь (перед)",
                zone_id: "front",
                polygon_mm: [
                  [481.3, 184.4],
                  [801.3, 184.4],
                  [801.3, 574.4],
                  [481.3, 574.4]
                ],
                safe_inset_mm: 20
              }
            ]
          },
          {
            kind: "back",
            svg_path: "flats/longsleeve-oversize/v1/back.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 639.3,
                y: 48.4
              },
              center_axis_x: 639.3
            },
            print_areas: [
              {
                id: "back",
                name: "Спина",
                zone_id: "back",
                polygon_mm: [
                  [479.3, 108.4],
                  [799.3, 108.4],
                  [799.3, 498.4],
                  [479.3, 498.4]
                ],
                safe_inset_mm: 20
              }
            ]
          }
        ]
      },
      {
        id: "sweatshirt-regular",
        name: "Свитшот Regular",
        garment_type: "sweatshirt",
        typical: true,
        active: true,
        version: 1,
        sku_codes: [],
        categories: [
          "sweatshirts"
        ],
        fits: [
          "regular"
        ],
        base_size: "M",
        sizes: [
          "M"
        ],
        views: [
          {
            kind: "front",
            svg_path: "flats/sweatshirt-regular/v1/front.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 582.6,
                y: 130
              },
              center_axis_x: 582.6
            },
            print_areas: [
              {
                id: "front",
                name: "Грудь (перед)",
                zone_id: "front",
                polygon_mm: [
                  [422.6, 190],
                  [742.6, 190],
                  [742.6, 540],
                  [422.6, 540]
                ],
                safe_inset_mm: 20
              }
            ]
          },
          {
            kind: "back",
            svg_path: "flats/sweatshirt-regular/v1/back.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 578.2,
                y: 103.1
              },
              center_axis_x: 578.2
            },
            print_areas: [
              {
                id: "back",
                name: "Спина",
                zone_id: "back",
                polygon_mm: [
                  [418.2, 163.1],
                  [738.2, 163.1],
                  [738.2, 533.1],
                  [418.2, 533.1]
                ],
                safe_inset_mm: 20
              }
            ]
          }
        ]
      },
      {
        id: "sweatshirt-classic",
        name: "Свитшот Classic",
        garment_type: "sweatshirt",
        typical: true,
        active: true,
        version: 1,
        sku_codes: [],
        categories: [
          "sweatshirts"
        ],
        fits: [
          "classic"
        ],
        base_size: "M",
        sizes: [
          "M"
        ],
        views: [
          {
            kind: "front",
            svg_path: "flats/sweatshirt-classic/v1/front.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 585.6,
                y: 133.6
              },
              center_axis_x: 585.6
            },
            print_areas: [
              {
                id: "front",
                name: "Грудь (перед)",
                zone_id: "front",
                polygon_mm: [
                  [425.6, 193.6],
                  [745.6, 193.6],
                  [745.6, 553.6],
                  [425.6, 553.6]
                ],
                safe_inset_mm: 20
              }
            ]
          },
          {
            kind: "back",
            svg_path: "flats/sweatshirt-classic/v1/back.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 581.7,
                y: 136.3
              },
              center_axis_x: 581.7
            },
            print_areas: [
              {
                id: "back",
                name: "Спина",
                zone_id: "back",
                polygon_mm: [
                  [421.7, 196.3],
                  [741.7, 196.3],
                  [741.7, 586.3],
                  [421.7, 586.3]
                ],
                safe_inset_mm: 20
              }
            ]
          }
        ]
      },
      {
        id: "sweatshirt-oversize",
        name: "Свитшот Oversize",
        garment_type: "sweatshirt",
        typical: true,
        active: true,
        version: 1,
        sku_codes: [],
        categories: [
          "sweatshirts"
        ],
        fits: [
          "oversize"
        ],
        base_size: "M",
        sizes: [
          "M"
        ],
        views: [
          {
            kind: "front",
            svg_path: "flats/sweatshirt-oversize/v1/front.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 597.1,
                y: 148.3
              },
              center_axis_x: 597.1
            },
            print_areas: [
              {
                id: "front",
                name: "Грудь (перед)",
                zone_id: "front",
                polygon_mm: [
                  [437.1, 208.3],
                  [757.1, 208.3],
                  [757.1, 568.3],
                  [437.1, 568.3]
                ],
                safe_inset_mm: 20
              }
            ]
          },
          {
            kind: "back",
            svg_path: "flats/sweatshirt-oversize/v1/back.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 597.1,
                y: 156.3
              },
              center_axis_x: 597.1
            },
            print_areas: [
              {
                id: "back",
                name: "Спина",
                zone_id: "back",
                polygon_mm: [
                  [437.1, 216.3],
                  [757.1, 216.3],
                  [757.1, 606.3],
                  [437.1, 606.3]
                ],
                safe_inset_mm: 20
              }
            ]
          }
        ]
      },
      {
        id: "sweatshirt-freefit",
        name: "Свитшот FreeFit",
        garment_type: "sweatshirt",
        typical: true,
        active: true,
        version: 1,
        sku_codes: [],
        categories: [
          "sweatshirts"
        ],
        fits: [
          "free"
        ],
        base_size: "M",
        sizes: [
          "M"
        ],
        views: [
          {
            kind: "front",
            svg_path: "flats/sweatshirt-freefit/v1/front.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 858.5,
                y: 125.3
              },
              center_axis_x: 858.5
            },
            print_areas: [
              {
                id: "front",
                name: "Грудь (перед)",
                zone_id: "front",
                polygon_mm: [
                  [698.5, 185.3],
                  [1018.5, 185.3],
                  [1018.5, 545.3],
                  [698.5, 545.3]
                ],
                safe_inset_mm: 20
              }
            ]
          },
          {
            kind: "back",
            svg_path: "flats/sweatshirt-freefit/v1/back.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 854.4,
                y: 156
              },
              center_axis_x: 854.4
            },
            print_areas: [
              {
                id: "back",
                name: "Спина",
                zone_id: "back",
                polygon_mm: [
                  [694.4, 216],
                  [1014.4, 216],
                  [1014.4, 616],
                  [694.4, 616]
                ],
                safe_inset_mm: 20
              }
            ]
          }
        ]
      },
      {
        id: "hoodie-regular",
        name: "Худи Regular",
        garment_type: "hoodie",
        typical: true,
        active: true,
        version: 1,
        sku_codes: [],
        categories: [
          "hoodies"
        ],
        fits: [
          "regular"
        ],
        base_size: "M",
        sizes: [
          "M"
        ],
        views: [
          {
            kind: "front",
            svg_path: "flats/hoodie-regular/v1/front.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 561.4,
                y: 230
              },
              center_axis_x: 561.4
            },
            print_areas: [
              {
                id: "front",
                name: "Грудь (перед)",
                zone_id: "front",
                polygon_mm: [
                  [401.4, 290],
                  [721.4, 290],
                  [721.4, 690],
                  [401.4, 690]
                ],
                safe_inset_mm: 20
              }
            ]
          },
          {
            kind: "back",
            svg_path: "flats/hoodie-regular/v1/back.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 558.7,
                y: 80.5
              },
              center_axis_x: 558.7
            },
            print_areas: [
              {
                id: "back",
                name: "Спина",
                zone_id: "back",
                polygon_mm: [
                  [398.7, 140.5],
                  [718.7, 140.5],
                  [718.7, 520.5],
                  [398.7, 520.5]
                ],
                safe_inset_mm: 20
              }
            ]
          }
        ]
      },
      {
        id: "hoodie-freefit",
        name: "Худи FreeFit",
        garment_type: "hoodie",
        typical: true,
        active: true,
        version: 1,
        sku_codes: [],
        categories: [
          "hoodies"
        ],
        fits: [
          "free"
        ],
        base_size: "M",
        sizes: [
          "M"
        ],
        views: [
          {
            kind: "front",
            svg_path: "flats/hoodie-freefit/v1/front.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 581,
                y: 234.6
              },
              center_axis_x: 581
            },
            print_areas: [
              {
                id: "front",
                name: "Грудь (перед)",
                zone_id: "front",
                polygon_mm: [
                  [421, 294.6],
                  [741, 294.6],
                  [741, 694.6],
                  [421, 694.6]
                ],
                safe_inset_mm: 20
              }
            ]
          },
          {
            kind: "back",
            svg_path: "flats/hoodie-freefit/v1/back.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 581.9,
                y: 82.3
              },
              center_axis_x: 581.9
            },
            print_areas: [
              {
                id: "back",
                name: "Спина",
                zone_id: "back",
                polygon_mm: [
                  [421.9, 142.3],
                  [741.9, 142.3],
                  [741.9, 522.3],
                  [421.9, 522.3]
                ],
                safe_inset_mm: 20
              }
            ]
          }
        ]
      },
      {
        id: "hoodie-oversize",
        name: "Худи Oversize",
        garment_type: "hoodie",
        typical: true,
        active: true,
        version: 1,
        sku_codes: [],
        categories: [
          "hoodies"
        ],
        fits: [
          "oversize"
        ],
        base_size: "M",
        sizes: [
          "M"
        ],
        views: [
          {
            kind: "front",
            svg_path: "flats/hoodie-oversize/v1/front.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 624.7,
                y: 263.8
              },
              center_axis_x: 624.7
            },
            print_areas: [
              {
                id: "front",
                name: "Грудь (перед)",
                zone_id: "front",
                polygon_mm: [
                  [464.7, 323.8],
                  [784.7, 323.8],
                  [784.7, 723.8],
                  [464.7, 723.8]
                ],
                safe_inset_mm: 20
              }
            ]
          },
          {
            kind: "back",
            svg_path: "flats/hoodie-oversize/v1/back.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 807.6,
                y: 91.3
              },
              center_axis_x: 807.6
            },
            print_areas: [
              {
                id: "back",
                name: "Спина",
                zone_id: "back",
                polygon_mm: [
                  [647.6, 151.3],
                  [967.6, 151.3],
                  [967.6, 541.3],
                  [647.6, 541.3]
                ],
                safe_inset_mm: 20
              }
            ]
          }
        ]
      },
      {
        id: "hoodie-classic",
        name: "Худи Classic",
        garment_type: "hoodie",
        typical: true,
        active: true,
        version: 1,
        sku_codes: [],
        categories: [
          "hoodies"
        ],
        fits: [
          "classic"
        ],
        base_size: "M",
        sizes: [
          "M"
        ],
        views: [
          {
            kind: "front",
            svg_path: "flats/hoodie-classic/v1/front.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 565.6,
                y: 230
              },
              center_axis_x: 565.6
            },
            print_areas: [
              {
                id: "front",
                name: "Грудь (перед)",
                zone_id: "front",
                polygon_mm: [
                  [405.6, 290],
                  [725.6, 290],
                  [725.6, 690],
                  [405.6, 690]
                ],
                safe_inset_mm: 20
              }
            ]
          },
          {
            kind: "back",
            svg_path: "flats/hoodie-classic/v1/back.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 562,
                y: 81.8
              },
              center_axis_x: 562
            },
            print_areas: [
              {
                id: "back",
                name: "Спина",
                zone_id: "back",
                polygon_mm: [
                  [402, 141.8],
                  [722, 141.8],
                  [722, 531.8],
                  [402, 531.8]
                ],
                safe_inset_mm: 20
              }
            ]
          }
        ]
      },
      {
        id: "hoodie-reglan",
        name: "Худи Reglan",
        garment_type: "hoodie",
        typical: true,
        active: true,
        version: 1,
        sku_codes: [
          "H-005"
        ],
        categories: [
          "hoodies"
        ],
        fits: [],
        base_size: "M",
        sizes: [
          "M"
        ],
        views: [
          {
            kind: "front",
            svg_path: "flats/hoodie-reglan/v1/front.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 862.2,
                y: 230
              },
              center_axis_x: 862.2
            },
            print_areas: [
              {
                id: "front",
                name: "Грудь (перед)",
                zone_id: "front",
                polygon_mm: [
                  [702.2, 290],
                  [1022.2, 290],
                  [1022.2, 690],
                  [702.2, 690]
                ],
                safe_inset_mm: 20
              }
            ]
          },
          {
            kind: "back",
            svg_path: "flats/hoodie-reglan/v1/back.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 838.9,
                y: 87.1
              },
              center_axis_x: 838.9
            },
            print_areas: [
              {
                id: "back",
                name: "Спина",
                zone_id: "back",
                polygon_mm: [
                  [678.9, 147.1],
                  [998.9, 147.1],
                  [998.9, 527.1],
                  [678.9, 527.1]
                ],
                safe_inset_mm: 20
              }
            ]
          }
        ]
      },
      {
        id: "zip-hoodie-regular",
        name: "Зип-худи Regular",
        garment_type: "zip_hoodie",
        typical: true,
        active: true,
        version: 1,
        sku_codes: [],
        categories: [
          "ziphoodies"
        ],
        fits: [
          "regular"
        ],
        base_size: "M",
        sizes: [
          "M"
        ],
        views: [
          {
            kind: "front",
            svg_path: "flats/zip-hoodie-regular/v1/front.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 552.7,
                y: 230
              },
              center_axis_x: 552.7
            },
            print_areas: [
              {
                id: "front",
                name: "Грудь (перед)",
                zone_id: "front",
                polygon_mm: [
                  [392.7, 290],
                  [712.7, 290],
                  [712.7, 690],
                  [392.7, 690]
                ],
                safe_inset_mm: 20
              }
            ]
          },
          {
            kind: "back",
            svg_path: "flats/zip-hoodie-regular/v1/back.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 552.7,
                y: 81.1
              },
              center_axis_x: 552.7
            },
            print_areas: [
              {
                id: "back",
                name: "Спина",
                zone_id: "back",
                polygon_mm: [
                  [392.7, 141.1],
                  [712.7, 141.1],
                  [712.7, 521.1],
                  [392.7, 521.1]
                ],
                safe_inset_mm: 20
              }
            ]
          }
        ]
      },
      {
        id: "zip-hoodie-freefit",
        name: "Зип-худи FreeFit",
        garment_type: "zip_hoodie",
        typical: true,
        active: true,
        version: 1,
        sku_codes: [],
        categories: [
          "ziphoodies"
        ],
        fits: [
          "free"
        ],
        base_size: "M",
        sizes: [
          "M"
        ],
        views: [
          {
            kind: "front",
            svg_path: "flats/zip-hoodie-freefit/v1/front.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 578.3,
                y: 234.6
              },
              center_axis_x: 578.3
            },
            print_areas: [
              {
                id: "front",
                name: "Грудь (перед)",
                zone_id: "front",
                polygon_mm: [
                  [418.3, 294.6],
                  [738.3, 294.6],
                  [738.3, 694.6],
                  [418.3, 694.6]
                ],
                safe_inset_mm: 20
              }
            ]
          },
          {
            kind: "back",
            svg_path: "flats/zip-hoodie-freefit/v1/back.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 579.5,
                y: 104.7
              },
              center_axis_x: 579.5
            },
            print_areas: [
              {
                id: "back",
                name: "Спина",
                zone_id: "back",
                polygon_mm: [
                  [419.5, 164.7],
                  [739.5, 164.7],
                  [739.5, 554.7],
                  [419.5, 554.7]
                ],
                safe_inset_mm: 20
              }
            ]
          }
        ]
      },
      {
        id: "zip-hoodie-oversize",
        name: "Зип-худи Oversize",
        garment_type: "zip_hoodie",
        typical: true,
        active: true,
        version: 1,
        sku_codes: [],
        categories: [
          "ziphoodies"
        ],
        fits: [
          "oversize"
        ],
        base_size: "M",
        sizes: [
          "M"
        ],
        views: [
          {
            kind: "front",
            svg_path: "flats/zip-hoodie-oversize/v1/front.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 842.2,
                y: 264.8
              },
              center_axis_x: 842.2
            },
            print_areas: [
              {
                id: "front",
                name: "Грудь (перед)",
                zone_id: "front",
                polygon_mm: [
                  [682.2, 324.8],
                  [1002.2, 324.8],
                  [1002.2, 724.8],
                  [682.2, 724.8]
                ],
                safe_inset_mm: 20
              }
            ]
          },
          {
            kind: "back",
            svg_path: "flats/zip-hoodie-oversize/v1/back.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 840.8,
                y: 86.5
              },
              center_axis_x: 840.8
            },
            print_areas: [
              {
                id: "back",
                name: "Спина",
                zone_id: "back",
                polygon_mm: [
                  [680.8, 146.5],
                  [1000.8, 146.5],
                  [1000.8, 516.5],
                  [680.8, 516.5]
                ],
                safe_inset_mm: 20
              }
            ]
          }
        ]
      },
      {
        id: "half-zip-regular",
        name: "Халф-зип Regular",
        garment_type: "half_zip",
        typical: true,
        active: true,
        version: 1,
        sku_codes: [],
        categories: [
          "halfzips"
        ],
        fits: [
          "regular"
        ],
        base_size: "M",
        sizes: [
          "M"
        ],
        views: [
          {
            kind: "front",
            svg_path: "flats/half-zip-regular/v1/front.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 622.9,
                y: 159.6
              },
              center_axis_x: 622.9
            },
            print_areas: [
              {
                id: "front",
                name: "Грудь (перед)",
                zone_id: "front",
                polygon_mm: [
                  [462.9, 219.6],
                  [782.9, 219.6],
                  [782.9, 599.6],
                  [462.9, 599.6]
                ],
                safe_inset_mm: 20
              }
            ]
          },
          {
            kind: "back",
            svg_path: "flats/half-zip-regular/v1/back.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 629.9,
                y: 98.1
              },
              center_axis_x: 629.9
            },
            print_areas: [
              {
                id: "back",
                name: "Спина",
                zone_id: "back",
                polygon_mm: [
                  [469.9, 158.1],
                  [789.9, 158.1],
                  [789.9, 538.1],
                  [469.9, 538.1]
                ],
                safe_inset_mm: 20
              }
            ]
          }
        ]
      },
      {
        id: "half-zip-freefit",
        name: "Халф-зип FreeFit",
        garment_type: "half_zip",
        typical: true,
        active: true,
        version: 1,
        sku_codes: [],
        categories: [
          "halfzips"
        ],
        fits: [
          "free"
        ],
        base_size: "M",
        sizes: [
          "M"
        ],
        views: [
          {
            kind: "front",
            svg_path: "flats/half-zip-freefit/v1/front.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 642.1,
                y: 159.6
              },
              center_axis_x: 642.1
            },
            print_areas: [
              {
                id: "front",
                name: "Грудь (перед)",
                zone_id: "front",
                polygon_mm: [
                  [482.1, 219.6],
                  [802.1, 219.6],
                  [802.1, 609.6],
                  [482.1, 609.6]
                ],
                safe_inset_mm: 20
              }
            ]
          },
          {
            kind: "back",
            svg_path: "flats/half-zip-freefit/v1/back.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 649.5,
                y: 98.1
              },
              center_axis_x: 649.5
            },
            print_areas: [
              {
                id: "back",
                name: "Спина",
                zone_id: "back",
                polygon_mm: [
                  [489.5, 158.1],
                  [809.5, 158.1],
                  [809.5, 538.1],
                  [489.5, 538.1]
                ],
                safe_inset_mm: 20
              }
            ]
          }
        ]
      },
      {
        id: "half-zip-oversize",
        name: "Халф-зип Oversize",
        garment_type: "half_zip",
        typical: true,
        active: true,
        version: 1,
        sku_codes: [],
        categories: [
          "halfzips"
        ],
        fits: [
          "oversize"
        ],
        base_size: "M",
        sizes: [
          "M"
        ],
        views: [
          {
            kind: "front",
            svg_path: "flats/half-zip-oversize/v1/front.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 824.8,
                y: 186.5
              },
              center_axis_x: 824.8
            },
            print_areas: [
              {
                id: "front",
                name: "Грудь (перед)",
                zone_id: "front",
                polygon_mm: [
                  [664.8, 246.5],
                  [984.8, 246.5],
                  [984.8, 646.5],
                  [664.8, 646.5]
                ],
                safe_inset_mm: 20
              }
            ]
          },
          {
            kind: "back",
            svg_path: "flats/half-zip-oversize/v1/back.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 827,
                y: 98.1
              },
              center_axis_x: 827
            },
            print_areas: [
              {
                id: "back",
                name: "Спина",
                zone_id: "back",
                polygon_mm: [
                  [667, 158.1],
                  [987, 158.1],
                  [987, 548.1],
                  [667, 548.1]
                ],
                safe_inset_mm: 20
              }
            ]
          }
        ]
      },
      {
        id: "bomber-zip",
        name: "Бомбер Зип",
        garment_type: "bomber",
        typical: true,
        active: true,
        version: 1,
        sku_codes: [
          "BM-002"
        ],
        categories: [
          "bombers"
        ],
        fits: [],
        base_size: "M",
        sizes: [
          "M"
        ],
        views: [
          {
            kind: "front",
            svg_path: "flats/bomber-zip/v1/front.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 771.8,
                y: 226.9
              },
              center_axis_x: 771.8
            },
            print_areas: [
              {
                id: "front",
                name: "Грудь (перед)",
                zone_id: "front",
                polygon_mm: [
                  [611.8, 286.9],
                  [931.8, 286.9],
                  [931.8, 666.9],
                  [611.8, 666.9]
                ],
                safe_inset_mm: 20
              }
            ]
          },
          {
            kind: "back",
            svg_path: "flats/bomber-zip/v1/back.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 771.8,
                y: 60
              },
              center_axis_x: 771.8
            },
            print_areas: [
              {
                id: "back",
                name: "Спина",
                zone_id: "back",
                polygon_mm: [
                  [611.8, 120],
                  [931.8, 120],
                  [931.8, 490],
                  [611.8, 490]
                ],
                safe_inset_mm: 20
              }
            ]
          }
        ]
      },
      {
        id: "bomber-basic",
        name: "Бомбер Basic",
        garment_type: "bomber",
        typical: true,
        active: true,
        version: 1,
        sku_codes: [
          "BM-001"
        ],
        categories: [
          "bombers"
        ],
        fits: [],
        base_size: "M",
        sizes: [
          "M"
        ],
        views: [
          {
            kind: "front",
            svg_path: "flats/bomber-basic/v1/front.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 764.2,
                y: 238.7
              },
              center_axis_x: 764.2
            },
            print_areas: [
              {
                id: "front",
                name: "Грудь (перед)",
                zone_id: "front",
                polygon_mm: [
                  [604.2, 298.7],
                  [924.2, 298.7],
                  [924.2, 698.7],
                  [604.2, 698.7]
                ],
                safe_inset_mm: 20
              }
            ]
          },
          {
            kind: "back",
            svg_path: "flats/bomber-basic/v1/back.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 771.8,
                y: 60
              },
              center_axis_x: 771.8
            },
            print_areas: [
              {
                id: "back",
                name: "Спина",
                zone_id: "back",
                polygon_mm: [
                  [611.8, 120],
                  [931.8, 120],
                  [931.8, 480],
                  [611.8, 480]
                ],
                safe_inset_mm: 20
              }
            ]
          }
        ]
      },
      {
        id: "olympic-freefit",
        name: "Олимпийка FreeFit",
        garment_type: "olympic",
        typical: true,
        active: true,
        version: 1,
        sku_codes: [
          "OL-001"
        ],
        categories: [
          "polo"
        ],
        fits: [
          "free"
        ],
        base_size: "M",
        sizes: [
          "M"
        ],
        views: [
          {
            kind: "front",
            svg_path: "flats/olympic-freefit/v1/front.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 659,
                y: 217.3
              },
              center_axis_x: 659
            },
            print_areas: [
              {
                id: "front",
                name: "Грудь (перед)",
                zone_id: "front",
                polygon_mm: [
                  [499, 277.3],
                  [819, 277.3],
                  [819, 637.3],
                  [499, 637.3]
                ],
                safe_inset_mm: 20
              }
            ]
          },
          {
            kind: "back",
            svg_path: "flats/olympic-freefit/v1/back.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 666.5,
                y: 192.3
              },
              center_axis_x: 666.5
            },
            print_areas: [
              {
                id: "back",
                name: "Спина",
                zone_id: "back",
                polygon_mm: [
                  [506.5, 252.3],
                  [826.5, 252.3],
                  [826.5, 602.3],
                  [506.5, 602.3]
                ],
                safe_inset_mm: 20
              }
            ]
          }
        ]
      },
      {
        id: "polo-regular",
        name: "Поло Regular",
        garment_type: "polo",
        typical: true,
        active: true,
        version: 1,
        sku_codes: [],
        categories: [
          "polo"
        ],
        fits: [
          "regular"
        ],
        base_size: "M",
        sizes: [
          "M"
        ],
        views: [
          {
            kind: "front",
            svg_path: "flats/polo-regular/v1/front.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 662,
                y: 211
              },
              center_axis_x: 662
            },
            print_areas: [
              {
                id: "front",
                name: "Грудь (перед)",
                zone_id: "front",
                polygon_mm: [
                  [502, 271],
                  [822, 271],
                  [822, 621],
                  [502, 621]
                ],
                safe_inset_mm: 20
              }
            ]
          },
          {
            kind: "back",
            svg_path: "flats/polo-regular/v1/back.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 582.9,
                y: 74.4
              },
              center_axis_x: 582.9
            },
            print_areas: [
              {
                id: "back",
                name: "Спина",
                zone_id: "back",
                polygon_mm: [
                  [422.9, 134.4],
                  [742.9, 134.4],
                  [742.9, 484.4],
                  [422.9, 484.4]
                ],
                safe_inset_mm: 20
              }
            ]
          }
        ]
      },
      {
        id: "polo-oversize",
        name: "Поло Oversize",
        garment_type: "polo",
        typical: true,
        active: true,
        version: 1,
        sku_codes: [],
        categories: [
          "polo"
        ],
        fits: [
          "oversize"
        ],
        base_size: "M",
        sizes: [
          "M"
        ],
        views: [
          {
            kind: "front",
            svg_path: "flats/polo-oversize/v1/front.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 699,
                y: 222.9
              },
              center_axis_x: 699
            },
            print_areas: [
              {
                id: "front",
                name: "Грудь (перед)",
                zone_id: "front",
                polygon_mm: [
                  [539, 282.9],
                  [859, 282.9],
                  [859, 672.9],
                  [539, 672.9]
                ],
                safe_inset_mm: 20
              }
            ]
          },
          {
            kind: "back",
            svg_path: "flats/polo-oversize/v1/back.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 697.2,
                y: 69
              },
              center_axis_x: 697.2
            },
            print_areas: [
              {
                id: "back",
                name: "Спина",
                zone_id: "back",
                polygon_mm: [
                  [537.2, 129],
                  [857.2, 129],
                  [857.2, 519],
                  [537.2, 519]
                ],
                safe_inset_mm: 20
              }
            ]
          }
        ]
      },
      {
        id: "pants-freefit",
        name: "Брюки FreeFit (муж)",
        garment_type: "pants",
        typical: true,
        active: true,
        version: 1,
        sku_codes: [],
        categories: [
          "pants"
        ],
        fits: [
          "free"
        ],
        base_size: "M",
        sizes: [
          "M"
        ],
        views: [
          {
            kind: "front",
            svg_path: "flats/pants-freefit/v1/front.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 407.6,
                y: 65.9
              },
              center_axis_x: 407.6
            },
            print_areas: [
              {
                id: "front",
                name: "Штанина перед",
                zone_id: "pants-front",
                polygon_mm: [
                  [247.6, 125.9],
                  [567.6, 125.9],
                  [567.6, 525.9],
                  [247.6, 525.9]
                ],
                safe_inset_mm: 20
              }
            ]
          },
          {
            kind: "back",
            svg_path: "flats/pants-freefit/v1/back.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 422.9,
                y: 65.9
              },
              center_axis_x: 422.9
            },
            print_areas: [
              {
                id: "back",
                name: "Штанина зад",
                zone_id: "pants-back",
                polygon_mm: [
                  [262.9, 125.9],
                  [582.9, 125.9],
                  [582.9, 525.9],
                  [262.9, 525.9]
                ],
                safe_inset_mm: 20
              }
            ]
          }
        ]
      },
      {
        id: "pants-regular",
        name: "Брюки Regular (муж)",
        garment_type: "pants",
        typical: true,
        active: true,
        version: 1,
        sku_codes: [],
        categories: [
          "pants"
        ],
        fits: [
          "regular"
        ],
        base_size: "M",
        sizes: [
          "M"
        ],
        views: [
          {
            kind: "front",
            svg_path: "flats/pants-regular/v1/front.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 361.2,
                y: 340.5
              },
              center_axis_x: 361.2
            },
            print_areas: [
              {
                id: "front",
                name: "Штанина перед",
                zone_id: "pants-front",
                polygon_mm: [
                  [201.2, 400.5],
                  [521.2, 400.5],
                  [521.2, 800.5],
                  [201.2, 800.5]
                ],
                safe_inset_mm: 20
              }
            ]
          },
          {
            kind: "back",
            svg_path: "flats/pants-regular/v1/back.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 382.2,
                y: 65.9
              },
              center_axis_x: 382.2
            },
            print_areas: [
              {
                id: "back",
                name: "Штанина зад",
                zone_id: "pants-back",
                polygon_mm: [
                  [222.2, 125.9],
                  [542.2, 125.9],
                  [542.2, 525.9],
                  [222.2, 525.9]
                ],
                safe_inset_mm: 20
              }
            ]
          }
        ]
      },
      {
        id: "pants-women",
        name: "Брюки женские",
        garment_type: "pants",
        typical: true,
        active: true,
        version: 1,
        sku_codes: [
          "P-001",
          "P-002"
        ],
        categories: [
          "pants"
        ],
        fits: [],
        base_size: "M",
        sizes: [
          "M"
        ],
        views: [
          {
            kind: "front",
            svg_path: "flats/pants-women/v1/front.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 400.8,
                y: 65.9
              },
              center_axis_x: 400.8
            },
            print_areas: [
              {
                id: "front",
                name: "Штанина перед",
                zone_id: "pants-front",
                polygon_mm: [
                  [240.8, 125.9],
                  [560.8, 125.9],
                  [560.8, 525.9],
                  [240.8, 525.9]
                ],
                safe_inset_mm: 20
              }
            ]
          },
          {
            kind: "back",
            svg_path: "flats/pants-women/v1/back.svg",
            scale_mm_per_unit: 1,
            anchors: {
              neckline_point: {
                x: 415.2,
                y: 326.1
              },
              center_axis_x: 415.2
            },
            print_areas: [
              {
                id: "back",
                name: "Штанина зад",
                zone_id: "pants-back",
                polygon_mm: [
                  [255.2, 386.1],
                  [575.2, 386.1],
                  [575.2, 786.1],
                  [255.2, 786.1]
                ],
                safe_inset_mm: 20
              }
            ]
          }
        ]
      },
      {
        id: "shopper-classic",
        name: "Шоппер Classic",
        garment_type: "shopper",
        typical: true,
        active: true,
        version: 1,
        sku_codes: [
          "BAG-001"
        ],
        categories: [
          "accessories"
        ],
        fits: [],
        base_size: "ONE SIZE",
        sizes: [
          "ONE SIZE"
        ],
        views: [
          {
            kind: "front",
            svg_path: "flats/shopper-classic/v1/front.svg",
            scale_mm_per_unit: 1,
            anchors: {
              center_axis_x: 175
            },
            print_areas: [
              {
                id: "front",
                name: "Сторона A",
                zone_id: "side-a",
                polygon_mm: [
                  [95, 191],
                  [255, 191],
                  [255, 521],
                  [95, 521]
                ],
                safe_inset_mm: 20
              }
            ]
          }
        ]
      },
      {
        id: "shopper-composite",
        name: "Шоппер Composite",
        garment_type: "shopper",
        typical: true,
        active: true,
        version: 1,
        sku_codes: [
          "BAG-002"
        ],
        categories: [
          "accessories"
        ],
        fits: [],
        base_size: "ONE SIZE",
        sizes: [
          "ONE SIZE"
        ],
        views: [
          {
            kind: "front",
            svg_path: "flats/shopper-composite/v1/front.svg",
            scale_mm_per_unit: 1,
            anchors: {
              center_axis_x: 225
            },
            print_areas: [
              {
                id: "front",
                name: "Сторона A",
                zone_id: "side-a",
                polygon_mm: [
                  [125, 182],
                  [325, 182],
                  [325, 482],
                  [125, 482]
                ],
                safe_inset_mm: 20
              }
            ]
          }
        ]
      },
      {
        id: "shopper-horizontal",
        name: "Шоппер Horizontal",
        garment_type: "shopper",
        typical: true,
        active: true,
        version: 1,
        sku_codes: [
          "BAG-004"
        ],
        categories: [
          "accessories"
        ],
        fits: [],
        base_size: "ONE SIZE",
        sizes: [
          "ONE SIZE"
        ],
        views: [
          {
            kind: "front",
            svg_path: "flats/shopper-horizontal/v1/front.svg",
            scale_mm_per_unit: 1,
            anchors: {
              center_axis_x: 275
            },
            print_areas: [
              {
                id: "front",
                name: "Сторона A",
                zone_id: "side-a",
                polygon_mm: [
                  [150, 185],
                  [400, 185],
                  [400, 495],
                  [150, 495]
                ],
                safe_inset_mm: 20
              }
            ]
          }
        ]
      }
    ]
  };

  // src/orderstudio/design/geometry/view.ts
  var STANDARD_PLACEMENT = {
    chestBelowNecklineMm: 75,
    leftChestBelowNecklineMm: 60,
    leftChestFromCenterMm: 89,
    backBelowNecklineMm: 75
  };

  // src/erp/data/departments.ts
  var DEPARTMENTS = [
    { code: "supply", name: "Закупка", type: "supply", order: 10 },
    { code: "logistics", name: "Логистика", type: "logistics", order: 20 },
    { code: "experimental", name: "Экспериментальный цех", type: "experimental", order: 30 },
    { code: "warehouse", name: "Склад", type: "warehouse", order: 40 },
    { code: "cutting", name: "Закройный цех", type: "cutting", order: 50 },
    { code: "silkscreen", name: "Цех шелкографии", type: "silkscreen", order: 60, is_branding: true },
    { code: "dtf", name: "Цех ДТФ", type: "dtf", order: 61, is_branding: true },
    { code: "embroidery", name: "Цех вышивки", type: "embroidery", order: 62, is_branding: true },
    /*
        УЧАСТКА DTG БОЛЬШЕ НЕТ (правки заказчика 07.09, п. 17: «Полностью убрать
        DTG из ERP: удалить раздел из меню, убрать DTG из цехов, этапов
        и маршрутов производства. В заказах этап DTG не создавать»). Заведён он
        был правками 20.08 и прожил меньше трёх недель: на боевой базе к 07.09
        у него два ЗАКРЫТЫХ этапа на тестовых заказах, одно нанесение и ноль
        сотрудников.
    
        Сам цех в базе не удаляется, а деактивируется (`active = false`, как ОТК
        10.08): на него ссылаются те два этапа, и DELETE упёрся бы во внешний ключ,
        а история заказа обязана остаться читаемой. Из меню он уходит сам —
        группа «Цеха» строится из `departments.filter(d => d.active …)`.
      */
    { code: "sewing", name: "Швейный цех", type: "sewing", order: 70 },
    { code: "vto", name: "ВТО цех", type: "vto", order: 80 },
    { code: "qc", name: "ОТК", type: "qc", order: 85 },
    { code: "warehouse_fg", name: "Склад готовой продукции", type: "warehouse_fg", order: 90 },
    /**
     * «Подряд» заведён правками 21.08: документ просит отдельный участок в списке
     * участков, при выборе которого исполнитель определяется сам. Это НЕ наш цех
     * и не подрядчик как компания — это место в маршруте, где работу делают
     * снаружи; имя подрядчика и операция живут в самом этапе.
     *
     * Непроизводственный намеренно: задача подряда видна только во вкладке
     * «Подряд» — в очередь, канбан, план и загрузку она не попадает.
     */
    { code: "outsource", name: "Подряд", type: "outsource", order: 95 }
  ];
  var DEPT_SHORT_NAMES = {
    supply: "Закупка",
    logistics: "Логистика",
    experimental: "Эксперим.",
    warehouse: "Склад",
    cutting: "Закрой",
    silkscreen: "Шелкография",
    dtf: "ДТФ",
    embroidery: "Вышивка",
    vto: "ВТО",
    qc: "ОТК",
    warehouse_fg: "Склад ГП",
    outsource: "Подряд"
  };

  // ../private/mockups/proto/real-entry.ts
  var GARMENT_FLATS = garmentFlats_seed_default;
  return __toCommonJS(real_entry_exports);
})();
