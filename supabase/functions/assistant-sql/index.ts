/**
 * assistant-sql — Pyetje në shqip → SELECT mbi pamjet → rreshta + SQL i shfaqur.
 *
 * Mbrojtjet (të dyja të domosdoshme):
 *   · Ekzekutimi bëhet me `public.ai_query()` (SECURITY INVOKER) dhe me KLIENTIN E
 *     PËRDORUESIT (anon key + JWT-i i thirrësit) — RLS e pamjeve zbatohet si në UI,
 *     prandaj asistenti nuk ka kurrë më shumë të drejta se njeriu që pyet.
 *   · SQL filtreshe KËTU para thirrjes: një pohim, pa pikëprerje, pa fjalë shkrimi,
 *     vetëm mbi relacionet e listës së bardhë.
 *
 * Pa LLM_* sekretet funksioni përdor PLANET LOKALE (7 pyetjet më të shpeshta) — kështu
 * integrimi testohet offline dhe sillet njëlloj si prototipi.
 *
 *   POST /functions/v1/assistant-sql  { "question": "kush ka vonesa pagese", "company_id": "…"? }
 *   Authorization: Bearer <jwt përdoruesit>
 */
import { json, withCors, env } from '../_shared/config.ts';
import { adminClient, userClient } from '../_shared/admin.ts';
import { authorize } from '../_shared/auth.ts';
import type { SupabaseLike } from '../_shared/types.ts';
import type { SqlPlan } from '../_shared/types.ts';

const ALLOWED = [
  'v_activity_pnl_monthly', 'v_open_exceptions', 'v_vat_month', 'v_supplier_aging',
  'v_price_anomalies', 'v_rpt_items', 'v_rpt_stock', 'v_stock_legacy_orphans',
  'documents', 'document_items', 'counterparties', 'articles', 'stock_movements',
  'stock_batches', 'goods_receipts', 'goods_receipt_lines', 'production_orders',
  'production_inputs', 'campaigns', 'companies', 'activities', 'warehouses',
  'audit_log', 'memberships', 'user_profiles', 'wa_messages', 'export_log',
  'extraction_runs', 'sync_runs',
];
const FORBIDDEN = /\b(insert|update|delete|drop|alter|create|truncate|grant|revoke|copy|call|do|set|reset|vacuum|refresh|comment|pg_read_file|pg_ls_dir|pg_sleep|setseed|dblink|lo_import|lo_get|current_setting)\b/i;

function scope(companyId: string | null, alias = ''): string {
  return companyId ? ` and ${alias}company_id = '${companyId}'::uuid` : '';
}

/** Planet lokale: të njëjtat përgjigje që prototipi i jep pa model gjuhe. */
function localPlan(qRaw: string, companyId: string | null): SqlPlan | null {
  const q = qRaw.toLowerCase().replace(/\s+/g, ' ').trim();
  const one = (re: RegExp, sql: string, why: string): SqlPlan | null => (re.test(q) ? { sql, why, rejected: null } : null);
  const rows = [
    one(/von|mos[a-zë]* pages|papaguar|humb|aging|detyrim/,
      `select p.name as furnitor, a.oldest_due, a.days_overdue, a.open_amount
         from v_supplier_aging a join counterparties p on p.id = a.counterparty_id
        where 1 = 1${scope(companyId, 'a.')}
        order by a.days_overdue desc, a.open_amount desc limit 40`,
      'Vonesat e pageses sipas furnitorit'),
    one(/tvsh|vat|dft|deklarata|muaj/,
      `select month, vat_out, vat_in, round(coalesce(vat_out, 0) - coalesce(vat_in, 0), 0) as per_tatim,
              n_sales, n_purchases, n_without_fic
         from v_vat_month where 1 = 1${scope(companyId)}
        order by month desc limit 24`,
      'TVSH mujore: dalje - hyreje, dhe dokumente pa FIC'),
    one(/fitim|humor|pnl|rezultat|aktivitet/,
      `select month, activity_name, sales, purchases, expenses,
              round(sales - purchases - expenses, 0) as rezultati
         from v_activity_pnl_monthly where 1 = 1${scope(companyId)}
        order by month desc, rezultati desc limit 40`,
      'Fitimi sipas aktiviteteve, mujore'),
    one(/magazin|stok|sasi|mbingark|artikuj|nevoj|leverx/,
      `select article_name, move, sum(qty) as sasia, sum(qty * coalesce(unit_cost, 0)) as vlera
         from v_rpt_stock where 1 = 1${scope(companyId)}
        group by 1, 2 order by vlera desc nulls last limit 40`,
      'Lëvizjet e stokut per artikull dhe lloj'),
    one(/fushate|marketing|klik|impresion|roas|agjensi/,
      `select name, channel, start_date, spend, impressions, clicks, leads, revenue_attributed,
              round(revenue_attributed - spend, 0) as mbetje
         from campaigns where 1 = 1${scope(companyId)}
        order by start_date desc limit 40`,
      'Fushatat: spend kunder te ardhurave te attributed'),
    one(/perjasht|problem|e hapur|risk|dyshim/,
      `select kind, count(*) as numri, min(days_open) as me_i_rifreshit, max(days_open) me_i_vjeter
         from v_open_exceptions where 1 = 1${scope(companyId)}
        group by 1 order by numri desc limit 20`,
      'Perjashtimet e hapura (inventarizim i munguar, OCR besim i ulet)'),
    one(/cmim|anomali|shtrenjt|lir/,
      `select article, min_price, max_price, spread, suppliers
         from v_price_anomalies where 1 = 1${scope(companyId)}
        order by spread desc limit 40`,
      'Anomalite e cmimeve midis furnitoreve'),
  ];
  for (const r of rows) if (r) return r;
  return null;
}

