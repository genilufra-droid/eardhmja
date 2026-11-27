/**
 * Normalizimi i rreshtave që vijnë nga CIS (easyPos Cloud).
 *
 * Pse ekziston ky skedar: CIS i kthen shumicat si vargje ("1.234,56" ose "1234.56")
 * dhe datat si "2026-11-03" / "03.11.2026". Nëse hyjnë si tekste në Postgres,
 * 114 raportet dhe libri i TVSH-së dalin me renditje alfabetike — gabim i paparë.
 * Këto funksione i kthejnë një herë, me të njëjtin tolerim si check-i i skemës.
 */

export type DocKind = 'sale' | 'purchase' | 'expense';
export type DocStatus = 'posted' | 'review' | 'rejected';

/** "1.234,56" · "1 234.56" · 1234.556 · "" → numër me 2 shifra (ose null) */
export function toNum(v: unknown): number | null {
  if (typeof v === 'number') return isFinite(v) ? v : null;
  if (v == null) return null;
  let s = String(v).trim();
  if (!s || /^(nan|null|-)$/i.test(s)) return null;
  s = s.replace(/\s|\u00a0/g, '');
  if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
  else s = s.replace(/,/g, '');
  const n = Number(s);
  return isFinite(n) ? n : null;
}

export const round2 = (n: number | null | undefined): number => Math.round((Number(n) || 0) * 100) / 100;

/** YYYY-MM-DD (ose Date); pranon edhe 03.11.2026 · 03/11/2026 · 2026/11/03 */
export function asDate(v: unknown): string | null {
  if (!v) return null;
  if (typeof v === 'object' && v instanceof Date && !isNaN(v.getTime())) return v.toISOString().slice(0, 10);
  const s = String(v).trim();
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
  if (m) return `${m[1]}-${pad(m[2])}-${pad(m[3])}`;
  m = /^(\d{1,2})[./](\d{1,2})[./](\d{4})/.exec(s);
  if (m) return `${m[3]}-${pad(m[2])}-${pad(m[1])}`;
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
}

const pad = (x: string | number): string => String(x).padStart(2, '0');

/** FIC-i i NSLF-së është UUID; nëse vjen si varg tjetër, hidhet poshtë (not-null unique) */
export function asFic(v: unknown): string | null {
  const s = String(v ?? '').trim().toLowerCase();
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(s) ? s : null;
}

export interface CisItem {
  name: string;
  qty: number;
  unit_price: number;
  line_total: number;
}

export interface RawInvoice {
  id?: unknown;
  invoiceNumber?: unknown;
  nr?: unknown;
  issueDate?: unknown;
  date?: unknown;
  dueDate?: unknown;
  payDeadline?: unknown;
  customerName?: unknown;
  partnerName?: unknown;
  supplierName?: unknown;
  customerNipt?: unknown;
  partnerNipt?: unknown;
  nipt?: unknown;
  totalAmount?: unknown;
  total?: unknown;
  amount?: unknown;
  vatAmount?: unknown;
  vat?: unknown;
  subtotalAmount?: unknown;
  totalWithoutVat?: unknown;
  fic?: unknown;
  iic?: unknown;
  isPaid?: unknown;
  paid?: unknown;
  paidDate?: unknown;
  items?: unknown;
  lines?: unknown;
  [k: string]: unknown;
}

const pick = (o: RawInvoice, ...keys: string[]): unknown => {
  for (const k of keys) if (o[k] !== undefined && o[k] !== null && o[k] !== '') return o[k];
  return undefined;
};

export interface NormalizedDoc {
  inv_num: string;
  kind: DocKind;
  source: 'cis';
  status: DocStatus;
  issue_date: string;
  pay_deadline: string | null;
  counterparty_name: string;
  counterparty_nipt: string | null;
  total_wo_vat: number;
  vat: number;
  total: number;
  currency_code: string;
  ex_rate: number;
  fic: string | null;
  iic: string | null;
  is_paid: boolean;
  paid_at: string | null;
  confidence: number;
  items: CisItem[];
  /** arsyeja nëse dokumenti dërgohet në review (jo i gatshëm për regjistrim) */
  review_reason: string | null;
}

/**
 * Një rresht CIS → rresht `documents` + `document_items`.
 * Rregull i pandryshueshëm: ∑ (pa TVSH) + TVSH = totalit me tolerancën e skemës (< 1 L).
 * Nëse nuk përputhet, dokumenti nuk futet si `posted` — shkon `review` me arsyen.
 */
