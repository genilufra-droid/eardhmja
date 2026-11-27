/**
 * sync-cis — Marrja e faturave nga CIS (easyPos Cloud) dhe regjistrimi i tyre.
 *
 * Ç\'ben:
 *   1. lexon kompanitë që thirrësi i sheh (RLS: anësi + rolet nga memberships)
 *   2. thërret /utilities/cis-invoices/purchases dhe /sales për dritën e datave
 *   3. normalizon (numra, data, FIC, ∑ rreshtave) → `documents` + `document_items`
 *   4. shënon çdo ndryshim në `audit_log` (invariantja: asnjë efekt tatimor pa gjurmë)
 *   5. mbyll me `sync_runs` (fetched/inserted) që shihet te Settings → Sinkronizimet
 *
 * Autonomia (L0-L3 nga Settings): në L0 funksioni NUK shkruan dokumente — vetëm
 * raporton ç\'ka gjetur; në L1-L2 shkruan si `posted` kur ∑ përputhet, përndryshe `review`.
 *
 * Thirrje:
 *   POST /functions/v1/sync-cis
 *   { "scope": "last_7d" | "last_30d" | "month" | { "from": "2026-10-01", "to": "2026-10-31" },
 *     "company_id"?: "…", "kind"?: "purchases" | "sales", "dryRun"?: true, "applyStock"?: false }
 *   Authorization: Bearer <jwt përdoruesi>   (ose Bearer <CRON_SECRET> për cron-in)
 *
 * Rregulli i identitetit: dokumenti pa FIC nuk bëhet `posted` (unique nulls-not-distinct
 * (company_id, fic) do t\'i forconte dy dokumente të tilla të njëra-tjetrës); ai shkon
 * në `review` me shënim, dhe zëvendësohet nga versioni me FIC kur vjen në CIS.
 */
import { json, withCors, corsHeaders, env } from '../_shared/config.ts';
import { adminClient } from '../_shared/admin.ts';
import { easyPosFor } from '../_shared/admin.ts';
import { authorize, canRead, canWrite, visibleCompanies } from '../_shared/auth.ts';
import { cisAll } from '../_shared/easypos.ts';
import type { CisKind, Company, DocRow, SyncSummary } from '../_shared/types.ts';
import { normalizeCis, round2 } from '../_shared/normalize.ts';
import type { NormalizedDoc, RawInvoice } from '../_shared/normalize.ts';

const KIND_OF: Record<string, CisKind> = { purchases: 'purchase', sales: 'sale' };

function windowOf(scope: unknown): { from: string; to: string } {
  const to = new Date().toISOString().slice(0, 10);
  if (scope && typeof scope === 'object') {
    const s = scope as { from?: string; to?: string };
    return { from: s.from ?? to.slice(0, 8) + '01', to: s.to ?? to };
  }
  if (scope === 'last_30d') return { from: shift(to, -30), to };
  if (scope === 'month') return { from: to.slice(0, 8) + '01', to };
  if (scope === 'last_90d') return { from: shift(to, -90), to };
  return { from: shift(to, -7), to };
}
function shift(day: string, d: number): string {
  const t = new Date(day + 'T00:00:00Z');
  t.setUTCDate(t.getUTCDate() + d);
  return t.toISOString().slice(0, 10);
}

/** konteksti i kompanisë: aktivitete/depo (një herë për kompani, jo për faturë) */
interface Ctx {
  company: Company;
  activities: Record<string, string>;
  warehouseId: string | null;
  autonomy: number;
}