function validate(sql: string): string | null {
  const s = String(sql || '').trim().replace(/;+$/, '').replace(/--.*$/gm, ' ');
  if (!s) return 'SQL bosh';
  if (s.includes(';')) return 'Nje pohim ne here';
  if (!/^select\b/i.test(s)) return 'Vetem SELECT lejohet';
  if (FORBIDDEN.test(s)) return 'Fjale kyce e ndaluar ne pyetje';
  const rels = [...s.matchAll(/\b(?:from|join)\s+([a-z_][\w.]*)/gi)].map((m) => m[1].split('.').pop() as string);
  const bad = rels.filter((r) => !ALLOWED.includes(r));
  if (bad.length) return 'Jashte listes: ' + bad.slice(0, 3).join(', ');
  if (/\bselect\s+\*/i.test(s) && !/\blimit\b/i.test(s)) return 'SELECT * pa LIMIT';
  return null;
}

/** Kolonat reale merren nga information_schema (metadata), një herë për proces. */
let hint = '';
async function schemaHint(user: SupabaseLike): Promise<string> {
  if (hint) return hint;
  const { data } = await user.rpc('ai_query', {
    p_sql: `select table_name || ': ' || string_agg(column_name, ', ' order by ordinal_position) as cols
              from information_schema.columns
             where table_schema = 'public'
               and table_name in (${ALLOWED.map((t) => `'${t}'`).join(',')})
              group by table_name order by table_name`,
    p_limit: 200,
  });
  const list = Array.isArray(data) ? (data as { cols: string }[]) : [];
  hint = list.map((x) => x.cols).join('\n');
  return hint;
}

const SYS = [
  'Ti gjeneron NJE pohim SELECT per Postgres mbi skemen publike te nje aplikimi financiar shqiptar.',
  'Rregulla qe s’mund te shkelehen:',
  '1) Vetem SELECT. Pa pikaperje, pa komente, pa CTE qe shkruan, pa funksione anesore.',
  '2) Perdor VETEM relacionet e listuara me poshte (kolonat reale jepen bashke).',
  '3) Shumat si numra (14716.66), datat YYYY-MM-DD; formati shqip behet ne UI, ketu jo.',
  '4) Shto LIMIT (max 200) kur pyetja kerkon liste.',
  '5) Mos e filtero company_id nese pyetja perfshin te gjitha kompanite.',
  'Kthehu JSON: {"sql": "...", "why": "1-2 fjale shqip"}.',
].join('\n');

