/**
 * Kërkim i një fature në CIS sipas ndeshjes së dhëna OCR.
 * Pse: dy dokumente të së njëjtës fature (një OCR + një CIS) dyfishojnë TVTH-në.
 * Rèndësia: përputhja bëhet me NIPT + total + dritë datash, ALLOGJIKISHT jo me emër.
 */
import { cisAll } from './easypos.ts';
import { normalizeCis, round2 } from './normalize.ts';

export interface CisMatch {
  inv_num: string;
  fic: string | null;
  iic: string | null;
  issue_date: string;
  total: number;
  status: 'posted' | 'review' | 'rejected';
  /** sa i fortë është përputhja */
  strength: 'fic' | 'nipt_total_date' | 'total_date';
}

export interface OcrHints {
  nr?: string | null;
  nipt?: string | null;
  total?: number | null;
  date?: string | null;
  fic?: string | null;
}

const shiftDay = (day: string, d: number): string => {
  const t = new Date(day + 'T00:00:00Z');
  t.setUTCDate(t.getUTCDate() + d);
  return t.toISOString().slice(0, 10);
};

/**
 * Kthen faturën e CIS që përputhet, ose null.
 * `windowDays` = sa ditë para/pas datës së OCR-it lexohet CIS (default 20).
 */
export async function findInCis(
  o: { base: string; token: string },
  kind: 'purchases' | 'sales',
  hints: OcrHints,
  windowDays = 20,
): Promise<CisMatch | null> {
  if (!o.base || !o.token) return null;
  const anchor = hints.date ?? shiftDay(new Date().toISOString().slice(0, 10), 0);
  const rows = await cisAll(o, kind, shiftDay(anchor, -windowDays), shiftDay(anchor, windowDays));
  let best: CisMatch | null = null;
  for (const raw of rows) {
    const d = normalizeCis(raw, kind === 'purchases' ? 'purchase' : 'sale');
    if (!d) continue;
    if (hints.fic && d.fic && d.fic === hints.fic) {
      return { inv_num: d.inv_num, fic: d.fic, iic: d.iic, issue_date: d.issue_date, total: d.total, status: d.status, strength: 'fic' };
    }
    const sameTotal = hints.total != null && Math.abs(round2(hints.total) - d.total) < 1;
    const sameNipt = !!hints.nipt && !!d.counterparty_nipt &&
      hints.nipt!.toUpperCase().replace(/\s/g, '') === d.counterparty_nipt.toUpperCase().replace(/\s/g, '');
    const nearDate = !!d.issue_date && !!hints.date && Math.abs(daysBetween(d.issue_date, hints.date)) <= windowDays;
    const sameNr = !!hints.nr && normalizeNr(d.inv_num) === normalizeNr(hints.nr);
    const strength: CisMatch['strength'] | null =
      sameNr && sameTotal ? 'nipt_total_date' : sameNipt && sameTotal && nearDate ? 'nipt_total_date' :
        sameTotal && nearDate ? 'total_date' : null;
    if (strength && (!best || rank(strength) > rank(best.strength))) {
      best = { inv_num: d.inv_num, fic: d.fic, iic: d.iic, issue_date: d.issue_date, total: d.total, status: d.status, strength };
    }
  }
  return best;
}

const rank = (s: CisMatch['strength']): number => (s === 'fic' ? 3 : s === 'nipt_total_date' ? 2 : 1);

/** 286/2026 · 286-2026 · "F-286/2026" → "286/2026" */
function normalizeNr(x: unknown): string {
  const m = /(\d[\d/]*)\s*\/\s*(\d{4})/.exec(String(x || ''));
  return m ? `${m[1].replace(/\s/g, '')}/${m[2]}` : String(x || '').trim().toLowerCase();
}

function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(a + 'T00:00:00Z') - Date.parse(b + 'T00:00:00Z')) / 86400000);
}

/** Numrat që duhet të përputhen me dokumentin: ∑ (pa TVSH) + TVSH = totali */
export function totalsOk(o: { total_wo_vat?: number | null; vat?: number | null; total?: number | null }): boolean {
  const t = round2(o.total ?? 0);
  if (!t) return false;
  return Math.abs(round2(o.total_wo_vat ?? 0) + round2(o.vat ?? 0) - t) < 1;
}