async function loadCtx(sb: ReturnType<typeof adminClient>, c: Company, wantedActivity: string | null, autonomy: number): Promise<Ctx> {
  const { data: acts } = await sb.from('activities').select('id, name');
  const activities: Record<string, string> = {};
  const { data: wh } = await sb.from('warehouses').select('id').limit(1).maybeSingle();
  const list = (acts ?? []).filter((a: { company_id: string }) => a.company_id === c.id);
  for (const a of list) activities[String(a.id)] = String(a.id);
  const act = wantedActivity ?? (list.length === 1 ? String(list[0].id) : null);
  const auton = autonomy; // L0-L3 nga Settings; dërgohet me kërkesën (default L2)
  return {
    company: { ...c, active_activity_id: act },
    activities,
    warehouseId: wh?.id ? String(wh.id) : null,
    autonomy: isFinite(auton) ? auton : 2,
  };
}

/** Palët: gjej nga NIPT-i, përndryjq krijo (emri pastrohet nga hapësirat e tepërta) */
async function ensureCounterparty(sb: ReturnType<typeof adminClient>, name: string, nipt: string | null): Promise<string | null> {
  const clean = String(name || '').replace(/\s+/g, ' ').trim();
  if (!clean || clean === '—') return null;
  if (nipt) {
    const { data: hit } = await sb.from('counterparties').select('id, name').eq('nipt', nipt).maybeSingle();
    if (hit?.id) {
      if (String(hit.name) !== clean) await sb.from('counterparties').update({ name: clean }).eq('id', hit.id);
      return String(hit.id);
    }
  }
  const { data, error } = await sb.from('counterparties')
    .insert({ name: clean, nipt: nipt || null, country: 'AL' }).select('id').maybeSingle();
  if (error) {
    // NIPT tashmë i regjistruar nga një kompani tjetër → merr atë rresht
    const { data: again } = await sb.from('counterparties').select('id').eq('nipt', nipt ?? '—').maybeSingle();
    if (again?.id) return String(again.id);
    return null;
  }
  return data?.id ? String(data.id) : null;
}

interface SaveResult {
  action: 'insert' | 'update' | 'skip';
  docId: string | null;
  note: string | null;
}

async function saveDoc(
  sb: ReturnType<typeof adminClient>,
  ctx: Ctx,
  d: NormalizedDoc,
  dryRun: boolean,
  actorId: string | null,
): Promise<SaveResult> {
  const companyId = String(ctx.company.id);
  if (dryRun || ctx.autonomy <= 0) {
    return { action: 'skip', docId: null, note: dryRun ? 'dryRun' : 'autonomia = L0 (vetëm mbledh)' };
  }
  const cpId = await ensureCounterparty(sb, d.counterparty_name, d.counterparty_nipt);
  const row: DocRow = {
    company_id: companyId,
    activity_id: ctx.company.active_activity_id ?? null,
    kind: d.kind,
    source: 'cis',
    status: d.review_reason || !d.fic ? 'review' : 'posted',
    counterparty_id: cpId,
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
    confidence: d.review_reason ? Math.min(d.confidence, 0.9) : d.confidence,
    description: d.review_reason ?? (d.fic ? null : 'CIS: pa FIC (validim i vonshëm)'),
  };
  if (row.status === 'posted') {
    row.reviewed_by = actorId;
    row.reviewed_at = new Date().toISOString();
  }

  let docId: string | null = null;
  let action: SaveResult['action'] = 'insert';
  if (d.fic) {
    // Një upsert i verbër mbi (company_id, fic) do t'a zëvendësonte pa dallim dokumentin;
    // këtu krahasohet paraprakisht: nëse fatura ekziston dhe është e konfirmuar,
    // me të njëjtën vlerë → skip (kontabili s'preket nga rifreskimi).
    const { data: found } = await sb.from('documents').select('id, status, total')
      .eq('company_id', companyId).eq('fic', d.fic).maybeSingle();
    if (found?.id) {
      docId = String(found.id);
      action = 'update';
      const same = Math.abs(Number(found.total ?? 0) - d.total) < 1;
      if (String(found.status) === 'posted' && same) {
        return { action: 'skip', docId, note: 'e njëjta vlerë, dokument i konfirmuar' };
      }
      const { error } = await sb.from('documents').update(row).eq('id', docId);
      if (error) return { action: 'skip', docId, note: error.message };
    } else {
      const { data, error } = await sb.from('documents').insert(row).select('id').maybeSingle();
      if (error) return { action: 'skip', docId: null, note: error.message };
      docId = data?.id ? String(data.id) : null;
    }
  } else {
    const { data: found } = await sb.from('documents').select('id, status')
      .eq('company_id', companyId).eq('inv_num', d.inv_num).eq('kind', d.kind).maybeSingle();
    if (found?.id) {
      docId = String(found.id);
      action = 'update';
      if (String(found.status) === 'posted') {
        return { action: 'skip', docId, note: 'tashmë e regjistruar (pa FIC për t’u përputhur)' };
      }
      const { error } = await sb.from('documents').update(row).eq('id', docId);
      if (error) return { action: 'skip', docId, note: error.message };
    } else {
      const { data, error } = await sb.from('documents').insert(row).select('id').maybeSingle();
      if (error) return { action: 'skip', docId: null, note: error.message };
      docId = data?.id ? String(data.id) : null;
    }
  }
  if (docId && d.items.length) {
    await sb.from('document_items').delete().eq('document_id', docId);
    const { error } = await sb.from('document_items').insert(
      d.items.map((it) => ({ document_id: docId, name: it.name, qty: it.qty, unit_price: it.unit_price, line_total: it.line_total })),
    );
    if (error) return { action, docId, note: `items: ${error.message}` };
  }
  await sb.from('audit_log').insert({
    actor: actorId, company_id: companyId, action: `cis.${action}`,
    payload: { inv_num: d.inv_num, kind: d.kind, total: d.total, fic: d.fic, status: row.status, via: 'sync-cis' },
  });
  return { action, docId, note: null };
}

