/** Телефон, почта и ИНН клиента (`orders.client_info`): разбор, маска и проверка полей */
export interface ClientInfo {
  /** Только цифры, 11 знаков: 7XXXXXXXXXX */
  phone: string;
  email: string;
  inn: string;
}

export const EMPTY_CLIENT_INFO: ClientInfo = { phone: '', email: '', inn: '' };

export function clientInfoFromRow(v: unknown): ClientInfo {
  const r = (v && typeof v === 'object' && !Array.isArray(v) ? v : {}) as Record<string, unknown>;
  const text = (k: string) => (typeof r[k] === 'string' ? (r[k] as string) : '');
  return { phone: text('phone'), email: text('email'), inn: text('inn') };
}

/** Набор в поле → цифры номера: «8…» и «9…» приводятся к «7…» */
export function phoneDigits(v: string): string {
  const d = v.replace(/\D/g, '');
  if (!d) return '';
  const local = d[0] === '7' || d[0] === '8' ? d.slice(1) : d;
  return `7${local}`.slice(0, 11);
}

/** +7 (999) 123-45-67; неполный номер — сколько набрано */
export function phoneMask(v: string): string {
  const d = phoneDigits(v).slice(1);
  if (!d) return phoneDigits(v) ? '+7' : '';
  return `+7 (${d.slice(0, 3)}${d.length > 3 ? `) ${d.slice(3, 6)}` : ''}${d.length > 6 ? `-${d.slice(6, 8)}` : ''}${d.length > 8 ? `-${d.slice(8, 10)}` : ''}`;
}

export const phoneError = (v: string): string => (!v || phoneDigits(v).length === 11 ? '' : 'Введите номер полностью');
export const emailError = (v: string): string => (!v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? '' : 'Нужен адрес вида name@company.ru');
export const innError = (v: string): string =>
  (!v || [10, 12].includes(v.length) ? '' : 'ИНН: 10\u00a0цифр у\u00a0организации или 12 у\u00a0ИП');

/** Чего не хватает в реквизитах — для чек-листа отправки */
export function clientInfoMissing(c: ClientInfo): string[] {
  return [
    (!c.phone || phoneError(c.phone)) && 'телефон',
    (!c.email || emailError(c.email)) && 'почта',
    (!c.inn || innError(c.inn)) && 'ИНН',
  ].filter((x): x is string => !!x);
}
