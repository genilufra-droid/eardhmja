/**
 * Thirrje për një model vizioni (API-së OpenAI-compatible) që kthen JSON.
 * Nuk varet nga SDK: një fetch + një parser i rreptë, sepse rezultati duhet
 * të kalojë në INSERT — prandaj çdo fushë tipizohet KËTU, jo më vonë.
 */
import { env } from './config.ts';
import { round2, asDate } from './normalize.ts';

export interface OcrFields {
  nr: string | null;
  date: string | null;
  party_name: string | null;
  party_nipt: string | null;
  total_wo_vat: number | null;
  vat: number | null;
  total: number | null;
  currency: string;
  fic: string | null;
  iic: string | null;
  items: { name: string; qty: number; unit_price: number; line_total: number }[];
  /** besimi i modelit 0..1; nëse s'mundet, llogaritet nga plotësia e fushave */
  confidence: number;
  fields_low: string[];
  raw: Record<string, unknown>;
  note: string | null;
}

const REQUIRED: (keyof OcrFields)[] = ['nr', 'date', 'party_name', 'total'];
export const PROMPT_VERSION = 'v3';

export const OCR_SYSTEM = [
  'Je ekstraktues faturash shqiptare. Kthehen VETËM një objekt JSON, pa koment.',
  'Fushat: nr (numri i faturës, p.sh. "286/2026"), date (YYYY-MM-DD), party_name, party_nipt,',
  'total_wo_vat, vat, total (numra pa presje mijëshe, p.sh. 14716.66), currency (ALL/EUR),',
  'fic (UUID 36 kark nëse shihet te blloku i NSLF-së), iic (varg nëse shihet),',
  'items: [{name, qty, unit_price, line_total}], confidence (0..1 sa je i sigurt).',
  'Rregulla: (1) asnjë vlerë e shpikur — nëse nuk lexohet, jep null; (2) numrat shqip:',
  '"1.234,56" = 1234.56; (3) totali = total_wo_vat + vat (në mungesë të njërës, llogarit',
  'njërën nga dy të tjerat); (4) confidence ≤ 0.6 kur nr ose total është i paqartë.',
].join(' ');

export function buildUserPrompt(mimeHint: string): string {
  return [
    `Foto/skan fature (${mimeHint}). Kthe JSON-in sipas skemës.`,
    'Kërko veçanërisht: "Fatura nr.", "Data e lëshimit", "NIPT/PI", "Vlera pa TVSH", "TVSH", "Totali",',
    'si dhe bllokun "FIC"/"IIC" (POS/NSLF). Nëse ka më shumë faqe, mblidh rreshtat e gjitha.',
  ].join(' ');
}