/** Lëvizjet e stokut nga blerjet (vetëm kur kërkohet shprehimisht: applyStock) */
async function applyStock(sb: ReturnType<typeof adminClient>, ctx: Ctx, docId: string, items: NormalizedDoc['items']): Promise<number> {
  if (!docId || !ctx.warehouseId || !items.length) return 0;
  const { data: docs } = await sb.from('documents').select('id, issue_date').eq('id', docId).maybeSingle();
  if (!docs) return 0;
  const { data: arts } = await sb.from('articles').select('id, name, std_cost, shelf_life_days, unit')
    .eq('company_id', String(ctx.company.id));
  const byName = new Map<string, Record<string, unknown>>();
  for (const a of arts ?? []) byName.set(String(a.name).trim().toLowerCase(), a as Record<string, unknown>);
  let n = 0;
  for (const it of items) {
    const a = byName.get(String(it.name).trim().toLowerCase());
    if (!a) continue;
    const qty = round2(it.qty);
    if (!(qty > 0)) continue;
    const unitCost = round2(Number(a.std_cost ?? 0)) || round2(items.length ? it.unit_price : 0);
    const { error } = await sb.from('stock_movements').insert({
      company_id: String(ctx.company.id), warehouse_id: ctx.warehouseId, activity_id: ctx.company.active_activity_id ?? null,
      article_id: String(a.id), article_name: it.name, move: 'in', qty, unit_cost: unitCost,
      doc_id: docId, occurred_on: String(docs.issue_date ?? new Date().toISOString().slice(0, 10)),
    });
    if (!error) n++;
  }
  return n;
}

