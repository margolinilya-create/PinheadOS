import type { ErpOrderFull } from '../../erp/store/types';
import { RESULT_FIELD_TARGET_LABELS, type ErpDepartment, type ResultField } from '../../erp/types';

export interface FieldDraft { key: number; code: string; label: string; unit: string; target: ResultField['target'] | ''; required: boolean }
export interface DeptDraft { name: string; head: string; norm: string; production: boolean; overPlan: boolean; gate: string[]; fields: FieldDraft[] }

const LETTERS: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o',
  п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'c', ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya',
};

/** Код — ключ, на который ссылаются маршруты и отчёты: придумывается из названия один раз и больше не меняется */
export function codeFrom(name: string, fallback: string): string {
  const slug = [...name.trim().toLowerCase()].map((ch) => LETTERS[ch] ?? ch).join('')
    .replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 30);
  return slug || fallback;
}

let nextKey = 0;
export const newField = (): FieldDraft => ({ key: nextKey++, code: '', label: '', unit: 'шт', target: '', required: false });

/** Новый участок заводят ради работы в цехах, поэтому своя очередь включена сразу */
export function toDraft(dept?: ErpDepartment): DeptDraft {
  return {
    name: dept?.name ?? '',
    head: dept?.head_employee_id ?? '',
    norm: dept?.norm_days == null ? '' : String(dept.norm_days),
    production: dept ? Boolean(dept.is_production) : true,
    overPlan: Boolean(dept?.allows_over_plan),
    gate: dept?.gate_material_kinds ?? [],
    fields: (Array.isArray(dept?.result_fields) ? dept.result_fields : []).map((f) => ({
      key: nextKey++, code: f.code, label: f.label, unit: f.unit ?? '', target: f.target, required: Boolean(f.required),
    })),
  };
}

/** Пустую строку отчёта не считаем ошибкой: её просто не заполнили */
const filled = (fields: FieldDraft[]) => fields.filter((f) => f.label.trim() || f.target);

/** Ошибки по полям формы: `name`, `norm`, `label-<key>`, `target-<key>` */
export function draftErrors(draft: DeptDraft, departments: ErpDepartment[], id?: string): Record<string, string> {
  const name = draft.name.trim();
  const code = codeFrom(name, '');
  const twin = departments.some((d) => d.id !== id
    && (d.name.trim().toLowerCase() === name.toLowerCase() || (!id && d.code === code)));
  const norm = Number(draft.norm);
  const rows = filled(draft.fields);
  return {
    ...(!name && { name: 'Укажите название' }),
    ...(name && twin && { name: 'Такой участок уже есть, посмотрите и\u00a0среди отключённых' }),
    ...(draft.norm !== '' && !(Number.isInteger(norm) && norm >= 0) && { norm: 'Целое число дней' }),
    ...Object.fromEntries(rows.filter((f) => !f.label.trim()).map((f) => [`label-${f.key}`, 'Назовите поле'])),
    ...Object.fromEntries(rows.filter((f) => !f.target || !RESULT_FIELD_TARGET_LABELS[f.target]).map((f) => [`target-${f.key}`, 'Выберите, куда идёт число'])),
  };
}

function toFields(fields: FieldDraft[]): ResultField[] {
  const rows = filled(fields);
  const used = new Set(rows.map((f) => f.code).filter(Boolean));
  return rows.map((f) => {
    const base = f.code || codeFrom(f.label, 'field');
    let code = base;
    if (!f.code) {
      for (let n = 2; used.has(code); n += 1) code = `${base}_${n}`;
      used.add(code);
    }
    return { code, label: f.label.trim(), unit: f.unit.trim() || null, target: f.target as ResultField['target'], required: f.required };
  });
}

/** Что записать. Признак `is_branding` не шлём: его никто не читает, а колонка остаётся как есть */
export const toPatch = (draft: DeptDraft) => ({
  name: draft.name.trim(),
  head_employee_id: draft.head || null,
  norm_days: draft.norm === '' ? null : Number(draft.norm),
  is_production: draft.production,
  allows_over_plan: draft.overPlan,
  gate_material_kinds: draft.gate,
  result_fields: toFields(draft.fields),
});

/** Порядок полей и видов материала сравнивается как есть; `key` — только для React */
export const sameDraft = (a: DeptDraft, b: DeptDraft) => {
  const plain = (d: DeptDraft) => JSON.stringify({ ...d, gate: [...d.gate].sort(), fields: d.fields.map((f) => ({ ...f, key: 0 })) });
  return plain(a) === plain(b);
};

/** Кому какой номер записать, чтобы участок встал рядом с соседом. Одинаковые номера разводятся перенумерацией */
export function moveWrites(list: ErpDepartment[], id: string, by: -1 | 1): { id: string; sort_order: number; was: number }[] {
  const at = list.findIndex((d) => d.id === id);
  const [one, two] = [list[at], list[at + by]];
  if (!one || !two) return [];
  const next = list.map((d) => ({ [one.id]: two, [two.id]: one })[d.id] ?? d);
  const distinct = list.every((d, i) => i === 0 || d.sort_order > list[i - 1].sort_order);
  const numbers = distinct ? list.map((d) => d.sort_order) : list.map((_, i) => (i + 1) * 10);
  return next.map((d, i) => ({ id: d.id, sort_order: numbers[i], was: d.sort_order })).filter((w) => w.sort_order !== w.was);
}

/** Сколько незакрытых заданий останется без места, если участок убрать */
export const openTasks = (orders: ErpOrderFull[], deptId: string) => orders
  .filter((o) => o.status === 'active')
  .flatMap((o) => o.items ?? [])
  .flatMap((item) => item.stages ?? [])
  .filter((s) => s.department_id === deptId && s.status !== 'done' && s.status !== 'skipped').length;
