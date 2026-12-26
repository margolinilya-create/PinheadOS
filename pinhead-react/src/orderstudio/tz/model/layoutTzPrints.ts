/**
 * Раскладка ТЗ: бирки, страницы нанесений и заметки (веха 6+7, задача 2).
 *
 * - Бирки — карточки по три в ряд: вид и вариант, превью, место и размер, схема притачивания
 *   (название и картинка), комментарий; отметки «размерник / составник бланк».
 * - Нанесение № N — страница на каждое: параметры, мокап вида со всеми
 *   печатями (рисует движок), превью макета, сетка по 3 строки, «После проверки».
 * - Заметки — сетка 2 × 2 карточек на страницу, ссылка кликабельна только
 *   после `isSafeHttpUrl` (`linkSafe`).
 * - Лист размещения (веха 5в, Э7) — при двух нанесениях и больше: все виды со
 *   всеми нанесениями (номера на плашках) и сводная таблица. Строится только из
 *   полей документа, поэтому хэш ТЗ и проверка запуска (`bridge/tzCheck`) не
 *   меняются: прежние PDF остаются верными, новые несут лист.
 */
import {
  BOTTOM, CONTENT_W, GAP, MARGIN, add, ensure, newPage, row, textIn, type Pager,
} from './layoutPager';
import { gridTable } from './layoutGrid';
import type { TzDoc, TzLabel, TzMockupRef, TzNoteCard, TzPrintPage } from './tzDocTypes';

const LABELS_TITLE = 'Параметры бирок';

function checkRow(p: Pager, x: number, label: string, checked: boolean): void {
  add(p, { x, y: p.y + 1, w: 4, h: 4, kind: 'check', checked });
  textIn(p, { x: x + 6, y: p.y, w: 60, h: 6 }, label, { max: 10, field: label });
}

const LABEL_CARD_H = 9 + 1 + 42 + 10 + 32 + 14;
/** Строка «Где · Размер»: превью ниже на 6 мм, чтобы на страницу по-прежнему входило два ряда карточек */
const LABEL_PLACE_H = 10;
const LABEL_PREVIEW_CUT = 6;

const placeText = (l: TzLabel): string => [l.place && `Где: ${l.place}`, l.size && `Размер: ${l.size}`].filter(Boolean).join(' · ');

function schemeText(l: TzLabel): string {
  if (l.scheme) return l.scheme;
  return l.schemeImage ? 'по приложенной схеме' : '—';
}

function labelCard(p: Pager, l: TzLabel, x: number, w: number, withPlace: boolean): void {
  let y = p.y;
  textIn(p, { x, y, w, h: 9 }, [l.kind, l.variant].filter(Boolean).join(' · ') + (l.blank ? ' (бланк)' : ''), { bold: true, max: 10, field: `Бирка «${l.kind}»` });
  y += 10;
  if (l.previews.length > 0) {
    const pw = (w - GAP * (l.previews.length - 1)) / l.previews.length;
    const ph = withPlace ? 40 - LABEL_PREVIEW_CUT : 40;
    l.previews.forEach((img, i) => add(p, { x: x + i * (pw + GAP), y, w: pw, h: ph, kind: 'image', image: img, role: 'label' }));
    y += ph + GAP;
  }
  const place = placeText(l);
  if (place) {
    textIn(p, { x, y, w, h: 9 }, place, { kind: 'cell', max: 9, field: `Место бирки «${l.kind}»` });
    y += LABEL_PLACE_H;
  }
  textIn(p, { x, y, w, h: 9 }, `Притачивание: ${schemeText(l)}`, { kind: 'cell', max: 9, field: `Схема бирки «${l.kind}»` });
  y += 10;
  if (l.schemeImage) {
    add(p, { x, y, w, h: 30, kind: 'image', image: l.schemeImage, role: 'scheme' });
    y += 32;
  }
  textIn(p, { x, y, w, h: 14 }, l.comment || 'Комментарий: —', { kind: 'cell', max: 9, field: `Комментарий бирки «${l.kind}»` });
}

