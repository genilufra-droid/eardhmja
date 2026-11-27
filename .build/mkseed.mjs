#!/usr/bin/env node
/**
 * mkseed.mjs — gjeneron `supabase/seed.sql` nga gjendja reale e prototipit.
 *
 * Pse gjenerohet e jo të shkruhet me dorë: të dhënat e demo (253 dokumente, 70 prurje,
 * 370 lëvizje, 63 urdhra prodhimi, 26 batch-e, 35 fushata) jetojnë në `generate()` të
 * index.html. Çdo kopjim manual do dilte jashtë raporteve që duket në UI — gjenerimi
 * mban të njëjtin numër në të dyja anët, kjo edhe verifikohet (`--check`).
 *
 * Përdorim:  node .build/mkseed.mjs [--check]
 *   · pa --check  → shkruan supabase/seed.sql
 *   · me --check  → vetëm raporton numrat (përdoret nga testi i suitës)
 *
 * ID-të e reat: UUID deterministik nga id-ja e vjetër (FNV-1a 2×64 bit) — që FK-të
 * të përputhen edhe kur seed-i xhirohet dy herë, pa varur nga gen_random_uuid().
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(new URL('..', import.meta.url).pathname);
const CHECK = process.argv.includes('--check');
const OUT = path.join(ROOT, 'supabase', 'seed.sql');

/* ---------- ngarko gjendjen e prototipit me shim minimal (si në tests/) ---------- */
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const code = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const els = new Map();
const mk = (id) => ({
  id, innerHTML: '', textContent: '', value: '', scrollTop: 0, scrollHeight: 0, disabled: false,
  classList: { add() {}, remove() {}, contains: () => false }, files: [], style: {}, href: '', download: '',
  click() {}, oninput: null, remove() {}, appendChild() {}, querySelectorAll: () => [], focus() {}, blur() {},
  select() {}, scrollIntoView() {}, addEventListener() {},
});
globalThis.document = {
  getElementById(id) { if (!els.has(id)) els.set(id, mk(id)); return els.get(id) },
  createElement: mk, addEventListener() {}, querySelectorAll: () => [], body: { appendChild() {}, removeChild() {} },
};
globalThis.window = { addEventListener() {} };
globalThis.navigator = { userAgent: 'node' };
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};
globalThis.Blob = class { constructor(p) { this.parts = p } };
globalThis.URL.createObjectURL = () => 'blob:x';
const tmp = '/tmp/mkseed-eval.mjs';
fs.writeFileSync(tmp, code + '\nexport { S, COMPANIES, ACTIVITIES, WAREHOUSES };\n');
const M = await import('file://' + tmp);
const { S, COMPANIES, ACTIVITIES, WAREHOUSES } = M;

/* ---------- UUID deterministik ---------- */
function fnv(str, seed) {
  let h = BigInt(seed);
  for (let i = 0; i < str.length; i++) { h ^= BigInt(str.charCodeAt(i)); h = (h * 1099511628211n) & 0xffffffffffffffffn; }
  return h;
}
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function uu(key) {
  if (!key) return null;
  const a = fnv(key, 1469598103934665603n).toString(16).padStart(16, '0');
  const b = fnv(key + '#s', 14695981039346656037n).toString(16).padStart(16, '0');
  const h = (a + b).padEnd(32, '0').slice(0, 32);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}
/** FIC i app-it: nëse është formë UUID ruhet siç është, përndryjq hidhet poshtë (kolona është uuid) */
const FICNUM = /^[0-9]{4,20}$/;
// DPT: NIVF (fic) është numerik; forma UUID pritet ende për të dhënat e vjetra.
const ficOf = (v) => (v && FICNUM.test(String(v)) ? String(v) : (v && UUID.test(String(v)) ? String(v).toLowerCase() : null));

