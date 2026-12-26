import { describe, it, expect } from 'vitest';
import { FIXTURE_NAMES, FIXTURE_OPTS, fixtureCatalogs, loadFixture } from '../../fixtures/loadFixture.testutil';
import { newSalesNoteCard } from '../../model/factory';
import { MIN_PT } from './fitText';
import { BOTTOM, MARGIN, PAGE_H, PAGE_W } from './layoutPager';
import { layoutTz, tzTitle } from './layoutTz';
import { mono } from './measure.testutil';
import { unsupportedChars } from './pdfGlyphs';
import { tzDocument } from './tzDocument';
import { tzGroups } from './tzGroups';
import type { TzDoc } from './tzDocTypes';

function docOf(name: (typeof FIXTURE_NAMES)[number]): TzDoc {
  const { order, group } = loadFixture(name);
  return tzDocument(order, tzGroups(order)[group], fixtureCatalogs(), FIXTURE_OPTS);
}

const texts = (l: ReturnType<typeof layoutTz>, page?: number) =>
  l.boxes.filter((b) => (page === undefined || b.page === page) && b.lines).flatMap((b) => b.lines as string[]);

/** Заголовок страницы стоит под шапкой с логотипом: 10 мм поле + 9 мм логотип + 2 мм зазор */
const TITLE_Y = 21;

/** Страницы, чей заголовок начинается с `title` */
function pagesTitled(l: ReturnType<typeof layoutTz>, title: string): number[] {
  return [...new Set(l.boxes.filter((b) => b.bold && b.y === TITLE_Y && (b.lines ?? [])[0]?.startsWith(title)).map((b) => b.page))];
}

/** Текст подвала с бланка «ТЗ на производство» Pinhead */
const BLANK_FOOTER = 'Допускается погрешность в +- 2 цветовых тона, расхождение в расположении до 2 см, размытие до 0,1 мм, перекос '
  + 'относительно оси, изменение итогового цвета в местах соприкосновения различных цветов. Ошибки, найденные в готовом '
  + 'изделии после УТВЕРЖДЕНИЯ ТЗ, не являются основанием для претензии и переделки заказа!';

describe('layoutTz — геометрия', () => {
  it.each(FIXTURE_NAMES)('%s: всё внутри полей A4, текст не мельче 8 pt, знаки — из шрифта', (name) => {
    const l = layoutTz(docOf(name), mono);
    expect(l.pages).toBeGreaterThanOrEqual(4);
    for (const b of l.boxes) {
      expect(b.page).toBeGreaterThanOrEqual(1);
      expect(b.page).toBeLessThanOrEqual(l.pages);
      expect(b.x).toBeGreaterThanOrEqual(MARGIN - 1e-6);
      expect(b.y).toBeGreaterThanOrEqual(MARGIN - 1e-6);
      expect(b.x + b.w).toBeLessThanOrEqual(PAGE_W - MARGIN + 1e-6);
      expect(b.y + b.h).toBeLessThanOrEqual(PAGE_H - MARGIN + 1e-6);
      if (b.lines?.length) expect(b.pt).toBeGreaterThanOrEqual(MIN_PT);
    }
    expect(texts(l).flatMap(unsupportedChars)).toEqual([]);
  });

  it('шесть бирок с местом, размером и схемой — на одной странице, карточки не налезают друг на друга', () => {
    const doc = docOf('63886');
    const label = { ...doc.labels.items[0], place: 'Левый боковой шов', size: '30×60 мм', scheme: 'Левый рукав', schemeImage: 'scheme:left-sleeve', previews: ['a.png'] };
    const l = layoutTz({ ...doc, labels: { ...doc.labels, none: false, items: Array.from({ length: 6 }, () => label) } }, mono);
    expect(pagesTitled(l, 'Параметры бирок')).toHaveLength(1);
    const [page] = pagesTitled(l, 'Параметры бирок');
    const column = l.boxes.filter((b) => b.page === page && b.x === MARGIN && b.w < 70 && b.y > TITLE_Y + 15 && b.y < BOTTOM).sort((a, b) => a.y - b.y);
    column.slice(1).forEach((b, i) => expect(b.y).toBeGreaterThanOrEqual(column[i].y + column[i].h));
    expect(texts(l, page).join(' ')).toContain('Где: Левый боковой шов');
  });

  it('каждая страница: подвал с текстом справочника, «ТЗ k из m · стр. i/n» и ссылкой', () => {
    const l = layoutTz(docOf('68180-sweat'), mono);
    for (let page = 1; page <= l.pages; page += 1) {
      expect(texts(l, page).join(' ')).toContain(`PH-6818 · ТЗ 2 из 3 · стр. ${page}/${l.pages}`);
      const link = l.boxes.find((b) => b.page === page && b.link);
      expect(link?.link).toBe('https://pinhead-os.vercel.app/sales/68180000-0000-4000-8000-000000068180');
    }
  });

  it('каждая страница — шапка бланка: логотип Pinhead слева сверху, заголовок под ним', () => {
    const l = layoutTz(docOf('67108'), mono);
    for (let page = 1; page <= l.pages; page += 1) {
      const brand = l.boxes.filter((b) => b.page === page && b.kind === 'brand');
      expect(brand).toHaveLength(1);
      expect(brand[0]).toMatchObject({ x: 10, y: 10, h: 9 });
      expect(brand[0].w).toBeCloseTo(37, 0);
      const title = l.boxes.find((b) => b.page === page && b.bold && b.y === TITLE_Y);
      expect(title).toBeDefined();
    }
  });

  it('подвал бланка (текст про погрешности) целиком на каждой странице, без страницы продолжения', () => {
    const doc = { ...docOf('67108'), footer: { ...docOf('67108').footer, text: BLANK_FOOTER } };
    const l = layoutTz(doc, mono);
    expect(pagesTitled(l, 'Продолжение: Подвал ТЗ')).toEqual([]);
    for (let page = 1; page <= l.pages; page += 1) {
      expect(texts(l, page).join(' ').replace(/\s+/g, ' ')).toContain(BLANK_FOOTER);
    }
  });

  it('содержимое не заходит в подвал', () => {
    const l = layoutTz(docOf('67108'), mono);
    const footerTop = BOTTOM;
    for (const b of l.boxes.filter((x) => x.y < footerTop)) expect(b.y + b.h).toBeLessThanOrEqual(footerTop + 1e-6);
  });

  it('заголовок — «ТЕХНИЧЕСКОЕ ЗАДАНИЕ К ЗАКАЗУ № [сделка] название»', () => {
    expect(tzTitle(docOf('63886'))).toBe('ТЕХНИЧЕСКОЕ ЗАДАНИЕ К ЗАКАЗУ № [63886] Эквилент Олд Мани');
  });
});

