/**
 * Обрезка штриховки рибаны по своей детали. В сиде флэтов штрихи воротника, манжет
 * и низа — длинные отрезки, рассчитанные на маску, которая потерялась при экспорте:
 * они вылезают за деталь на соседние и за силуэт. Файлы в бакете неизменяемы по
 * версии, поэтому режем при показе (холст, превью, PDF), а не в файле.
 *
 * Штрих — прямой отрезок `M … L …` без заливки и пунктира, серым цветом. В файлах сида
 * штрихи идут сразу за своей деталью, поэтому деталь штриха — ближайший залитый путь
 * перед ним (середина отрезка не годится: у воротника бомбера штрихи длиннее полосы
 * и кончаются на полочке). Обрезка — по внешнему контуру детали (`clipPath` в `<defs>`).
 */

const SVG_NS = 'http://www.w3.org/2000/svg';
const LINE_RE = /^M\s*-?[\d.]+[ ,]-?[\d.]+\s*L\s*-?[\d.]+[ ,]-?[\d.]+$/;

export function clipRibHatching(markup: string): string {
  const doc = new DOMParser().parseFromString(markup, 'image/svg+xml');
  const root = doc.documentElement;
  if (root.localName !== 'svg' || doc.querySelector('parsererror')) return markup;

  let owner: Element | null = null;
  const hatches: { el: Element; owner: Element }[] = [];
  for (const el of doc.querySelectorAll('path')) {
    if (isFilled(el)) owner = el;
    else if (owner && isHatch(el)) hatches.push({ el, owner });
  }
  if (!hatches.length) return markup;

  const prefix = `rib${hash(markup)}`;
  const ids = new Map<Element, string>();
  const defs = doc.createElementNS(SVG_NS, 'defs');
  for (const { el, owner: part } of hatches) {
    const known = ids.get(part);
    const id = known ?? `${prefix}-${ids.size}`;
    if (!known) {
      ids.set(part, id);
      const clip = doc.createElementNS(SVG_NS, 'clipPath');
      clip.setAttribute('id', id);
      const shape = doc.createElementNS(SVG_NS, 'path');
      // Внешний контур: у кольцевых обводок второй подпуть — внутренний край
      shape.setAttribute('d', (part.getAttribute('d') ?? '').trim().split(/(?=M)/)[0].trim());
      clip.append(shape);
      defs.append(clip);
    }
    el.setAttribute('clip-path', `url(#${id})`);
  }
  root.insertBefore(defs, root.firstChild);
  return new XMLSerializer().serializeToString(doc);
}

/** Уже обрезанный штрих не трогаем: повторный вызов ничего не меняет */
function isHatch(el: Element): boolean {
  return attr(el, 'fill') === 'none'
    && !el.hasAttribute('clip-path')
    && !attr(el, 'stroke-dasharray')
    && isHatchGray(attr(el, 'stroke'))
    && LINE_RE.test((el.getAttribute('d') ?? '').trim());
}

/** Серый штриховки (#858688, #868686…): средняя яркость, почти без оттенка. Контуры и швы — тёмные */
function isHatchGray(color: string | null): boolean {
  const m = color?.match(/^#([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i);
  if (!m) return false;
  const ch = m.slice(1).map((h) => parseInt(h, 16));
  return Math.min(...ch) >= 0x60 && Math.max(...ch) <= 0xc0 && Math.max(...ch) - Math.min(...ch) <= 8;
}

function isFilled(el: Element): boolean {
  const fill = attr(el, 'fill');
  return fill !== null && fill !== 'none';
}

/** Атрибут с наследованием от предков (заливка `#garment` задана на группе) */
function attr(el: Element, name: string): string | null {
  for (let n: Element | null = el; n; n = n.parentElement) {
    const v = n.getAttribute(name);
    if (v !== null) return v;
  }
  return null;
}

/** FNV-1a: id обрезок свой у каждого вида, перед и спина в одной сцене PDF не пересекаются */
function hash(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(36);
}
