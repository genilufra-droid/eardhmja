/**
 * ocr-extract — Foto/skan në Storage → dokument i regjistruar (ose në review).
 *
 * Rrjedha (e njëjtë logjika me prototipin, vetëm se tani me bazë reale):
 *   1. ngarko skedarin nga bucket `docs` (id-et e lejuara vijnë nga RLS e Storage)
 *   2. sha256 → nëse i njëjti skedar ekziston tashmë: KTHEJIM i dokumentit ekzistues
 *      (parandalon dyfishimin kur përdoruesi e ngarkon dy herë të njëjtën foto)
 *   3. model i vizionit → JSON i tipizuar (vision.ts)
 *   4. validim aritmetik: ∑ pa TVSH + TVSH = totali, data e vlefshme, NIPT 10 kark
 *   5. kërkim në CIS (cis-lookup) → nëse fatura ekziston aty, dokumenti OCR shënohet
 *      `duplicate_in_cis` dhe lidhet; regjistrimi dyfish nuk ndodh
 *   6. skala e autonomisë: status `posted` VETËM kur besueshmëria ≥ pragut dhe
 *      arithmetic-ok; përndryshe `review`. `extraction_runs` + `audit_log` shkruhen gjithmonë.
 *
 * Thirrje:
 *   POST /functions/v1/ocr-extract { "path": "docs/<company>/<sha>.jpg", "company_id": "…",
 *                                    "kind"?: "purchase", "activity_id"?: "…", "force"?: true }
 *   Authorization: Bearer <jwt përdoruesit>   (cron/i brendshëm nuk bën OCR)
 */
import { json, withCors, env } from '../_shared/config.ts';
import { adminClient } from '../_shared/admin.ts';
import { easyPosFor } from '../_shared/admin.ts';
import { authorize, canWrite } from '../_shared/auth.ts';
import { readInvoiceImage, PROMPT_VERSION } from '../_shared/vision.ts';
import { findInCis, totalsOk } from '../_shared/cis-lookup.ts';
import { round2, sha256Hex } from '../_shared/normalize.ts';
import type { OcrResult, DocRow } from '../_shared/types.ts';

const NIPT_OK = /^[A-Za-z]\d{10}[A-Za-z]$/;