describe('layoutTz — страницы', () => {
  it('нанесений 6 у 67108, 12 — двенадцать страниц нанесений', () => {
    const doc = docOf('67108');
    expect(pagesTitled(layoutTz(doc, mono), 'Нанесение № ')).toHaveLength(6);
    const twelve = { ...doc, prints: [...doc.prints, ...doc.prints].map((p, i) => ({ ...p, n: i + 1 })) };
    expect(pagesTitled(layoutTz(twelve, mono), 'Нанесение № ')).toHaveLength(12);
  });

  it('сетка в 6 строк — продолжение на следующей странице с повтором шапки', () => {
    const doc = docOf('68180-tee');
    const rows = Array.from({ length: 6 }, (_, i) => ({ ...doc.fabric.grid.rows[0], color: `Цвет ${i + 1}` }));
    const six = { ...doc, fabric: { ...doc.fabric, grid: { ...doc.fabric.grid, rows } } };
    const l = layoutTz(six, mono);
    const heads = l.boxes.filter((b) => b.lines?.[0] === 'ЦВ/РАЗМ');
    const fabricPage = pagesTitled(l, 'Полотно и размерная сетка')[0];
    const contPage = pagesTitled(l, 'Полотно и размерная сетка — продолжение сетки')[0];
    expect(contPage).toBe(fabricPage + 1);
    expect(heads.filter((b) => b.page === fabricPage)).toHaveLength(1);
    expect(heads.filter((b) => b.page === contPage)).toHaveLength(1);
    expect(texts(l, fabricPage)).toContain('Цвет 4');
    expect(texts(l, fabricPage)).not.toContain('Цвет 5');
    expect(texts(l, contPage)).toEqual(expect.arrayContaining(['Цвет 5', 'Цвет 6', 'Итого']));
  });

  it('длинное название цвета и длинный размер — целиком в своей ячейке, без листа продолжения', () => {
    const doc = docOf('68180-tee');
    const color = 'Глубокий чёрный меланж с эффектом варки (40-02)';
    const long = (g: TzDoc['fabric']['grid']) => ({
      ...g, sizes: g.sizes.map((s, i) => (i === 0 ? 'на рост 110-116' : s)), rows: g.rows.map((r) => ({ ...r, color })),
    });
    const l = layoutTz({ ...doc, fabric: { ...doc.fabric, grid: long(doc.fabric.grid) }, prints: doc.prints.map((p) => ({ ...p, grid: long(p.grid) })) }, mono);
    expect(pagesTitled(l, 'Продолжение')).toEqual([]);
    expect(l.pages).toBe(layoutTz(doc, mono).pages);
    const cells = l.boxes.filter((b) => b.lines?.[0]?.startsWith('Глубокий'));
    expect(cells.length).toBeGreaterThanOrEqual(2);
    for (const c of cells) {
      expect(c.lines!.join(' ')).toBe(color);
      expect(c.lines!.length * (c.pt! * 25.4 / 72) * 1.2).toBeLessThanOrEqual(c.h);
    }
  });

  it('5 заметок — две страницы заметок', () => {
    const { order } = loadFixture('63886');
    const notes = Array.from({ length: 5 }, (_, i) => newSalesNoteCard({ caption: `Заметка ${i + 1}` }));
    const withNotes = { ...order, notes_cards: notes };
    const doc = tzDocument(withNotes, tzGroups(withNotes)[0], fixtureCatalogs(), FIXTURE_OPTS);
    const l = layoutTz(doc, mono);
    expect(pagesTitled(l, 'Заметки к заказу')).toHaveLength(2);
  });

  it('текст не влез и при 8 pt — «(продолжение на стр. N)» и страница «Продолжение: <поле>»', () => {
    const doc = docOf('67108');
    const long = { ...doc, fabric: { ...doc.fabric, modelDescription: 'Очень подробное описание модели. '.repeat(60) } };
    const l = layoutTz(long, mono);
    const contPage = pagesTitled(l, 'Продолжение: Описание модели')[0];
    expect(contPage).toBeGreaterThan(0);
    expect(texts(l)).toContain(`(продолжение на стр. ${contPage})`);
    const all = texts(l).join(' ').replace(/\s+/g, ' ');
    expect((all.match(/Очень подробное описание модели\./g) ?? []).length).toBe(60);
    for (const b of l.boxes) if (b.lines?.length) expect(b.pt).toBeGreaterThanOrEqual(MIN_PT);
  });

  it('текст, который влез бы только мельче 8 pt, остаётся 8 pt и уходит в продолжение', () => {
    const doc = docOf('63886');
    const dense = { ...doc, header: { ...doc.header, productTitle: 'Модель с длинным названием '.repeat(12) } };
    const l = layoutTz(dense, mono);
    const box = l.boxes.find((b) => b.lines?.some((x) => x.startsWith('Модель с длинным')));
    expect(box?.pt).toBe(MIN_PT);
    expect(pagesTitled(l, 'Продолжение: Вид изделия')).toHaveLength(1);
  });
});