/* ---------- ndihmëz SQL ---------- */
const q = (v) => (v == null || v === '' ? 'null' : `'${String(v).replace(/\0/g, '').replace(/'/g, "''")}'`);
const n = (v) => (v == null || !isFinite(Number(v)) ? 'null' : String(Math.round(Number(v) * 10000) / 10000));
const d = (v) => (v == null ? 'null' : q(String(v).slice(0, 10)));
const b = (v) => (v ? 'true' : 'false');
/** datë+ora e app-it ('2026-11-26 16:15' | '2026-11-26') → literal timestamptz i vlefshëm */
const TS = (v) => {
  if (v == null || v === '') return 'null';
  const m = /^(\d{4}-\d{2}-\d{2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/.exec(String(v).trim());
  if (!m) return q(v);
  const p2 = (x) => String(x || '00').padStart(2, '0');
  return `'${m[1]}T${p2(m[2])}:${p2(m[3])}:${p2(m[4])}Z'`;
};

const ROLE = { owner: 'owner', menaxhere: 'manager', manager: 'manager', kontabil: 'accountant', accountant: 'accountant', magazinier: 'warehouse', kasier: 'cashier', marketing: 'marketing' };
const roleOf = (r) => ROLE[String(r || '').trim()] || 'manager';

function insert(table, cols, rows, chunk = 60) {
  if (!rows.length) return '';
  const out = [];
  for (let i = 0; i < rows.length; i += chunk) {
    const part = rows.slice(i, i + chunk);
    out.push(`insert into ${table} (${cols.join(', ')}) values\n  ` + part.map((r) => '(' + r.join(', ') + ')').join(',\n  ') + ';');
  }
  return out.join('\n');
}

/* ---------- hartat ---------- */
const C = new Map(COMPANIES.map((c) => [c.id, { ...c, uuid: uu(c.id) }]));
const A = new Map(ACTIVITIES.map((a) => [a.id, { ...a, uuid: uu(a.id) }]));
const W = new Map(WAREHOUSES.map((w) => [w.id, { ...w, uuid: uu(w.id) }]));
// kthjellimet i kthejnë GJITHMONË si literale SQL të cituara (uuid pa thonjëza = gabim skane)
const cid = (x) => q(C.get(x) ? C.get(x).uuid : null);
const aid = (x) => q(A.get(x) ? A.get(x).uuid : null);
const wid = (x) => q(W.get(x) ? W.get(x).uuid : null);

/* palët (counterparties): dedup sipas NIPT, përndryjq sipas emrit */
const CP = new Map();
for (const doc of S.docs) {
  const p = doc.counterparty || {};
  const key = p.nipt ? 'n:' + String(p.nipt).toUpperCase() : 'e:' + String(p.name || '—').trim().toLowerCase();
  if (!CP.has(key)) CP.set(key, { uuid: uu(key), name: String(p.name || '—').trim(), nipt: p.nipt ? String(p.nipt).toUpperCase() : null });
}
const cpOf = (p) => {
  if (!p) return null;
  const key = p.nipt ? 'n:' + String(p.nipt).toUpperCase() : 'e:' + String(p.name || '—').trim().toLowerCase();
  return CP.get(key) ? CP.get(key).uuid : null;
};
const cpByName = new Map();
for (const v of CP.values()) cpByName.set(v.name.toLowerCase(), v.uuid);

/* artikujt: një master për kompani (emri është i përbashkët) + legacy_code = id e app-it */
const ART = new Map();            // "companyId|nameLower" → { uuid, legacy }
const ART_BY_NAME = new Map();    // nameLower → [{ company, uuid, legacy }]
const artList = [];
for (const a of S.articles) {
  for (const c of COMPANIES) {
    const key = c.id + '|' + a.name.trim().toLowerCase();
    const rec = { uuid: uu('art:' + key), legacy: a.id, name: a.name.trim(), unit: a.unit || 'copë', cat: a.cat || null, std: a.std, shelf: a.shelf, barcode: a.barcode || null, companyId: c.id, activity: null };
    ART.set(key, rec);
    if (!ART_BY_NAME.has(a.name.trim().toLowerCase())) ART_BY_NAME.set(a.name.trim().toLowerCase(), []);
    ART_BY_NAME.get(a.name.trim().toLowerCase()).push(rec);
    artList.push(rec);
  }
}
const artOf = (companyId, name) => (name ? (ART.get(companyId + '|' + String(name).trim().toLowerCase()) || null) : null);
const artUuidOf = (companyId, name) => { const r = artOf(companyId, name); return r ? r.uuid : null; };

/* ---------- rreshtat ---------- */
const docs = S.docs.map((x) => {
  const desc = [x.note, x.expense_cat && x.expense_cat !== '—' ? 'Kategori: ' + x.expense_cat : '',
    x.city ? 'Qytet: ' + x.city : '', x.segment ? 'Segment: ' + x.segment : '',
    x.operator ? 'Operator: ' + x.operator + (x.time ? ' ' + x.time : '') : '']
    .filter(Boolean).join(' · ') || null;
  return [cid(x.company_id), aid(x.activity_id), wid(x.warehouse_id), q(x.kind), q(x.source), q(x.status || 'review'),
    q(cpOf(x.counterparty)), q(x.inv_num), d(x.date), n(x.total_wo_vat), n(x.vat), n(x.total),
    q('ALL'), n(1), q(ficOf(x.fic)), q(x.iic), q(x.type_of_inv), n(x.confidence == null ? 1 : x.confidence),
    q(desc), b(!!x.paid), d(x.paid_at), d(x.pay_deadline), TS(x.created_at)];
});
const DOC_UUID = new Map(S.docs.map((x) => [x.id, uu('doc:' + x.id)]));
const items = [];
for (const x of S.docs) for (const it of x.items || []) {
  items.push([q(DOC_UUID.get(x.id)), q(it.name), n(it.qty), n(it.unit_price), n(it.line_total)]);
}
const receipts = S.receipts.map((x) => [cid(x.company_id), wid(x.warehouse_id), aid(x.activity_id),
  q(cpOf(x.supplier)), x.document_id ? q(DOC_UUID.get(x.document_id)) : 'null', d(x.date),
  q(x.match || 'missing_invoice'), q(x.received_by ? 'Marrë nga: ' + x.received_by : null), uu('gr:' + x.id)]);
const RCV_UUID = new Map(S.receipts.map((x) => [x.id, uu('gr:' + x.id)]));
const rcvLines = [];
for (const x of S.receipts) for (const l of x.lines || []) {
  rcvLines.push([q(RCV_UUID.get(x.id)), q(l.name), n(l.qty_received), n(l.qty_invoiced)]);
}
const moves = [];
for (const m of S.moves) {
  const r = artOf(m.company_id, m.article_name);
  moves.push([cid(m.company_id), wid(m.warehouse_id), aid(m.activity_id), q(r ? r.legacy : null), q(m.article_name),
    q(m.move), n(m.qty), n(m.unit_cost), m.doc_id ? q(DOC_UUID.get(m.doc_id)) : 'null', d(m.occurred_on)]);
}
const batches = S.batches.map((x) => [cid(x.company_id), wid(x.warehouse_id), aid(x.activity_id),
  q(artUuidOf(x.company_id, x.article_name)), q(x.batch_no || null), n(x.qty), n(x.unit_cost), d(x.received_on),
  d(x.expiry), q(cpByName.get(String(x.supplier || '').trim().toLowerCase()) || null), uu('b:' + x.id)]);
const prod = S.prod.map((x) => [cid(x.company_id), aid(x.activity_id), wid(x.warehouse_id), q(x.line), q(x.batch),
  n(x.plan_qty), n(x.qty), q(artUuidOf(x.company_id, x.out)), n(x.yield_pct), n(x.mat_cost), n(x.labor_h),
  n(x.labor_cost), n(x.energy_kwh), n(x.water_m3), n(x.machine_h), n(x.loss_kg), q(x.loss_reason),
  n(x.reject_qty), n(x.rework_qty), n(x.cost_total), b(!!x.own_retail), d(x.date), q(x.status), uu('wo:' + x.id)]);
const WO_UUID = new Map(S.prod.map((x) => [x.id, uu('wo:' + x.id)]));
const inputs = [];
for (const x of S.prod) for (const i of x.inputs || []) {
  inputs.push([q(WO_UUID.get(x.id)), q(artUuidOf(x.company_id, i.name)), n(i.plan_qty), n(i.qty), n(i.unit_cost), n(i.cost)]);
}
const camps = S.camp.map((x) => [cid(x.company_id), aid(x.activity_id), q(x.name), q(x.channel), q(x.goal),
  q(x.agency), q(x.audience), q(x.region), d(x.start), d(x.end), n(x.spend), n(x.impressions), n(x.clicks),
  n(x.leads), n(x.sales_attr), n(x.revenue), n(x.discount_cost), n(x.coupons), n(x.new_customers),
  n(x.returning), q(x.status)]);

/* përdoruesit + anësitë + profilet */
const memRows = [], profRows = [], userUuid = new Map();
for (const u of S.users) {
  const uuId = uu('u:' + u.id);
  userUuid.set(u.id, uuId);
  // scope: 'all' → të gjitha kompanitë · 'c2' → një kompani · 'a3' → kompania e atij aktiviteti
  const asActivity = String(u.scope || '').startsWith('a') ? A.get(u.scope) : null;
  const comps = u.scope === 'all' || !u.scope ? COMPANIES.map((c) => c.id)
    : asActivity ? [asActivity.company_id] : [u.scope];
  const list = comps.filter((c) => C.get(c)).length ? comps.filter((c) => C.get(c)) : COMPANIES.map((c) => c.id);
  for (const c of list) memRows.push([q(uuId), cid(c), q(roleOf(u.role)), q(asActivity ? uu(asActivity.id) : null), 'null']);
  profRows.push([q(uuId), q(u.name), q(roleOf(u.role)), b(!!u.two_factor), TS(u.last_login), q(u.devices)]);
}

const audit = S.audit.map((x) => [TS(x.t), cid(x.company_id), q(x.action || 'ndryshim'),
  q(JSON.stringify({ who: x.who, what: x.what, object: x.object, ip: x.ip, seed: 'prototipi' }))]);

/* ---------- skedari ---------- */
const head = `-- seed.sql — e njëjtë logjikë me prototipin, e gjeneruar nga index.html \`generate()\`
-- Mos e edito me dorë:  node .build/mkseed.mjs
-- Numrat: ${COMPANIES.length} kompani · ${ACTIVITIES.length} aktivitet · ${WAREHOUSES.length} depo · ${S.users.length} përdorues
--   ${S.docs.length} dokumente · ${items.length} rreshta fature · ${S.receipts.length} prurje · ${rcvLines.length} rreshta prurjeje
--   ${S.moves.length} lëvizje stoku · ${S.batches.length} batch-e · ${S.prod.length} urdhra prodhimi · ${inputs.length} përbërje
--   ${S.camp.length} fushata · ${CP.size} palë · ${S.audit.length} gjurma
-- Rendësia: pas seed-it duhet REFRESH i pamjes materiale (më poshtë), përndryshe
-- 16 raportet mbi v_activity_pnl_monthly dalin bosh.

begin;

truncate table export_log, wa_messages, sync_runs, extraction_runs, production_inputs, production_orders,
               stock_batches, stock_movements, goods_receipt_lines, goods_receipts, document_items,
               documents, counterparties, articles, campaigns, memberships, user_profiles, audit_log,
               warehouses, activities, companies restart identity cascade;

`;
const parts = [head];
parts.push('-- identiteti: auth.users kryhet nga Supabase Auth; këtu vetëm profilet + anësitë (UUID deterministik)');
parts.push(insert('companies', ['id', 'name', 'nipt', 'easypos_token_ref'],
  COMPANIES.map((c) => [q(uu(c.id)), q(c.name), q(c.nipt), q('easypos_' + String(c.nipt).toLowerCase())])));
parts.push(insert('activities', ['id', 'company_id', 'name', 'nace'],
  ACTIVITIES.map((a) => [q(uu(a.id)), cid(a.company_id), q(a.name), q(a.nace)])));
parts.push(insert('warehouses', ['id', 'company_id', 'name'],
  WAREHOUSES.map((w) => [q(uu(w.id)), cid(w.company_id), q(w.name)])));
parts.push(insert('user_profiles', ['user_id', 'display_name', 'role', 'two_factor', 'last_login_at', 'devices'], profRows));
parts.push(insert('memberships', ['user_id', 'company_id', 'role', 'activity_id', 'warehouse_id'], memRows));
parts.push('');
parts.push('-- palët (dedup sipas NIPT; pa NIPT → sipas emrit)');
parts.push(insert('counterparties', ['id', 'name', 'nipt', 'country'],
  [...CP.values()].map((p) => [q(p.uuid), q(p.name), q(p.nipt), q('AL')])));
parts.push('');
parts.push('-- masteri i artikujve: një rresht për kompani; legacy_code = id-ja e prototipit (lidh lëvizjet)');
parts.push(insert('articles', ['id', 'company_id', 'name', 'unit', 'category', 'std_cost', 'shelf_life_days', 'barcode', 'legacy_code'],
  artList.map((a) => [q(a.uuid), cid(a.companyId), q(a.name), q(a.unit), q(a.cat), n(a.std), n(a.shelf), q(a.barcode), q(a.legacy)])));
parts.push('');
parts.push('-- dokumentet (intercompany vendoset nga trigger-i 0005; description mban fushat pa kolonë)');
parts.push(insert('documents', ['id', 'company_id', 'activity_id', 'warehouse_id', 'kind', 'source', 'status', 'counterparty_id',
  'inv_num', 'issue_date', 'total_wo_vat', 'vat', 'total', 'currency_code', 'ex_rate', 'fic', 'iic', 'type_of_inv',
  'confidence', 'description', 'is_paid', 'paid_at', 'pay_deadline', 'created_at'],
  docs.map((r, i) => [q(DOC_UUID.get(S.docs[i].id)), ...r])));
parts.push(insert('document_items', ['document_id', 'name', 'qty', 'unit_price', 'line_total'], items));
parts.push('');
parts.push('-- magazinën: prurje + lëvizje + batch-e');
parts.push(insert('goods_receipts', ['id', 'company_id', 'warehouse_id', 'activity_id', 'counterparty_id', 'document_id', 'received_at', 'match', 'note'],
  receipts.map((r) => [q(r[8]), ...r.slice(0, 8)])));
parts.push(insert('goods_receipt_lines', ['receipt_id', 'name', 'qty_received', 'qty_invoiced'], rcvLines));
parts.push(insert('stock_movements', ['company_id', 'warehouse_id', 'activity_id', 'article_id', 'article_name', 'move', 'qty', 'unit_cost', 'doc_id', 'occurred_on'], moves));
parts.push(insert('stock_batches', ['id', 'company_id', 'warehouse_id', 'activity_id', 'article_id', 'batch_no', 'qty', 'unit_cost', 'received_on', 'expiry', 'supplier_id'],
  batches.map((r) => [q(r[10]), ...r.slice(0, 10)])));
parts.push('');
parts.push('-- prodhimi + marketingu');
parts.push(insert('production_orders', ['id', 'company_id', 'activity_id', 'warehouse_id', 'line_name', 'batch_no', 'planned_qty', 'actual_qty',
  'output_article_id', 'yield_pct', 'material_cost', 'labor_hours', 'labor_cost', 'energy_kwh', 'water_m3', 'machine_hours',
  'loss_kg', 'loss_reason', 'reject_qty', 'rework_qty', 'cost_total', 'own_retail', 'produced_on', 'status'],
  prod.map((r) => [q(r[23]), ...r.slice(0, 23)])));
parts.push(insert('production_inputs', ['order_id', 'article_id', 'bom_qty', 'qty_consumed', 'unit_cost', 'cost'], inputs));
parts.push(insert('campaigns', ['company_id', 'activity_id', 'name', 'channel', 'goal', 'agency', 'audience', 'region',
  'start_date', 'end_date', 'spend', 'impressions', 'clicks', 'leads', 'sales_attr', 'revenue_attributed',
  'discount_cost', 'coupons_used', 'new_customers', 'returning_customers', 'status'], camps));
parts.push('');
parts.push('-- gjurmët (payload mban kush/çfarë/mbi çfarë, sepse `actor` është uuid i auth.users)');
parts.push(insert('audit_log', ['at', 'company_id', 'action', 'payload'], audit));
parts.push(`
-- rifreskim i pamjes materiale (raportet e PNL e asistenti lexojnë këndej)
refresh materialized view mv_activity_pnl_monthly;
analyze;

commit;

-- Verifikim i shpejtë pas seed-it:
--   select count(*) from documents;                                   -- ${S.docs.length}
--   select count(*) from stock_movements;                             -- ${S.moves.length}
--   select month, sales from v_activity_pnl_monthly order by 1 desc limit 3;
`);

const sql = parts.filter(Boolean).join('\n');
const counts = { companies: COMPANIES.length, activities: ACTIVITIES.length, warehouses: WAREHOUSES.length, users: S.users.length, documents: S.docs.length, document_items: items.length, goods_receipts: S.receipts.length, goods_receipt_lines: rcvLines.length, stock_movements: S.moves.length, stock_batches: S.batches.length, production_orders: S.prod.length, production_inputs: inputs.length, campaigns: S.camp.length, counterparties: CP.size, audit_log: S.audit.length, articles: artList.length };

if (CHECK) {
  const bad = Object.entries(counts).filter(([k, v]) => {
    const m = new RegExp('insert into ' + k + ' .*values').test(sql) && v === 0;
    return m;
  });
  console.log('seed: ' + Object.entries(counts).map(([k, v]) => k + '=' + v).join(' · '));
  const ficsOk = S.docs.filter((x) => x.fic).every((x) => ficOf(x.fic));
  console.log('FIC→NIVF: ' + (ficsOk ? 'të gjitha në formën e lejuar (numerike ose UUID i vjetër)' : 'KA JASHTË FORMË (do bëhen null)'));
  process.exit(bad.length ? 1 : 0);
}
fs.writeFileSync(OUT, sql);
const nonUuid = S.docs.filter((x) => x.fic && !ficOf(x.fic)).length;
console.log(`supabase/seed.sql: ${(sql.length / 1024).toFixed(1)} kB · ${Object.values(counts).reduce((a, x) => a + x, 0)} rreshta`);
if (nonUuid) console.log(`Shënim: ${nonUuid} dokumente me FIC jashtë formave → fic null`);
console.log('Numrat: ' + Object.entries(counts).map(([k, v]) => k + '=' + v).join(' · '));