export function normalizeCis(raw: RawInvoice, kind: DocKind): NormalizedDoc | null {
  const invNum = String(pick(raw, 'invoiceNumber', 'nr', 'id') ?? '').trim();
  if (!invNum) return null;
  const issue = asDate(pick(raw, 'issueDate', 'date')) ?? asDate(new Date());
  if (!issue) return null;
  const total = round2(toNum(pick(raw, 'totalAmount', 'total', 'amount')));
  const vat = round2(toNum(pick(raw, 'vatAmount', 'vat')));
  const wo = round2(toNum(pick(raw, 'subtotalAmount', 'totalWithoutVat')) || (total - vat));
  const rawItems = (Array.isArray(raw.items) ? raw.items : Array.isArray(raw.lines) ? raw.lines : []) as RawInvoice[];
  const items: CisItem[] = rawItems.map((it) => {
    const qty = round2(toNum(pick(it, 'quantity', 'qty')) ?? 0);
    const price = round2(toNum(pick(it, 'price', 'unitPrice', 'unit_price')) ?? 0);
    const line = round2(toNum(pick(it, 'lineTotal', 'lineTotalAmount', 'line_total')) ?? qty * price);
    return { name: String(pick(it, 'name', 'itemName', 'description') ?? 'pa emër').trim(), qty, unit_price: price, line_total: line };
  });
  const sumItems = round2(items.reduce((s, x) => s + x.line_total, 0));
  let reason: string | null = null;
  if (Math.abs(wo + vat - total) >= 1) reason = `∑ pa TVSH (${wo}) + TVSH (${vat}) ≠ totali (${total})`;
  else if (items.length && Math.abs(sumItems - total) >= 1) reason = `∑ e rreshtave (${sumItems}) ≠ totali (${total})`;
  const paid = /^(1|true|po|yes|paid)$/i.test(String(pick(raw, 'isPaid', 'paid') ?? ''));
  return {
    inv_num: invNum,
    kind,
    source: 'cis',
    status: reason ? 'review' : 'posted',
    issue_date: issue,
    pay_deadline: asDate(pick(raw, 'dueDate', 'payDeadline')),
    counterparty_name: String(pick(raw, 'customerName', 'partnerName', 'supplierName') ?? '—').trim(),
    counterparty_nipt: ((): string | null => {
      const n = String(pick(raw, 'customerNipt', 'partnerNipt', 'nipt') ?? '').trim();
      return n ? n : null;
    })(),
    total_wo_vat: wo,
    vat,
    total,
    currency_code: String(pick(raw, 'currencyCode', 'currency') ?? 'ALL').slice(0, 3).toUpperCase(),
    ex_rate: round2(toNum(pick(raw, 'exchangeRate', 'exRate')) ?? 1) || 1,
    fic: asFic(pick(raw, 'fic')),
    iic: ((): string | null => { const s = String(pick(raw, 'iic') ?? '').trim(); return s ? s.slice(0, 120) : null })(),
    is_paid: paid,
    paid_at: paid ? asDate(pick(raw, 'paidDate')) : null,
    confidence: reason ? 0.6 : 1,
    items,
    review_reason: reason,
  };
}

/** trupi për `documents` (pa items; pa fusha që i vendos trigger-i) */
export function docRow(d: NormalizedDoc, companyId: string, activityId: string | null, counterpartyId: string | null) {
  return {
    company_id: companyId,
    activity_id: activityId,
    kind: d.kind,
    source: d.source,
    status: d.status,
    counterparty_id: counterpartyId,
    inv_num: d.inv_num,
    issue_date: d.issue_date,
    pay_deadline: d.pay_deadline,
    total_wo_vat: d.total_wo_vat,
    vat: d.vat,
    total: d.total,
    currency_code: d.currency_code,
    ex_rate: d.ex_rate,
    fic: d.fic,
    iic: d.iic,
    is_paid: d.is_paid,
    paid_at: d.paid_at,
    confidence: d.confidence,
    description: d.review_reason ? `CIS: ${d.review_reason}` : null,
  };
}

export async function sha256Hex(buf: ArrayBuffer): Promise<string> {
  const h = await crypto.subtle.digest('SHA-256', buf);
  return Array.from(new Uint8Array(h)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export const extOf = (mime: string): string =>
  /png/i.test(mime) ? 'png' : /webp/i.test(mime) ? 'webp' : /pdf/i.test(mime) ? 'pdf' : 'jpg';