describe('layoutTz — лист размещения (Э7)', () => {
  const SHEET = 'Лист размещения';
  /** Первая колонка таблицы листа: шапка «№» и номера нанесений по порядку */
  const firstCol = (l: ReturnType<typeof layoutTz>) => {
    const pages = new Set(pagesTitled(l, SHEET));
    return l.boxes
      .filter((b) => pages.has(b.page) && b.kind === 'cell' && b.x === MARGIN)
      .map((b) => (b.lines ?? []).join(''));
  };

  it('67108 (6 нанесений): лист до страниц нанесений, строка таблицы на нанесение', () => {
    const doc = docOf('67108');
    const l = layoutTz(doc, mono);
    const sheet = pagesTitled(l, SHEET);
    expect(sheet.length).toBeGreaterThanOrEqual(1);
    expect(Math.max(...sheet)).toBeLessThan(Math.min(...pagesTitled(l, 'Нанесение № ')));
    expect(firstCol(l)).toEqual(['№', ...doc.prints.map((p) => String(p.n))]);
  });

  it('сцены листа — по одной на вид, все номера вида, без подсветки', () => {
    const doc = docOf('67108');
    const scenes = layoutTz(doc, mono).boxes.filter((b) => b.kind === 'scene' && b.scene && !b.scene.highlight);
    const views = new Set(doc.prints.filter((p) => p.mockup).map((p) => `${p.mockup!.flatId}|${p.mockup!.view}`));
    expect(scenes).toHaveLength(views.size);
    const keys = scenes.flatMap((b) => b.scene!.printKeys);
    for (const p of doc.prints.filter((x) => x.mockup)) {
      for (const k of p.mockup!.printKeys) expect(keys).toContain(k);
    }
  });

  it('одно нанесение — листа нет', () => {
    expect(pagesTitled(layoutTz(docOf('68180-polo'), mono), SHEET)).toEqual([]);
  });

  it('40 нанесений — таблица уходит на продолжение с повтором шапки', () => {
    const doc = docOf('67108');
    const many = { ...doc, prints: Array.from({ length: 40 }, (_, i) => ({ ...doc.prints[i % doc.prints.length], n: i + 1 })) };
    const l = layoutTz(many, mono);
    expect(pagesTitled(l, `${SHEET} — продолжение`).length).toBeGreaterThanOrEqual(1);
    const col = firstCol(l);
    expect(col.filter((t) => t !== '№')).toEqual(many.prints.map((p) => String(p.n)));
    expect(col.filter((t) => t === '№').length).toBeGreaterThanOrEqual(2);
  });
});