/** Lexon tekstin e modelit → JSON (pranon edhe blloqe ```json … ```, edhe rreshta përreth) */
export function parseModelJson(text: string): Record<string, unknown> | null {
  const cleaned = String(text || '').replace(/```(json)?/gi, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    const j = JSON.parse(cleaned.slice(start, end + 1)) as unknown;
    return j && typeof j === 'object' ? (j as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** Vargu i modelit → OcrFields të tipizuara, me plotësim logjik + fields_low */
export function toFields(j: Record<string, unknown>): OcrFields {
  const num = (k: string): number | null => {
    const v = j[k];
    if (typeof v === 'number') return round2(v);
    if (typeof v === 'string') {
      const s = v.replace(/\s/g, '').replace(/\.(?=\d{3}\b)/g, '').replace(',', '.');
      const n = Number(s);
      return isFinite(n) ? round2(n) : null;
    }
    return null;
  };
  const str = (k: string): string | null => {
    const v = j[k];
    return v == null || v === '' || v === 'null' ? null : String(v).trim();
  };
  const itemsRaw = Array.isArray(j.items) ? j.items : [];
  const items = (itemsRaw as Record<string, unknown>[]).map((it) => {
    const qty = Number(typeof it.qty === 'number' ? it.qty : Number(String(it.qty ?? '').replace(',', '.')) || 0);
    const unit = Number(typeof it.unit_price === 'number' ? it.unit_price : Number(String(it.unit_price ?? '').replace(',', '.')) || 0);
    const lt = Number(typeof it.line_total === 'number' ? it.line_total : unit * qty);
    return { name: String(it.name ?? 'pa emër').trim(), qty: round2(qty), unit_price: round2(unit), line_total: round2(lt) };
  });
  let total = num('total');
  let wo = num('total_wo_vat');
  let vat = num('vat');
  let fixed = false;
  if (total == null && wo != null && vat != null) { total = round2(wo + vat); fixed = true; }
  else if (wo == null && total != null && vat != null) { wo = round2(total - vat); fixed = true; }
  else if (vat == null && total != null && wo != null) { vat = round2(total - wo); fixed = true; }
  const low: string[] = [];
  for (const k of REQUIRED) if (j[k] == null || j[k] === '') low.push(k);
  if (total == null) low.push('total');
  if (wo == null || vat == null) low.push('tvsh');
  if (!str('fic')) low.push('fic');
  const declared = Number(j.confidence);
  const filled = 1 - Math.min(1, low.length / 6);
  const confidence = isFinite(declared) && declared > 0 && declared <= 1
    ? Math.min(declared, fixed ? 0.95 : 1)
    : round2(filled * 0.9 * 100) / 100;
  return {
    nr: str('nr'), date: asDate(j.date), party_name: str('party_name'), party_nipt: str('party_nipt'),
    total_wo_vat: wo, vat, total, currency: (str('currency') ?? 'ALL').slice(0, 3).toUpperCase(),
    fic: ((): string | null => {
      const s = str('fic');
      return s && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s) ? s.toLowerCase() : null;
    })(),
    iic: str('iic'), items, confidence, fields_low: low, raw: j,
    note: fixed ? 'Një nga tre shumat u llogarit nga dy të tjerat' : null,
  };
}

export interface VisionOut {
  fields: OcrFields;
  model: string;
  usage: { prompt_tokens?: number; completion_tokens?: number } | null;
  latencyMs: number;
}

/** Një thirrje te API-ja e konfiguruar (LLM_API_URL / LLM_API_KEY / LLM_MODEL) */
export async function readInvoiceImage(bytes: Uint8Array, mime: string): Promise<VisionOut> {
  const e = env();
  if (!e.LLM_API_URL || !e.LLM_API_KEY || !e.LLM_MODEL) {
    throw new Error('OCR i pa konfiguruar: mungojnë sekretet LLM_API_URL / LLM_API_KEY / LLM_MODEL');
  }
  const t0 = Date.now();
  const b64 = toB64(bytes);
  const res = await fetch(e.LLM_API_URL.replace(/\/+$/, '') + '/chat/completions', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: 'Bearer ' + e.LLM_API_KEY },
    body: JSON.stringify({
      model: e.LLM_MODEL,
      temperature: 0,
      response_format: { type: 'json_object' },
      max_tokens: 1800,
      messages: [
        { role: 'system', content: OCR_SYSTEM },
        {
          role: 'user',
          content: [
            { type: 'text', text: buildUserPrompt(mime) },
            { type: 'image_url', image_url: { url: `data:${mime};base64,${b64}` } },
          ],
        },
      ],
    }),
  });
  if (!res.ok) throw new Error(`LLM ${res.status} ${res.statusText || ''}`.trim());
  const j = (await res.json()) as Record<string, unknown>;
  const choices = j.choices as { message?: { content?: string } }[] | undefined;
  const text = choices?.[0]?.message?.content ?? '';
  const parsed = parseModelJson(text);
  if (!parsed) throw new Error('LLM dha tekst jo-JSON: ' + String(text).slice(0, 120));
  const usage = j.usage as VisionOut['usage'];
  return { fields: toFields(parsed), model: e.LLM_MODEL, usage: usage ?? null, latencyMs: Date.now() - t0 };
}

export function toB64(u8: Uint8Array): string {
  let bin = '';
  const CH = 0x8000;
  for (let i = 0; i < u8.length; i += CH) bin += String.fromCharCode.apply(null, Array.from(u8.subarray(i, i + CH)));
  return btoa(bin);
}