Deno.serve((req: Request) => withCors(req, async (r) => {
  const t0 = Date.now();
  let body: Record<string, unknown> = {};
  try {
    if (r.method === 'POST') body = (await r.json()) as Record<string, unknown>;
  } catch { /* GET pa trup = parametri defaultë */ }

  let caller;
  try {
    caller = await authorize(r);
  } catch (e) {
    return json({ error: (e as Error).message }, (e as { status?: number }).status ?? 401);
  }

  const sb = adminClient();
  const perPage = Math.max(20, Math.min(1000, Number(env().CIS_PAGE_SIZE) || 200));
  const { from, to } = windowOf(body.scope ?? 'last_7d');
  const kinds: string[] = body.kind ? [String(body.kind)] : ['purchases', 'sales'];
  const dryRun = body.dryRun === true;
  const applyStockFlag = body.applyStock === true;
  const wantedActivity = body.activity_id ? String(body.activity_id) : null;

  const allowed = visibleCompanies(caller);
  const { data: companies, error: ce } = await sb.from('companies').select('*');
  if (ce) return json({ error: 'companies: ' + ce.message }, 500);
  let targets = (companies ?? []) as Company[];
  if (body.company_id) targets = targets.filter((c) => c.id === String(body.company_id));
  if (allowed) targets = targets.filter((c) => allowed.includes(c.id));
  targets = targets.filter((c) => canRead(caller, c.id));
  if (!targets.length) return json({ error: 'Asnjë kompani e aksesueshme për këtë përdorues', from, to }, 403);

  const canWriteAny = canWrite(caller, targets.map((c) => c.id));
  if (!dryRun && !canWriteAny) {
    return json({ error: 'Rolet e lejuara për regjistrim: owner, menaxhere, kontabil (në të gjitha kompanitë)', from, to }, 403);
  }

  const sum: SyncSummary = {
    from, to, companies: 0, fetched: 0, inserted: 0, updated: 0, review: 0, skipped: 0,
    stockRows: 0, errors: [], ms: 0, dryRun,
  };

  for (const c of targets) {
    const ep = easyPosFor(c);
    if (!ep.base || !ep.token) {
      sum.errors.push(`${c.name}: pa token easyPos (sekreti EASYPOS_TOKENS, sipas NIPT / easypos_token_ref)`);
      continue;
    }
    const ctx = await loadCtx(sb, c, wantedActivity, Number(body.autonomy ?? 2));
    let fetched = 0, inserted = 0, updated = 0, review = 0, skipped = 0, stock = 0;
    for (const kind of kinds) {
      const cisKind = KIND_OF[kind] ?? 'purchase';
      let rows: RawInvoice[] = [];
      try {
        rows = await cisAll({ base: ep.base, token: ep.token }, kind as 'purchases' | 'sales',
          from, to, perPage);
      } catch (e) {
        sum.errors.push(`${c.name}/${kind}: ${(e as Error).message}`);
        continue;
      }
      fetched += rows.length;
      for (const raw of rows) {
        const d = normalizeCis(raw, cisKind);
        if (!d) { skipped++; sum.errors.push(`${c.name}: rresht CIS pa numër datë → injoruar`); continue; }
        if (d.items.length) {
          const sumIt = round2(d.items.reduce((s, x) => s + x.line_total, 0));
          if (Math.abs(sumIt - d.total) >= 1 && !d.review_reason) d.review_reason = `∑ rreshtave ${sumIt} ≠ totali ${d.total}`;
        }
        const r = await saveDoc(sb, ctx, d, dryRun, caller.userId);
        if (r.action === 'insert') { inserted++; if (d.review_reason || !d.fic) review++; } else if (r.action === 'update') updated++;
        else skipped++;
        if (applyStockFlag && r.docId && cisKind === 'purchase') stock += await applyStock(sb, ctx, r.docId, d.items);
      }
    }
    sum.companies++;
    sum.fetched += fetched; sum.inserted += inserted; sum.updated += updated;
    sum.review += review; sum.skipped += skipped; sum.stockRows += stock;

    if (!dryRun) {
      await sb.from('sync_runs').insert({
        company_id: c.id,
        endpoint: 'cis:' + kinds.join('+'),
        from_date: from, to_date: to, fetched, inserted: inserted + updated,
      });
    }
  }
  sum.ms = Date.now() - t0;
  return new Response(JSON.stringify(sum), {
    status: 200,
    headers: { ...corsHeaders(), 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}));