Deno.serve((req: Request) => withCors(req, async (r) => {
  if (r.method !== 'POST') return json({ error: 'Vetëm POST (ngarkesë dokumenti)' }, 405);
  let body: Record<string, unknown>;
  try {
    body = (await r.json()) as Record<string, unknown>;
  } catch {
    return json({ error: 'Trupi duhet të jetë JSON' }, 400);
  }
  const path = String(body.path ?? '');
  const companyId = String(body.company_id ?? '');
  if (!/^docs\/[0-9a-f-]{36}\/[0-9a-f]{64}\.(jpg|jpeg|png|webp|pdf)$/i.test(path)) {
    return json({ error: 'path i papranuar; forma e pritur: docs/<company_uuid>/<sha256>.<jpg|png|webp|pdf>' }, 400);
  }
  if (!companyId) return json({ error: 'company_id është i detyrueshëm' }, 400);

  let caller;
  try {
    caller = await authorize(r);
  } catch (e) {
    return json({ error: (e as Error).message }, (e as { status?: number }).status ?? 401);
  }
  if (!canWrite(caller, [companyId])) {
    return json({ error: 'Regjistrimi kërkon rol owner / menaxhere / kontabil në këtë kompani' }, 403);
  }

  const sb = adminClient();
  const e = env();
  const minConf = Number(e.OCR_MIN_CONFIDENCE) || 0.97;

  /* 1 · bajtet nga Storage */
  const { data: blob, error: dlErr } = await sb.storage.from('docs').download(path.replace(/^docs\//, ''));
  if (dlErr || !blob) return json({ error: 'Skedari nuk u gjet në bucket-in docs: ' + (dlErr?.message ?? path) }, 404);
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const mime = String(blob.type || (/\.(pdf)$/i.test(path) ? 'application/pdf' : 'image/jpeg'));
  const hash = await sha256Hex(bytes.buffer as ArrayBuffer);

  /* 2 · idempotentë: i njëjti skedar → i njëjti dokument */
  const { data: existing } = await sb.from('documents')
    .select('id, status, inv_num, total, confidence, sha256').eq('sha256', hash).eq('company_id', companyId).maybeSingle();
  if (existing && body.force !== true) {
    return json({
      action: 'registered', doc_id: existing.id, path, sha256: hash, model: 'cache', confidence: Number(existing.confidence ?? 1),
      fields: { nr: existing.inv_num, total: existing.total }, fields_low: [], cis_match: null,
      note: 'i njëjti sha256 ishte procesuar më parë (force=true për ta ritjuritur)',
    } as OcrResult & { note: string });
  }

  /* 3 · modeli i vizionit */
  let vision;
  try {
    vision = await readInvoiceImage(bytes, mime);
  } catch (err) {
    const note = (err as Error).message;
    await sb.from('audit_log').insert({
      actor: caller.userId, company_id: companyId, action: 'ocr.error',
      payload: { path, sha256: hash, note },
    });
    return json({ error: note, path, sha256: hash }, /pa konfiguruar/.test(note) ? 400 : 502);
  }
  const f = vision.fields;

  /* 4 · validime (të njëjtat rregulla si check constraints në bazë) */
  const problems: string[] = [];
  if (!f.nr) problems.push('numri i faturës s’u lexua');
  if (!f.date) problems.push('data s’u lexua');
  if (!totalsOk(f)) problems.push('∑ pa TVSH + TVSH ≠ totali');
  if (f.party_nipt && !NIPT_OK.test(f.party_nipt)) problems.push('NIPT ' + f.party_nipt + ' s’ka formën 1+10+1');
  const sumItems = round2(f.items.reduce((s, x) => s + x.line_total, 0));
  if (f.items.length && f.total != null && Math.abs(sumItems - f.total) >= 1) problems.push(`∑ rreshtave ${sumItems} ≠ ${f.total}`);

  /* 5 · përputhja me CIS */
  const { data: company } = await sb.from('companies').select('*').eq('id', companyId).maybeSingle();
  const ep = easyPosFor(company ?? { id: companyId });
  let cis = null;
  if (ep.token) {
    try {
      cis = await findInCis(ep, 'purchases', { nr: f.nr, nipt: f.party_nipt, total: f.total, date: f.date, fic: f.fic });
    } catch (err) {
      problems.push('CIS: ' + (err as Error).message);
    }
  }
  let linkedDocId: string | null = null;
  if (cis?.fic) {
    const { data: cd } = await sb.from('documents').select('id, status').eq('company_id', companyId).eq('fic', cis.fic).maybeSingle();
    linkedDocId = cd?.id ? String(cd.id) : null;
  }

  /* 6 · statusi sipas autonomisë */
  const autoOk = f.confidence >= minConf && !problems.length;
  const duplicate = !!cis && (cis.strength === 'fic' || (cis.strength === 'nipt_total_date' && !!linkedDocId));
  const status: DocRow['status'] = duplicate ? 'rejected' : autoOk ? 'posted' : 'review';
  let action: OcrResult['action'] = duplicate ? 'duplicate_in_cis' : status === 'posted' ? 'registered' : 'review';
  if (body.dryRun === true) action = 'not_registered';

  let docId: string | null = linkedDocId;
  if (action !== 'not_registered') {
    const cpId = await ensureParty(sb, f.party_name, f.party_nipt);
    const row: DocRow = {
      company_id: companyId,
      activity_id: body.activity_id ? String(body.activity_id) : await defaultActivity(sb, companyId),
      kind: (body.kind === 'sale' ? 'sale' : 'purchase'),
      source: 'ocr',
      status,
      counterparty_id: cpId,
      inv_num: f.nr ?? 'pa nr',
      issue_date: f.date ?? new Date().toISOString().slice(0, 10),
      pay_deadline: null,
      total_wo_vat: f.total_wo_vat ?? 0,
      vat: f.vat ?? 0,
      total: f.total ?? round2((f.total_wo_vat ?? 0) + (f.vat ?? 0)),
      currency_code: f.currency || 'ALL',
      ex_rate: 1,
      fic: f.fic,
      iic: f.iic,
      is_paid: false,
      paid_at: null,
      confidence: f.confidence,
      description: [
        `OCR (${vision.model}, ${PROMPT_VERSION}) besueshmëri ${f.confidence}`,
        problems.length ? '· ' + problems.join(' · ') : '',
        cis ? `· CIS: ${cis.inv_num} (${cis.strength})${cis.fic ? ' FIC ' + cis.fic : ''}` : '',
        f.note ? '· ' + f.note : '',
      ].filter(Boolean).join(' '),
      storage_path: path,
      sha256: hash,
    };
    if (status === 'posted') {
      row.reviewed_by = caller.userId;
      row.reviewed_at = new Date().toISOString();
    }
    if (duplicate && linkedDocId) {
      docId = linkedDocId;
    } else {
      const { data: ins, error: ie } = await sb.from('documents').insert(row).select('id').maybeSingle();
      if (ie) return json({ error: 'documents: ' + ie.message, problems, path, sha256: hash }, 400);
      docId = ins?.id ? String(ins.id) : null;
    }
    if (docId && f.items.length && !duplicate) {
      await sb.from('document_items').insert(f.items.map((it) => ({
        document_id: docId, name: it.name, qty: it.qty, unit_price: it.unit_price, line_total: it.line_total,
      })));
    }
    const { error: ee } = await sb.from('extraction_runs').insert({
      document_id: docId, model: vision.model, prompt_version: PROMPT_VERSION, confidence: f.confidence,
      fields_low: f.fields_low, raw: { ...f.raw, _problems: problems, _cis: cis, _usage: vision.usage, _ms: vision.latencyMs },
    });
    if (ee) problems.push('extraction_runs: ' + ee.message);
    await sb.from('audit_log').insert({
      actor: caller.userId, company_id: companyId, action: 'ocr.' + action,
      payload: { path, sha256: hash, doc_id: docId, confidence: f.confidence, status, problems, cis: cis?.inv_num ?? null },
    });
  }

  const out: OcrResult = {
    path, sha256: hash, model: vision.model, confidence: f.confidence,
    fields: f as unknown as Record<string, unknown>, fields_low: f.fields_low,
    cis_match: cis ? { fic: cis.fic, inv_num: cis.inv_num, total: cis.total, status: cis.status } : null,
    action, doc_id: docId, note: problems.length ? problems.join(' · ') : null,
  };
  return json(out, action === 'not_registered' || status === 'review' ? 200 : 201);
}));

async function defaultActivity(sb: ReturnType<typeof adminClient>, companyId: string): Promise<string | null> {
  const { data } = await sb.from('activities').select('id').eq('company_id', companyId).limit(1).maybeSingle();
  return data?.id ? String(data.id) : null;
}

async function ensureParty(sb: ReturnType<typeof adminClient>, name: string | null, nipt: string | null): Promise<string | null> {
  if (!name) return null;
  if (nipt) {
    const { data } = await sb.from('counterparties').select('id').eq('nipt', nipt).maybeSingle();
    if (data?.id) return String(data.id);
  }
  const { data } = await sb.from('counterparties').insert({ name: name.trim(), nipt: nipt || null, country: 'AL' })
    .select('id').maybeSingle();
  return data?.id ? String(data.id) : null;
}