export function labelsPages(p: Pager, doc: TzDoc): void {
  newPage(p, LABELS_TITLE);
  checkRow(p, MARGIN, 'Размерник бланк', doc.labels.sizeBlank);
  checkRow(p, MARGIN + 80, 'Составник бланк', doc.labels.compositionBlank);
  p.y += 8;
  if (doc.labels.none) {
    textIn(p, { x: MARGIN, y: p.y, w: CONTENT_W, h: 7 }, 'Бирок в позиции нет', { max: 10, field: LABELS_TITLE });
    p.y += 8;
    return;
  }
  const w = (CONTENT_W - 2 * 5) / 3;
  const withPlace = doc.labels.items.some((l) => placeText(l));
  const cardH = LABEL_CARD_H + (withPlace ? LABEL_PLACE_H - LABEL_PREVIEW_CUT : 0);
  for (let i = 0; i < doc.labels.items.length; i += 3) {
    ensure(p, cardH, `${LABELS_TITLE} — продолжение`);
    doc.labels.items.slice(i, i + 3).forEach((l, j) => labelCard(p, l, MARGIN + j * (w + 5), w, withPlace));
    p.y += cardH + GAP;
  }
}

function printPage(p: Pager, doc: TzDoc, pr: TzPrintPage): void {
  const title = `Нанесение № ${pr.n}`;
  newPage(p, title);
  const r = (label: string, value: string, h?: number) => row(p, label, value, { title, h });
  r('Техника', [pr.methodLabel, pr.effects].filter(Boolean).join(', '));
  r('Ткань', pr.fabric);
  r('Размер макета', pr.sizeText || '—');
  r('Расположение', [pr.zone || '—', pr.rowLabel].join(' · '), 10);
  r('Отступ', [pr.offset, pr.on].filter(Boolean).join(', '), 10);
  r('Цвета Pantone', pr.pantone || '—', 10);
  r('Комментарий', pr.comment || '—', 14);
  if (pr.contractor) r('Подрядчик', pr.contractorDays ? `${pr.contractor}, срок ${pr.contractorDays} дн.` : pr.contractor);
  p.y += GAP;
  ensure(p, 110, `${title} — продолжение`);
  if (pr.mockup) add(p, { x: MARGIN, y: p.y, w: 112, h: 100, kind: 'scene', scene: pr.mockup });
  else textIn(p, { x: MARGIN, y: p.y, w: 112, h: 14 }, 'Мокап не построен: нанесение не размещено на изделии', { kind: 'cell', max: 9, field: title });
  textIn(p, { x: MARGIN + 116, y: p.y, w: CONTENT_W - 116, h: 6 }, 'Превью (макет)', { bold: true, max: 9, field: title });
  if (pr.artworkPath) add(p, { x: MARGIN + 116, y: p.y + 7, w: CONTENT_W - 116, h: 70, kind: 'image', image: pr.artworkPath, role: 'artwork' });
  if (pr.mockup && doc.typicalFlat) {
    textIn(p, { x: MARGIN, y: p.y + 101, w: 112, h: 6 }, 'Мокап по типовому флэту', { max: 8, field: title });
  }
  p.y += 108;
  gridTable(p, pr.grid, 3, title);
  p.y += GAP;
  ensure(p, 8, `${title} — продолжение`);
  textIn(p, { x: MARGIN, y: p.y, w: 40, h: 7 }, 'После проверки', { bold: true, max: 10, field: title });
  add(p, { x: MARGIN + 42, y: p.y + 6, w: CONTENT_W - 42, h: 0, kind: 'line' });
  p.y += 8;
}

const SHEET_TITLE = 'Лист размещения';
const SHEET_ROW_H = 9;
const SHEET_HEAD_H = 8;
/** Высота сцены листа: не выше 105 мм; ужимается, чтобы таблица встала на тот же лист, но не ниже 60 мм */
const SHEET_SCENE_MAX_H = 105;
const SHEET_SCENE_MIN_H = 60;

/** Мокапы листа: вид — один, нанесения вида — все; пустая подсветка — номера у всех */
export function sheetScenes(prints: readonly TzPrintPage[]): TzMockupRef[] {
  const byView = new Map<string, TzMockupRef>();
  for (const pr of prints) {
    if (!pr.mockup) continue;
    const key = `${pr.mockup.flatId}|${pr.mockup.flatVersion}|${pr.mockup.view}`;
    const cur = byView.get(key);
    if (cur) cur.printKeys = [...new Set([...cur.printKeys, ...pr.mockup.printKeys])];
    else byView.set(key, { ...pr.mockup, printKeys: [...pr.mockup.printKeys], highlight: '' });
  }
  return [...byView.values()];
}

