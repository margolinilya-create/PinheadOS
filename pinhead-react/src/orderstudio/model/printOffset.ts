/**
 * Отступ нанесения текстом — одна функция на холст (aria-live), строку
 * нанесения, легенду PDF макета и ТЗ (веха 6+7, задача 2; техдолг: было три копии).
 *
 * Формулировка — как в цехе и в образцах ТЗ: «80 мм от шва горловины»
 * (вниз от опоры — «от»), «5 мм выше шва горловины», у центра — «левее» /
 * «правее». Опора `other` и пустая — отступа нет (текст опоры — в `offset_note`).
 *
 * У верхней одежды, где швы сняты с силуэта, отступы берутся из раскладки
 * (`layout.offsets`): от ближней опоры до края макета, по вертикали и вбок.
 */
import type { PrintOffsetDir, PrintOffsetFrom, SalesPrint } from './types';
import type { SeamOffsets } from '../design/types';
import { printOffsets } from '../design/model/layoutMark';

/** Опора отступа — в родительном падеже */
export const OFFSET_FROM_TEXT: Record<PrintOffsetFrom, string> = {
  '': '',
  neck_seam: 'шва горловины',
  top_edge: 'верхнего края',
  part_seam: 'шва детали',
  center: 'центра',
  other: '',
};

const OFFSET_DIR_TEXT: Record<PrintOffsetDir, string> = {
  '': 'от',
  down: 'от',
  up: 'выше',
  left: 'левее',
  right: 'правее',
};

type OffsetSource = Pick<SalesPrint, 'offset_mm' | 'offset_from' | 'offset_dir'>
  & Partial<Pick<SalesPrint, 'layout' | 'width_mm' | 'height_mm'>>;

function verticalText({ from, mm }: SeamOffsets['v']): string {
  if (from === 'neck') return mm < 0 ? `${-mm} мм выше шва горловины` : `${mm} мм от шва горловины`;
  return mm < 0 ? `заходит за низ изделия на ${-mm} мм` : `${mm} мм от низа изделия`;
}

function sideText(h: SeamOffsets['h']): string {
  if (!h) return '';
  if (h.from === 'mid') return 'по центру';
  const where = h.side > 0 ? 'справа' : 'слева';
  const [from, over] = {
    side: [`бокового шва ${where}`, `боковой шов ${where}`],
    zip: ['молнии', 'молнию'],
    center: ['центра', 'центр'],
  }[h.from];
  return h.mm < 0 ? `заходит за ${over} на ${-h.mm} мм` : `${h.mm} мм от ${from}`;
}

/** «80 мм от шва горловины», «60 мм от низа изделия, 40 мм от бокового шва справа»; мм или опоры нет — пусто */
export function offsetText(p: OffsetSource): string {
  const seam = printOffsets(p);
  if (seam) return [verticalText(seam.v), sideText(seam.h)].filter(Boolean).join(', ');
  const from = OFFSET_FROM_TEXT[p.offset_from] ?? '';
  if (p.offset_mm === null || p.offset_mm === undefined || !from) return '';
  return `${p.offset_mm} мм ${OFFSET_DIR_TEXT[p.offset_dir] ?? 'от'} ${from}`;
}

/**
 * Отступ целиком — «70 мм от шва горловины; по центру кармана»: текст отступа
 * с холста и ручная заметка. Одна строка для ТЗ (`tzDocument`) и моста в ERP
 * (`offset_note` черновика): до вехи 5в мост слал только заметку, и отступ,
 * заданный на холсте, до цеха не доходил.
 */
export function offsetNote(p: OffsetSource & Pick<SalesPrint, 'offset_note'>): string {
  return [offsetText(p), (p.offset_note ?? '').trim()].filter(Boolean).join('; ');
}