async function askModel(question: string, companyId: string | null, user: SupabaseLike): Promise<SqlPlan> {
  const e = env();
  const res = await fetch((e.LLM_API_URL || '').replace(/\/+$/, '') + '/chat/completions', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: 'Bearer ' + (e.LLM_API_KEY || '') },
    body: JSON.stringify({
      model: e.LLM_MODEL,
      temperature: 0,
      max_tokens: 700,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: SYS + '\n\nRelacionet:\n' + (await schemaHint(user)).slice(0, 6000) },
        { role: 'user', content: question + (companyId ? `\n(company_id = ${companyId})` : '') },
      ],
    }),
  });
  if (!res.ok) throw new Error('LLM ' + res.status);
  const j = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const text = j.choices?.[0]?.message?.content ?? '';
  const m = /\{[\s\S]*\}/.exec(text);
  if (!m) throw new Error(' pergjigje jo-JSON');
  const o = JSON.parse(m[0]) as { sql?: unknown; why?: unknown };
  return { sql: String(o.sql ?? ''), why: String(o.why ?? 'plani i modelit'), rejected: null };
}

Deno.serve((req: Request) => withCors(req, async (r) => {
  if (r.method !== 'POST') return json({ error: 'Vetem POST' }, 405);
  let body: Record<string, unknown> = {};
  try {
    body = (await r.json()) as Record<string, unknown>;
  } catch { /* lejohet edhe ?q= për hetime me curl */ }
  const jwt = (r.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const question = String(body.question ?? new URL(r.url).searchParams.get('q') ?? '').slice(0, 500);
  if (!question.trim()) return json({ error: 'Pyetja mungon (fusca "question")' }, 400);
  const companyId = body.company_id ? String(body.company_id) : null;

  let caller;
  try {
    caller = await authorize(r);
  } catch (e) {
    return json({ error: (e as Error).message }, (e as { status?: number }).status ?? 401);
  }

  const e = env();
  const user = userClient(jwt);
  let plan: SqlPlan | null = null;
  let via = 'lokal';
  if (e.LLM_API_URL && e.LLM_API_KEY && e.LLM_MODEL) {
    try {
      plan = await askModel(question, companyId, user);
      via = e.LLM_MODEL || 'llm';
    } catch (err) {
      plan = null;
      console.warn('LLM deshtoi, kalohet te planet lokale:', (err as Error).message);
    }
  }
  if (!plan) plan = localPlan(question, companyId);
  if (!plan) {
    return json({
      question,
      answer: null,
      note: 'Pyetja s’mbulohet pa nje model gjuhe. Provo: vonesa pagese, TVSH mujore, fitim '
        + 'sipas aktiviteteve, gjendje stoku, fushata marketing, perjashtime, anomalite e cmimeve.',
      allowed: ALLOWED,
    });
  }
  const rejected = validate(plan.sql);
  if (rejected) return json({ question, sql: plan.sql, why: plan.why, rejected }, 400);

  // `ai_query` ekzekutohet gjithmonë nën RLS: me klientin e përdoruesit kur ka JWT,
  // dhe me atë shërbyes vetëm kur thirrja vjen nga cron-i (CRON_SECRET, pa JWT).
  const run = jwt
    ? await user.rpc('ai_query', { p_sql: plan.sql, p_limit: 200 })
    : await adminClient().rpc('ai_query', { p_sql: plan.sql, p_limit: 200 });
  const { data, error } = run;
  if (error) return json({ question, sql: plan.sql, why: plan.why, rejected: 'Postgres: ' + error.message }, 400);
  const rows = Array.isArray(data) ? (data as unknown[]) : [];

  const auditRow = {
    actor: caller.userId, company_id: companyId, action: 'assistant.sql' as const,
    payload: { question, sql: plan.sql, rows: rows.length, via, why: plan.why },
  };
  // Shkrimi i audit-it provohas me klientin e përdoruesit (RLS e lejon vetë
  // regjistrimin e audit-it), dhe vetëm pastaj me atë shërbyes — në këtë mënyrë
  // funksioni punon edhe kur projekti s'ka sekret shërbyesi.
  const a1 = await user.from('audit_log').insert(auditRow);
  const audit = a1.error ? await adminClient().from('audit_log').insert(auditRow) : a1;
  return json({
    question, sql: plan.sql, why: plan.why, via, rows: rows.slice(0, 200), count: rows.length,
    audit: audit.error ? 'refuzuar: ' + audit.error.message : 'ok',
  });
}));