/** Колонки сводной таблицы: подпись и доля ширины */
const SHEET_COLS: [string, number, (pr: TzPrintPage) => string][] = [
  ['№', 0.06, (pr) => String(pr.n)],
  ['Зона', 0.18, (pr) => pr.zone || '—'],
  ['Техника', 0.16, (pr) => pr.methodLabel],
  ['Размер', 0.15, (pr) => pr.sizeText || '—'],
  ['Отступ', 0.25, (pr) => pr.offset || '—'],
  ['Pantone, эффект', 0.2, (pr) => [pr.pantone, pr.effects].filter(Boolean).join('; ') || '—'],
];

export function placementSheet(p: Pager, doc: TzDoc): void {
  if (doc.prints.length < 2) return;
  newPage(p, SHEET_TITLE);
  const scenes = sheetScenes(doc.prints);
  if (scenes.length) {
    const cols = Math.min(2, scenes.length);
    const w = (CONTENT_W - GAP * 2 * (cols - 1)) / cols;
    const rows = Math.ceil(scenes.length / cols);
    const table = SHEET_HEAD_H + doc.prints.length * SHEET_ROW_H;
    const room = (BOTTOM - p.y - table - GAP) / rows - GAP;
    const h = Math.max(SHEET_SCENE_MIN_H, Math.min(SHEET_SCENE_MAX_H, w * 1.2, room));
    scenes.forEach((ref, i) => {
      add(p, { x: MARGIN + (i % cols) * (w + GAP * 2), y: p.y + Math.floor(i / cols) * (h + GAP), w, h, kind: 'scene', scene: ref });
    });
    p.y += rows * (h + GAP) + GAP;
  }
  const head = () => {
    let x = MARGIN;
    for (const [label, share] of SHEET_COLS) {
      textIn(p, { x, y: p.y, w: CONTENT_W * share, h: 7 }, label, { bold: true, max: 9, kind: 'cell', field: SHEET_TITLE });
      x += CONTENT_W * share;
    }
    p.y += SHEET_HEAD_H;
  };
  ensure(p, SHEET_HEAD_H + SHEET_ROW_H, `${SHEET_TITLE} — продолжение`);
  head();
  for (const pr of doc.prints) {
    const before = p.page;
    ensure(p, SHEET_ROW_H, `${SHEET_TITLE} — продолжение`);
    if (p.page !== before) head();
    let x = MARGIN;
    for (const [label, share, value] of SHEET_COLS) {
      textIn(p, { x, y: p.y, w: CONTENT_W * share, h: SHEET_ROW_H }, value(pr), { max: 8, kind: 'cell', field: `${SHEET_TITLE}: ${label}` });
      x += CONTENT_W * share;
    }
    p.y += SHEET_ROW_H;
  }
}

export function printsPages(p: Pager, doc: TzDoc): void {
  doc.prints.forEach((pr) => printPage(p, doc, pr));
}

const NOTES_TITLE = 'Заметки к заказу';
const NOTE_W = (CONTENT_W - 6) / 2;
const NOTE_H = 125;

function noteCard(p: Pager, c: TzNoteCard, x: number, y: number): void {
  const field = c.group ? `Заметка «${c.group}»` : 'Заметка';
  let cy = y;
  if (c.group) {
    textIn(p, { x, y: cy, w: NOTE_W, h: 7 }, c.group, { bold: true, max: 10, field });
    cy += 8;
  }
  if (c.image) {
    add(p, { x, y: cy, w: NOTE_W, h: 80, kind: 'image', image: c.image, role: 'note' });
    cy += 82;
  }
  textIn(p, { x, y: cy, w: NOTE_W, h: 14 }, c.caption || '—', { max: 10, field });
  cy += 15;
  if (c.link) textIn(p, { x, y: cy, w: NOTE_W, h: 9 }, c.link, { max: 9, field, ...(c.linkSafe ? { link: c.link } : {}) });
}

export function notesPages(p: Pager, doc: TzDoc): void {
  for (let i = 0; i < doc.notes.length; i += 4) {
    newPage(p, i === 0 ? NOTES_TITLE : `${NOTES_TITLE} — продолжение`);
    doc.notes.slice(i, i + 4).forEach((c, j) => {
      noteCard(p, c, MARGIN + (j % 2) * (NOTE_W + 6), p.y + Math.floor(j / 2) * (NOTE_H + 4));
    });
    p.y += 2 * (NOTE_H + 4);
  }
}
