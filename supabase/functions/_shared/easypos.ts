/**
 * Klient i lehtë për easyPos Cloud. Dy burime:
 *   1) CIS        → faturat e blerjes dhe të shitjes (lexim)
 *   2) Dokumenti  → PDF-ja/nafta fiskale sipas IIC (e njëjta rrugë që përdor faqja)
 *
 * Kontrata është e njëjtë me atë që thërret index.html (fiskEndpoint / syncCIS),
 * që të dyja palët të marrin të njëjtat të dhëna.
 */
import type { RawInvoice } from './normalize.ts';

export interface CisPage { rows: RawInvoice[]; page: number; pages: number; total: number }

export interface EasyPosOpts {
  base: string;   // p.sh. https://cloud.easypos.al
  token: string;  // Bearer për NIPT-in përkatës
  fetchImpl?: typeof fetch;
}

const cisPath = (kind: 'purchases' | 'sales') => `/utilities/cis-invoices/${kind}`;

/** Një faqe CIS. Pranon si {rows:[…]} ashtu edhe array të pastër. */
export async function cisPage(
  o: EasyPosOpts,
  kind: 'purchases' | 'sales',
  page: number,
  fromDate: string,
  toDate: string,
  perPage = 200,
): Promise<CisPage> {
  if (!o.base || !o.token) throw new Error('easyPos: mungon base URL ose token');
  const f = o.fetchImpl ?? fetch;
  const res = await f(o.base.replace(/\/+$/, '') + cisPath(kind), {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: 'Bearer ' + o.token },
    body: JSON.stringify({ page, perPage, from: fromDate, to: toDate }),
  });
  if (!res.ok) throw new Error(`easyPos CIS ${res.status} ${res.statusText || ''}`.trim());
  const j = (await res.json()) as Record<string, unknown>;
  const rows = (Array.isArray(j) ? j : Array.isArray(j.data) ? j.data : Array.isArray(j.invoices) ? j.invoices :
    Array.isArray(j.rows) ? j.rows : Array.isArray((j.content as unknown[])) ? (j.content as unknown[]) : []) as RawInvoice[];
  const total = Number(j.total ?? j.totalElements ?? rows.length) || rows.length;
  const pages = Number(j.pages ?? j.totalPages ?? 1) || 1;
  return { rows, page: Number(j.page ?? page) || page, pages, total };
}

/** Sa faqe ka në dispozicion — mbrojtje nga pafundësia. */
export async function cisAll(
  o: EasyPosOpts,
  kind: 'purchases' | 'sales',
  fromDate: string,
  toDate: string,
  perPage = 200,
  maxPages = 200,
): Promise<RawInvoice[]> {
  const out: RawInvoice[] = [];
  for (let p = 1; p <= maxPages; p++) {
    const r = await cisPage(o, kind, p, fromDate, toDate, perPage);
    out.push(...r.rows);
    if (r.rows.length < perPage) break;
    if (p >= (r.pages || 1)) break;
  }
  return out;
}

export type PdfType = 'eInvoice' | 'A4' | 'receipt';

/** Dokumenti fiskal (PDF ose PNG për recepta) si bajt. */
export async function invoiceDoc(o: EasyPosOpts, iic: string, pdfType: PdfType, lang = 'sq'): Promise<{ bytes: Uint8Array; mime: string }> {
  if (!iic) throw new Error('dokumenti pa IIC (NSLF)');
  const f = o.fetchImpl ?? fetch;
  const res = await f(o.base.replace(/\/+$/, '') + '/fiscalisation-service/v1/invoice/pdf', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: pdfType === 'receipt' ? 'image/png, application/pdf' : 'application/pdf',
      authorization: 'Bearer ' + o.token,
    },
    body: JSON.stringify({ iic, pdfType, lang }),
  });
  if (!res.ok) throw new Error(`easyPos dokument ${res.status} ${res.statusText || ''}`.trim());
  const mime = res.headers.get('content-type') || 'application/pdf';
  if (/json/i.test(mime)) {
    const j = (await res.json()) as Record<string, unknown>;
    const b64 = String(j.pdf ?? j.file ?? j.content ?? j.base64 ?? '');
    const bytes = fromB64(b64);
    if (!bytes) throw new Error('JSON pa përmbajtje dokumenti');
    return { bytes, mime: /png/i.test(String(j.type ?? '')) ? 'image/png' : 'application/pdf' };
  }
  const buf = await res.arrayBuffer();
  if (!buf.byteLength) throw new Error('përgjigje bosh nga easyPos');
  return { bytes: new Uint8Array(buf), mime };
}

export function fromB64(s: string): Uint8Array | null {
  const t = String(s || '').replace(/^data:[^,]*,/, '').replace(/[^A-Za-z0-9+/=]/g, '');
  if (!t || t.length % 4) return null;
  const bin = atob(t);
  const u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return u;
}
