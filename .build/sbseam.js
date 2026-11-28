/* ===================== SHTRESA E SUPABASE (opsionale, e mbyllur prapa konfigurimit) =====================
   Parimi arkitektural: engine-i i llogaritjeve (114 raportet, TVSH, përputhjet, Bordi) lexon VETËM S.*.
   Supabase hyr si burim hydrimi dhe si derë shkrimi — jo si motor tjetër logjike. Kjo do të thotë:
     · pa konfigurim → sjellje 100% offline si sot (asnjë kërkesë rrjeti, asnjë variancë raportesh)
     · me konfigurim → S.* mbushet nga Postgres (me RLS), dhe e njëjta logjikë ekzistuese i lexon
   Shënimi i ndershëm: zëvendësimi i scopeDocs/sums me query direkte do sillte dy motore logjike që
   mund të mos bien dakord; hidratarea e S.* mban një burim të vetëm vlerash.
   Konfigurimi (Console → Settings → API → Disclosure):
     sbSet({url:'https://<ref>.supabase.co', anonKey:'<anon>', ready:['documents', …]})  */
const SB_KEY = 'autopilot_sb';
/* SDK me zbritje me radhë: kopja e vinçuar te ./vendor (vlen edhe pa internet dhe
   nën nën-shtegun e GitHub Pages), pastaj dy CDN (kur vendor/ mungon).          */
const SB_SDK_LOCAL = './vendor/supabase-2.45.0.js';
const SB_SDK_CDNS = ['https://unpkg.com/@supabase/supabase-js@2.45.0/dist/umd/supabase.js',
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.0/dist/umd/supabase.js'];
const SB_SDK_LIST = [SB_SDK_LOCAL].concat(SB_SDK_CDNS);
const SB_SDK = SB_SDK_CDNS[0];
const SB_FILE = './autopilot.supabase.json';
const SB_INLINE_ID = 'autopilot-sb-config';
const SB_TABLES = ['documents', 'document_items', 'counterparties', 'articles', 'stock_movements', 'stock_batches',
  'goods_receipts', 'goods_receipt_lines', 'production_orders', 'production_inputs', 'campaigns', 'audit_log',
  'sync_runs', 'extraction_runs', 'export_log', 'wa_messages',
  'cash_days'];

function sbCfg() {
  let c = null;
  try { c = JSON.parse(localStorage.getItem(SB_KEY) || 'null') } catch (e) { c = null }
  if (!c || typeof c !== 'object' || !/^https:\/\/[a-z0-9.-]+\.supabase\.co$/i.test(String(c.url || '')) || !c.anonKey) return null;
  if (!Array.isArray(c.ready)) c.ready = [];
  return c;
}
/** JWT i vjetër Supabase → role nga payload (anon / authenticated / service_role) */
const sbB64 = (t0) => { const t = String(t0).replace(/-/g, '+').replace(/_/g, '/'); const p = t + '==='.slice(0, (4 - t.length % 4) % 4); try { return atob(p) } catch (e) { return '' } };
function sbKeyRole(k) {
  const p = String(k == null ? '' : k).split('.');
  if (p.length !== 3) return null;
  try { const j = JSON.parse(sbB64(p[1])); return j && j.role ? String(j.role) : null } catch (e) { return null }
}
/** Një faqe e hostuar publike e ka kodin e burimit të hapur → çelësi sekret NUK pranohet kurrë këtu. */
function sbCheckKey(k) {
  const str = String(k == null ? '' : k).trim();
  if (!str) throw new Error('anonKey mungon');
  if (/[<>\s]/.test(str)) throw new Error('anonKey ka placeholder (' + str.slice(0, 14) + '…) — vendos çelësin anon/publishable nga Console → API');
  if (/^sb_secret_/i.test(str)) throw new Error('kyç është SECRET (sb_secret_…) · në browser do jepte të drejta shërbyese mbi RLS');
  const r = sbKeyRole(str);
  if (r === 'service_role') throw new Error('kyç mban role=service_role në JWT → do anullonte RLS; përdor anon/publishable');
  return str;
}
function sbSet(o) {
  if (o === null || o === undefined) {
    try { localStorage.removeItem(SB_KEY) } catch (e) {}
    window.__sbClient = null; window.__sbBooted = null; window.__sbMe = null;
    return null;
  }
  const c = {
    url: String(o.url || '').replace(/\/+$/, ''), anonKey: sbCheckKey(o.anonKey),
    ready: (Array.isArray(o.ready) ? o.ready.map(String) : SB_TABLES.slice(0, 4)).filter(t => SB_TABLES.indexOf(t) >= 0),
    source: o.source ? String(o.source) : 'dorë',
  };
  if (!/^https:\/\/[a-z0-9.-]+\.supabase\.co$/i.test(c.url)) throw new Error('url duhet të jetë https://<ref>.supabase.co');
  if (o.autoload !== undefined) c.autoload = !!o.autoload;
  try { localStorage.setItem(SB_KEY, JSON.stringify(c)) }
  catch (e) { throw new Error('localStorage s’shkruhet (' + (e && e.name) + ') · konfigurimi u pranua vetëm për këtë ngarkesë') }
  window.__sbClient = null;
  return c;
}
/** A e ka zënë Supabase kësaj tabele; përndryshe tabela mbetet lokale (migrim pa dëmtime) */
function sbOn(t) { const c = sbCfg(); return !!(c && t && c.ready.indexOf(t) >= 0) }

/* ── normalizim: Postgres kthen shuma si vargje ("17660.2500") dhe data ISO → forma e app-it ── */
function sbNum(v) {
  if (v == null || v === '') return 0;
  if (typeof v === 'number') return isFinite(v) ? v : 0;
  let s = String(v).replace(/[\s\u00a0]/g, '');
  if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/,/g, '');
  const n = Number(s);
  return isFinite(n) ? n : 0;
}
function sbDay(v) {
  if (!v) return null;
  const m = /^(\d{4}-\d{2}-\d{2})/.exec(String(v));
  if (m) return m[1];
  const d = new Date(String(v));
  return isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
}
const sbBool = (v) => v === true || v === 1 || v === '1' || v === 't' || /^true$/i.test(String(v == null ? '' : v));
const sbId = (v) => (v == null ? null : String(v));

/** rreshti i `documents` (+ items/palë të fikuara) → forma që presin 16 pamjet */
function sbMapDoc(r) {
  const cp = r.counterparties && typeof r.counterparties === 'object' ? r.counterparties : null;
  return docNorm({
    id: sbId(r.id), company_id: sbId(r.company_id), activity_id: sbId(r.activity_id), warehouse_id: sbId(r.warehouse_id),
    kind: r.kind || 'sale', source: r.source || 'manual', status: r.status || 'review',
    date: sbDay(r.issue_date) || TODAY, inv_num: r.inv_num || '',
    counterparty: cp ? { name: cp.name || '—', nipt: cp.nipt || null } : (r.counterparty_id ? { name: 'palë ' + String(r.counterparty_id).slice(0, 8), nipt: null } : { name: '—', nipt: null }),
    total_wo_vat: sbNum(r.total_wo_vat), vat: sbNum(r.vat), total: sbNum(r.total),
    paid: sbBool(r.is_paid), paid_at: sbDay(r.paid_at), pay_deadline: sbDay(r.pay_deadline),
    fic: r.fic || null, iic: r.iic || null, type_of_inv: r.type_of_inv || null,
    confidence: r.confidence == null ? 1 : sbNum(r.confidence), note: r.description || null,
    created_at: sbDay(r.created_at) || TODAY, intercompany: sbBool(r.intercompany),
    pay_state: r.pay_state || 'ok', fiscal_state: r.fiscal_state || 'none',
    fiscal_attempts: sbNum(r.fiscal_attempts) | 0, fiscal_error: r.fiscal_error || null,
    fiscal_at: r.fiscal_at || null, corr_of: sbId(r.corr_of), corr_type: r.corr_type || null,
    merged_into: sbId(r.merged_into),
    items: (Array.isArray(r.document_items) ? r.document_items : []).map(i => ({
      name: i.name || 'pa emër', qty: sbNum(i.qty), unit_price: sbNum(i.unit_price), line_total: sbNum(i.line_total),
    })),
  });
}
function sbMapReceipt(r) {
  return {
    id: sbId(r.id), company_id: sbId(r.company_id), warehouse_id: sbId(r.warehouse_id), activity_id: sbId(r.activity_id),
    date: sbDay(r.received_at) || TODAY, document_id: sbId(r.document_id), match: r.match || 'missing_invoice',
    supplier: r.counterparties ? { name: r.counterparties.name || '—', nipt: r.counterparties.nipt || null } : { name: '—', nipt: null },
    received_by: r.note ? String(r.note).replace(/^Marrë nga:\s*/, '') : null,
    lines: (Array.isArray(r.goods_receipt_lines) ? r.goods_receipt_lines : []).map(l => ({
      name: l.name || 'pa emër', qty_received: sbNum(l.qty_received), qty_invoiced: sbNum(l.qty_invoiced),
    })),
  };
}
function sbMapMove(r) {
  return {
    id: sbId(r.id), company_id: sbId(r.company_id), warehouse_id: sbId(r.warehouse_id), activity_id: sbId(r.activity_id),
    article_id: r.article_id || null, article_name: r.article_name || 'pa artikull', move: r.move || 'in',
    qty: sbNum(r.qty), unit_cost: sbNum(r.unit_cost), doc_id: sbId(r.doc_id), occurred_on: sbDay(r.occurred_on) || TODAY,
  };
}
function sbMapArticle(r) {
  return {
    id: r.legacy_code || sbId(r.id), uuid: sbId(r.id), company_id: sbId(r.company_id), name: r.name || '—',
    cat: r.category || '—', unit: r.unit || 'copë', std: sbNum(r.std_cost), shelf: sbNum(r.shelf_life_days) || null,
    barcode: r.barcode || '', price: sbNum(r.std_cost), reorder: sbNum(r.reorder_qty),
  };
}

/* ── klienti: vetëm kur konfigurimi ekziston; `window.__sbClient` lejon stub për test/offline ── */
function sbLoadScript(src) {
  return new Promise((res, rej) => {
    const el = document.createElement('script');
    let done = false;
    const to = setTimeout(() => { if (!done) { done = true; try { el.remove() } catch (e) {} rej(new Error('kohe: ' + src)) } }, 15000);
    el.onload = () => { if (!done) { done = true; clearTimeout(to); res(src) } };
    el.onerror = () => { if (!done) { done = true; clearTimeout(to); try { el.remove() } catch (e) {} rej(new Error('s’u ngarkua: ' + src)) } };
    el.src = src; el.async = true;
    document.body.appendChild(el);
  });
}
function sbSdk() {
  if (window.__sbP) return window.__sbP;
  window.__sbP = (async () => {
    if (typeof document === 'undefined' || !document.createElement || !document.body) throw new Error('SDK i supabase-js kërkon shfletues');
    if (window.supabase && window.supabase.createClient) return window.supabase;
    let last = new Error('asnjë burim SDK s’u provua');
    for (const src of SB_SDK_LIST) {
      try { await sbLoadScript(src) } catch (e) { last = e; continue }
      if (window.supabase && window.supabase.createClient) { window.__sbSdkFrom = src; return window.supabase }
      last = new Error(src + ' u ngarkua pa createClient');
    }
    window.__sbP = null;
    throw last;
  })();
  return window.__sbP;
}
function sbCli() {
  if (window.__sbClient) return Promise.resolve(window.__sbClient);
  const c = sbCfg();
  if (!c) return Promise.reject(new Error('pa konfigurim: sbSet({url, anonKey, ready})'));
  return sbSdk().then((S) => {
    window.__sbClient = S.createClient(c.url, c.anonKey, { auth: { persistSession: true, autoRefreshToken: true } });
    return window.__sbClient;
  });
}
async function sbQ(cl, table, cols, opts) {
  const o = opts || {};
  let q = cl.from(table).select(cols);
  if (o.eq) for (const k in o.eq) q = q.eq(k, o.eq[k]);
  if (o.order) q = q.order(o.order, { ascending: false });
  q = q.limit(o.limit || 2000);
  const r = await q;
  if (r && r.error) throw new Error(table + ': ' + (r.error.message || 'gabim PostgREST'));
  return (r && r.data) || [];
}

/* ── 3d. STRUKTURA E ORGANIZIMIT — multi-kompani e vërtetë (nga bazat, jo nga lista lokale) ──
   Dizajni: COMPANIES / ACTIVITIES / WAREHOUSES janë `const` array dhe lexohen në ~15 vende
   të faqes (ndërruesi i tenantit, KPI-t, raportet, eksportet, asistenti). Që këto vende të
   punojnë me kompanitë reale pa prekur logjikën, struktura ndërron NË VEND — splice mbi të
   njëjtën referencë — kur ka sesion, dhe kthehet nga snapshot-i lokal kur përdoruesi del.
   Rreshtat merren nën RLS: `companies` lexohen vetëm për anëtarët, prandaj lista e
   ndërruesit = lista e tenantëve që ky përdorues mban me të vërtetë.                          */
const SB_SCOPE = { at: null, source: 'lokale', companies: 0, activities: 0, warehouses: 0, hidden: 0, error: null };

/** snapshot-i i listave lokale, marrë një herë (që dalja të kthejë gjendjen e para hyrjes) */
function sbSnapLocal() {
  if (window.__sbScopeSnap) return window.__sbScopeSnap;
  window.__sbScopeSnap = {
    companies: COMPANIES.slice(), activities: ACTIVITIES.slice(), warehouses: WAREHOUSES.slice(),
    nipts: [...GROUP_NIPTS], companyId: S.companyId, activityId: S.activityId,
  };
  return window.__sbScopeSnap;
}

/** matriça e bazës → listat që lexon faqja. Refuzon ta prekë faqen nëse struktura nuk ka kuptim. */
function sbApplyScope(companies, activities, warehouses, memberships) {
  const co = Array.isArray(companies) ? companies : [];
  const mem = Array.isArray(memberships) ? memberships : [];
  if (!co.length) { SB_SCOPE.error = 's’ka rreshta në `companies` · struktura mbetet lokale'; return { ok: false, reason: SB_SCOPE.error } }
  const mine = new Set(mem.map(m => String((m && m.company_id) || '')).filter(Boolean));
  const vis = mine.size ? co.filter(c => mine.has(String(c && c.id))) : co.slice();
  if (!vis.length) { SB_SCOPE.error = 'asnjë nga ' + co.length + ' kompani nuk lidhet me memberships e këtij përdoruesi'; return { ok: false, reason: SB_SCOPE.error } }
  const snap = sbSnapLocal();
  const ids = new Set(vis.map(c => String(c.id)));
  const whs = (Array.isArray(warehouses) ? warehouses : []).filter(w => w && ids.has(String(w.company_id)));
  const acts = (Array.isArray(activities) ? activities : []).filter(a => a && ids.has(String(a.company_id)));
  COMPANIES.splice(0, COMPANIES.length, ...vis.map(c => ({
    id: String(c.id), name: c.name || '—', nipt: c.nipt || '—', city: c.city || '—',
    easypos_token: c.easypos_token_ref ? 'nga vault-ës (server-side)' : '—',
  })));
  WAREHOUSES.splice(0, WAREHOUSES.length, ...whs.map(w => ({ id: String(w.id), name: w.name || '—', company_id: String(w.company_id) })));
  ACTIVITIES.splice(0, ACTIVITIES.length, ...acts.map(a => ({
    id: String(a.id), company_id: String(a.company_id), name: a.name || '—', nace: a.nace || '—',
    wh: WAREHOUSES.filter(w => w.company_id === String(a.company_id)).map(w => w.id),
  })));
  GROUP_NIPTS.clear(); for (const c of COMPANIES) GROUP_NIPTS.add(c.nipt);   // shitjet ndërmjet firmave rikuptohen
  SB_SCOPE.at = new Date().toISOString(); SB_SCOPE.source = 'bazë';
  SB_SCOPE.companies = COMPANIES.length; SB_SCOPE.activities = ACTIVITIES.length;
  SB_SCOPE.warehouses = WAREHOUSES.length; SB_SCOPE.hidden = co.length - vis.length; SB_SCOPE.error = null;
  // skopa lokale (c1/c2) s’ekziston më në listën reale → konsolidim, jo një UUID fantazmë
  if (S.companyId !== 'all' && !COMPANIES.some(c => c.id === S.companyId)) { S.companyId = 'all'; S.activityId = 'all' }
  else if (S.activityId !== 'all' && !ACTIVITIES.some(a => a.id === S.activityId)) S.activityId = 'all';
  return { ok: true, companies: COMPANIES.length, activities: ACTIVITIES.length, warehouses: WAREHOUSES.length, hidden: SB_SCOPE.hidden, members: mem.length };
}

/** dalja / heqja e lidhjes → rifillo listat lokale, pa asnjë gjurmë tenantësh realë */
function sbRestoreScope() {
  const snap = window.__sbScopeSnap;
  if (!snap) return { ok: false, reason: 'pa snapshot lokal (struktura s’ishte ndërruar)' };
  COMPANIES.splice(0, COMPANIES.length, ...snap.companies);
  ACTIVITIES.splice(0, ACTIVITIES.length, ...snap.activities);
  WAREHOUSES.splice(0, WAREHOUSES.length, ...snap.warehouses);
  GROUP_NIPTS.clear(); for (const n of snap.nipts) GROUP_NIPTS.add(n);
  if (S.companyId !== 'all' && !COMPANIES.some(c => c.id === S.companyId)) S.companyId = snap.companyId;
  if (S.activityId !== 'all' && !ACTIVITIES.some(a => a.id === S.activityId)) S.activityId = snap.activityId;
  window.__sbScopeSnap = null;
  SB_SCOPE.at = new Date().toISOString(); SB_SCOPE.source = 'lokale';
  SB_SCOPE.companies = COMPANIES.length; SB_SCOPE.activities = ACTIVITIES.length;
  SB_SCOPE.warehouses = WAREHOUSES.length; SB_SCOPE.hidden = 0; SB_SCOPE.error = null;
  return { ok: true, companies: COMPANIES.length, activities: ACTIVITIES.length, warehouses: WAREHOUSES.length };
}

/** etiketa e opsionit «të gjitha»: tregon qartë nëse po konsolidohet cloud apo të dhënë lokale */
function sbScopeLabel() {
  if (SB_SCOPE.source !== 'bazë' || !COMPANIES.length) return 'Grupi (konsoliduar)';
  return '☁ ' + COMPANIES.length + ' tenantë' + (SB_SCOPE.hidden ? ' (' + SB_SCOPE.hidden + ' jashtë RLS)' : '') + ' · konsoliduar';
}
/** dokumente për kompani → numërues pranë emrit në ndërrues */
function sbScopeCounts() { const m = {}; for (const d of S.docs) m[d.company_id] = (m[d.company_id] || 0) + 1; return m }

/** lexon strukturën nga baza (nën RLS) dhe e vendos në vend. Gabimi i një tabele nuk e ndalon faqen. */
async function sbLoadScope(cl) {
  const c = sbCfg();
  if (!c) return { ok: false, reason: 'pa konfigurim' };
  let cli;
  try { cli = cl || (await sbCli()) } catch (e) { SB_SCOPE.error = String((e && e.message) || e).slice(0, 160); return { ok: false, reason: SB_SCOPE.error } }
  try {
    const mem = await sbQ(cli, 'memberships', 'company_id,role,activity_id,warehouse_id');
    S.memberships = mem; if (mem.length) S.role = mem[0].role;
    const co = await sbQ(cli, 'companies', 'id,name,nipt,easypos_token_ref');
    let acts = [], whs = [];
    try { acts = await sbQ(cli, 'activities', 'id,company_id,name,nace') } catch (e) { SB_SCOPE.error = 'activities: ' + String((e && e.message) || e).slice(0, 90) }
    try { whs = await sbQ(cli, 'warehouses', 'id,company_id,name') } catch (e) { SB_SCOPE.error = 'warehouses: ' + String((e && e.message) || e).slice(0, 90) }
    const r = sbApplyScope(co, acts, whs, mem);
    return r.ok ? Object.assign(r, { memberships: mem.length }) : r;
  } catch (e) {
    SB_SCOPE.error = String((e && e.message) || e).slice(0, 160);
    return { ok: false, reason: SB_SCOPE.error };
  }
}
const __sbScopeApi = { apply: sbApplyScope, restore: sbRestoreScope, load: sbLoadScope, state: () => SB_SCOPE, snapshot: () => window.__sbScopeSnap || null };
if (typeof window !== 'undefined') window.__sbScope = __sbScopeApi;

/** Hydrate: S.* mbushet nga bazë (RLS zbatohet sepse thirrja shkon me JWT e përdoruesit) */
async function sbLoad(only) {
  const c = sbCfg();
  if (!c) return { ok: false, reason: 'pa konfigurim', rows: {} };
  const cl = await sbCli();
  const list = (Array.isArray(only) ? only : c.ready).filter(sbOn);
  const out = { ok: true, rows: {}, user: null };
  const auth = cl.auth && cl.auth.getUser ? await cl.auth.getUser() : null;
  out.user = auth && auth.data && auth.data.user ? { id: auth.data.user.id, email: auth.data.user.email || null } : null;
  if (list.indexOf('documents') >= 0) {
    const rs = await sbQ(cl, 'documents', 'id,company_id,activity_id,warehouse_id,kind,source,status,counterparty_id,inv_num,issue_date,total_wo_vat,vat,total,currency_code,ex_rate,fic,iic,type_of_inv,intercompany,confidence,description,storage_path,sha256,is_paid,paid_at,pay_deadline,created_at,corr_of,corr_type,merged_into,pay_state,fiscal_state,fiscal_attempts,fiscal_error,fiscal_at,document_items(*),counterparties(name,nipt)', { order: 'issue_date' });
    S.docs = rs.map(sbMapDoc);
    out.rows.documents = rs.length;
  }
  if (list.indexOf('goods_receipts') >= 0) {
    const rs = await sbQ(cl, 'goods_receipts', 'id,company_id,warehouse_id,activity_id,document_id,received_at,match,note,counterparties(name,nipt),goods_receipt_lines(*)', { order: 'received_at' });
    S.receipts = rs.map(sbMapReceipt);
    out.rows.goods_receipts = rs.length;
  }
  if (list.indexOf('articles') >= 0) {
    const rs = await sbQ(cl, 'articles', 'id,company_id,name,unit,category,std_cost,shelf_life_days,barcode,legacy_code,reorder_qty');
    S.articles = rs.map(sbMapArticle);
    out.rows.articles = rs.length;
  }
  if (list.indexOf('stock_movements') >= 0) {
    const rs = await sbQ(cl, 'stock_movements', 'id,company_id,warehouse_id,activity_id,article_id,article_name,move,qty,unit_cost,doc_id,occurred_on', { order: 'occurred_on' });
    S.moves = rs.map(sbMapMove);
    out.rows.stock_movements = rs.length;
  }
  if (list.indexOf('stock_batches') >= 0) {
    const rs = await sbQ(cl, 'stock_batches', 'id,company_id,warehouse_id,activity_id,article_id,batch_no,qty,unit_cost,received_on,expiry,supplier_id,document_id');
    S.batches = rs.map(r => ({
      id: sbId(r.id), company_id: sbId(r.company_id), warehouse_id: sbId(r.warehouse_id), activity_id: sbId(r.activity_id),
      article_id: r.article_id || null, article_name: r.article_name || (r.articles ? r.articles.name : 'pa artikull'),
      batch_no: r.batch_no || '', qty: sbNum(r.qty), unit_cost: sbNum(r.unit_cost), received_on: sbDay(r.received_on), expiry: sbDay(r.expiry),
    }));
    out.rows.stock_batches = rs.length;
  }
  if (list.indexOf('campaigns') >= 0) {
    const rs = await sbQ(cl, 'campaigns', 'id,company_id,activity_id,name,channel,goal,agency,audience,region,start_date,end_date,spend,impressions,clicks,leads,sales_attr,revenue_attributed,discount_cost,coupons_used,new_customers,returning_customers,status');
    S.camp = rs.map(r => ({
      id: sbId(r.id), company_id: sbId(r.company_id), activity_id: sbId(r.activity_id), name: r.name, channel: r.channel,
      goal: r.goal || '—', agency: r.agency || '—', audience: r.audience || '—', region: r.region || '—',
      start: sbDay(r.start_date), end: sbDay(r.end_date), days: Math.max(1, Math.round((Date.parse(sbDay(r.end_date) || TODAY) - Date.parse(sbDay(r.start_date) || TODAY)) / 86400000)),
      spend: sbNum(r.spend), impressions: sbNum(r.impressions), clicks: sbNum(r.clicks), leads: sbNum(r.leads),
      sales_attr: sbNum(r.sales_attr), revenue: sbNum(r.revenue_attributed), discount_cost: sbNum(r.discount_cost),
      coupons: sbNum(r.coupons_used), new_customers: sbNum(r.new_customers), returning: sbNum(r.returning_customers),
      status: r.status || 'planifikuar',
    }));
    out.rows.campaigns = rs.length;
  }
  if (list.indexOf('audit_log') >= 0) {
    const rs = await sbQ(cl, 'audit_log', 'id,at,company_id,action,payload', { order: 'at', limit: 400 });
    S.audit = rs.map(r => ({
      t: String(r.at || '').replace('T', ' ').slice(0, 16), who: (r.payload && r.payload.who) || '—',
      what: (r.payload && r.payload.what) || r.action || '', action: r.action || '', object: (r.payload && r.payload.object) || '—',
      company_id: sbId(r.company_id), ip: (r.payload && r.payload.ip) || '—',
    }));
    out.rows.audit_log = rs.length;
  }
  if (list.indexOf('cash_days') >= 0) {
    const rs = await sbQ(cl, 'cash_days', 'company_id,day,opening,deposited,withdrawn,expected,declared,diff,state,opened_at,closed_at,note', { order: 'day' });
    S.cashDays = {};
    for (const r of rs) {
      const k = sbId(r.company_id) + '|' + sbDay(r.day);   // formati i cashDayKey()
      S.cashDays[k] = { float: sbNum(r.opening), dep: sbNum(r.deposited), ter: sbNum(r.withdrawn),
        counted: r.declared == null ? null : sbNum(r.declared), expected: sbNum(r.expected), diff: sbNum(r.diff),
        opened_at: r.opened_at || null, closed_at: r.closed_at || null, note: r.note || null };
    }
    out.rows.cash_days = rs.length;
  }
  if (out.user) { const sc = await sbLoadScope(cl); out.scope = sc && sc.ok ? { companies: sc.companies, activities: sc.activities, warehouses: sc.warehouses, hidden: sc.hidden || 0, memberships: sc.members } : { error: (sc && sc.reason) || 'pa strukturë' } }
  S.remote = { at: new Date().toISOString(), rows: out.rows, user: out.user };
  save();
  return out;
}

/** Shkrim: vetëm tabelat e hapura; `onConflict: id` → rifreskimi i sekuencës s'hap nevojë */
async function sbWrite(table, row, onConflict) {
  if (!sbOn(table)) return { ok: false, reason: 'tabela ' + table + ' s’është në listën ready (mbetet lokale)' };
  const cl = await sbCli();
  const r = await cl.from(table).upsert(row, { onConflict: String(onConflict || 'id') });
  if (r && r.error) throw new Error(table + ': ' + r.error.message);
  return { ok: true, id: r && r.data ? r.data.id : null };
}
/** Thirrje Edge Function (sync-cis / ocr-extract / assistant-sql) */
async function sbCall(fn, body) {
  const c = sbCfg();
  if (!c) return { ok: false, reason: 'pa konfigurim' };
  if (!/^[a-z0-9-]{3,40}$/.test(String(fn))) throw new Error('emër funksioni i pavlefshëm');
  const cl = await sbCli();
  const tok = cl.auth && cl.auth.getSession ? (await cl.auth.getSession()).data.session?.access_token : null;
  const res = await fetch(c.url + '/functions/v1/' + fn, {
    method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + (tok || c.anonKey) },
    body: JSON.stringify(body || {}),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(fn + ' ' + res.status + ': ' + (j && (j.error || j.message) || 'gabim'));
  return Object.assign({ ok: true }, j);
}
/* ── 3e. AUTOPILOT → CLOUD: pas veprimit automatik, ndryshimi shkruhet në bazë ──────
   Shkrimet bëhen me PATCH (jo upsert) sepse payload-i është i pjesshëm — `upsert` i
   PostgREST kërkon plotësimin e kolonave NOT NULL edhe kur rreshti ekziston. RLS është
   e vetmja leje: nëse roli s’ka të drejtë update, gabimi shfaqet (nuk thithet).        */
async function sbPatch(table, id, patchRow) {
  if (!sbOn(table)) return { ok: false, reason: table + ' është lokal (s’është në listën ready)' };
  if (!id) return { ok: false, reason: 'pa id · s’mund të përditësohet' };
  const cl = await sbCli();
  const r = await cl.from(table).update(patchRow).eq('id', id).select('id');
  if (r && r.error) throw new Error(table + ': ' + (r.error.message || 'gabim PostgREST'));
  return { ok: true, table, id: String(id).slice(0, 8), rows: (r && r.data) ? r.data.length : 0 };
}
/** vetëm rregujt që kanë kolona përkatëse në skemë; të tjerët mbeten shënim lokal */
const SB_AUTO_MAP = {
  'post-hc': { table: 'documents', patch: d => ({ status: d.status || 'posted', reviewed_at: new Date().toISOString() }) },
  'ask-inv': { table: 'goods_receipts', patch: r => ({ note: String(r.note || '').slice(0, 300) }) },
  'diff-ok': { table: 'goods_receipts', patch: r => ({ match: 'ok', note: String(r.note || '').slice(0, 300) }) },
  // §10: dy rregujt e rinj kanë kolona reale (0012) → ndryshimi shkruhet aty
  'fisk-queue': { table: 'documents', patch: d => ({ fiscal_state: 'queued', fiscal_attempts: (d.fiscal_attempts | 0) + 1, fiscal_at: new Date().toISOString() }) },
};
/** Deklarimi i arkës shkruhet si rresht i plotë (unate natyrale company_id+day),
    jo si patch: rreshti mund të mos ekzistojë ende në bazë (hapja bëhet këtu). */
async function sbCashDay(companyId, day) {
  if (!sbOn('cash_days')) return { ok: false, reason: 'cash_days është lokal (s’është në listën ready)' };
  const rec = S.cashDays && S.cashDays[cashDayKey(companyId, day)];   // i njëjti kyç si te app-i (`compani|datë`)
  if (!rec) return { ok: false, reason: 'pa të dhëna për ' + day };
  const xeh = cashXeh(day, companyId);
  const row = {
    company_id: companyId, day,
    opening: r2(rec.float || 0), deposited: r2(rec.dep || 0), withdrawn: r2(rec.ter || 0),
    expected: r2((rec.float || 0) + (rec.dep || 0) - (rec.ter || 0) + xeh),
    declared: rec.counted == null ? null : r2(rec.counted),
    diff: rec.counted == null ? null : r2(rec.counted - ((rec.float || 0) + (rec.dep || 0) - (rec.ter || 0) + xeh)),
    state: rec.closed_at ? 'closed' : 'open', note: 'nga regjistrimi fillestar · ' + TODAY,
  };
  if (rec.opened_at) row.opened_at = new Date(rec.opened_at).toISOString();
  if (rec.closed_at) { row.closed_at = new Date(rec.closed_at).toISOString(); }
  try { const r = await sbWrite('cash_days', row, 'company_id,day'); return Object.assign({ rows: 1 }, r); }
  catch (e) { return { ok: false, reason: String((e && e.message) || e).slice(0, 160) } }
}
async function sbAutoAfter(ruleId, obj) {
  if (ruleId === 'cash-declare') { const d = obj && obj.day, c = (obj && obj.company_id) || S.companyId; return d ? sbCashDay(c, d) : { ok: false, reason: 'pa ditën' } }
  const m = SB_AUTO_MAP[ruleId];
  if (!m) return { ok: false, reason: 'rregulli ' + ruleId + ' s’ka kolonë përkatëse → shënim lokal' };
  if (!sbOn(m.table)) return { ok: false, reason: m.table + ' është lokal (s’është në listën ready)' };
  try {
    const r = await sbPatch(m.table, obj && obj.id, m.patch(obj));
    return r;
  } catch (e) {
    const why = String((e && e.message) || e).slice(0, 140);
    try { toast('AutoPilot · cloud: ' + why) } catch (err) { }
    return { ok: false, reason: why };
  }
}
window.__sbAutoAfter = (id, obj) => sbAutoAfter(id, obj);
window.__sbCashDay = (companyId, day) => sbCashDay(companyId, day);
window.__sbMapDoc = sbMapDoc;

/* ── konfigurim i host-it pa dorë dhe pa localStorage, me radhë:
      (a) window.__AUTOPILOT_SB            — injeksion (test, hostime me mbajtës)
      (b) <script type="application/json"
            id="autopilot-sb-config">       — brenda index.html; lexohet SINKRON,
                                               hidratare që në gjendjen e parë, punon edhe file://
      (c) ./autopilot.supabase.json         — ndryshon konfigurimin pa prekur HTML (Pages)
      (d) localStorage                      — ruajtur nga kartela e Migrimit              */
function sbInlineCfg() {
  try {
    const el = document.getElementById(SB_INLINE_ID);
    if (!el) return null;
    const j = JSON.parse(el.textContent || el.innerHTML || '{}');
    return (j && typeof j === 'object' && j.url) ? j : null;
  } catch (e) { return null }
}
function sbIsWeb() { try { return /^https?:$/.test(location.protocol) } catch (e) { return false } }
async function sbFileCfg() {
  if (!sbIsWeb()) throw new Error(SB_FILE + ' lexohet vetëm nëpër http(s) (GitHub Pages / server zhvillimi)');
  const r = await fetch(SB_FILE, { cache: 'no-store' });
  if (!r.ok) throw new Error(SB_FILE + ' → HTTP ' + r.status);
  const j = await r.json();
  if (!j || typeof j !== 'object' || !j.url) throw new Error(SB_FILE + ' pa «url»');
  sbSet({ url: j.url, anonKey: j.anonKey, ready: j.ready, source: SB_FILE, autoload: j.autoload });
  return sbCfg();
}
async function sbSignIn(email, pass) {
  const cli = await sbCli();
  const r = await cli.auth.signInWithPassword({ email: String(email == null ? '' : email).trim(), password: String(pass == null ? '' : pass) });
  if (r.error) throw new Error(r.error.message || 'hyrja dështoi');
  const u = r.data && r.data.user;
  window.__sbMe = u ? { email: u.email, id: u.id } : null;
  const out = await sbLoad();
  try { sbGateHide(true) } catch (e) { }
  try { await sbRtStart() } catch (e) { }
  return { user: window.__sbMe, rows: (out && out.rows) || {} };
}
async function sbSignOut() {
  try { await sbRtStop() } catch (e) { }
  try { const cli = await sbCli(); if (cli.auth && cli.auth.signOut) await cli.auth.signOut() } catch (e) {}
  window.__sbClient = null; window.__sbMe = null;
  try { sbRestoreScope() } catch (e) { }
  return null;
}
/** pas konfigurimit: ka sesion → S.* mbushet nga Postgres (nën RLS); s’ka → hesht, si prototip */
async function sbAutoload() {
  const c = sbCfg();
  try {
    if (c && !window.__sbGateSkipped) {
      const cl = await sbCli();
      const ss = cl.auth && cl.auth.getSession ? (await cl.auth.getSession()).data : null;
      if (!ss || !ss.session || sbRecoverInfo() || window.__sbRecover) sbGateShow();
    }
  } catch (e) { }
  if (!c || !c.ready.length || c.autoload === false) { window.__sbBootInfo = { skipped: 'pa tabela ready ose autoload:false' }; return window.__sbBootInfo }
  try {
    const cli = await sbCli();
    const g = await cli.auth.getSession();
    const ss = g && g.data && g.data.session;
    if (!ss) { window.__sbBootInfo = { skipped: 'pa sesion · shtyp «Hyr» te Migrimi' }; return window.__sbBootInfo }
    window.__sbMe = ss.user ? { email: ss.user.email, id: ss.user.id } : null;
    const out = await sbLoad();
    if (typeof render === 'function') { try { render() } catch (e) {} }
    window.__sbBootInfo = { rows: (out && out.rows) || {}, source: c.source };
    return window.__sbBootInfo;
  } catch (e) {
    window.__sbBootInfo = { error: String((e && e.message) || e).slice(0, 180) };
    return window.__sbBootInfo;
  }
  try { await sbRtStart() } catch (e) { }
}

/* ── kohë-real: një kanal private për çdo kompani të përdoruesit ────────────────────
   Tema `autopilot:<company uuid>` autorizohet nga politika `autopilot_channel_subscribe`
   (migrimi 0011): jo-anëtarët (edhe anon) merr `Unauthorized`, prandaj kanali s’është
   rrugë dalëse përtej RLS. Dërgesa e rreshtit filtrohet nga RLS e tabelës — kjo do të
   thotë se një përdorues me anëtaresit në dy kompani dëgjon të dyja, andaj sbRtEvent
   bën filtrin sipas `record.company_id` kur pamja është në një kompani të vetme. */
const SB_RT_TABLES = ['documents', 'goods_receipts', 'goods_receipt_lines', 'stock_movements', 'campaigns', 'wa_messages', 'memberships', 'cash_days'];
const SB_RT_DEBOUNCE = 350;
const SB_RT_INIT = () => ({ channels: [], companies: [], peers: [], dirty: 0, last: null, errs: [], timer: 0, watch: 0 });
function sbRtState() { return window.__sbRt || (window.__sbRt = SB_RT_INIT()); }
const sbRtTopic = (cid) => 'autopilot:' + String(cid || '');

/** Companitë që duhet të dëgjojmë: njëja e zgjedhur, ose të gjitha të përdoruesit. */
function sbRtCompanies() {
  const mine = Array.from(new Set(((S && S.memberships) || []).map(m => m && m.company_id).filter(Boolean)));
  if (S && S.companyId && S.companyId !== 'all') return mine.indexOf(S.companyId) >= 0 ? [S.companyId] : mine.length ? [] : [S.companyId];
  return mine;
}

/** Ngjarja → rifreskim i tabelës përkatëse (me debounce), pa u varur nga radha. */
function sbRtEvent(cid, table, p) {
  const R = sbRtState(), rec = (p && (p.new || p.old)) || {};
  if (S && S.companyId && S.companyId !== 'all' && rec.company_id && String(rec.company_id) !== String(S.companyId)) return 'skipped';
  if (!sbOn(table)) return 'ignored';            // tabelat lokale nuk rifreskohen nga cloud-i
  R.last = { at: new Date().toISOString(), company: cid, table: table, type: (p && p.eventType) || (p && p.type) || '?' };
  R.dirty = (R.dirty || 0) + 1;                  // numëron vetëm ndryshimet që bënë punë
  if (R.timer) clearTimeout(R.timer);
  R.timer = setTimeout(() => {
    R.timer = 0;
    return Promise.resolve(sbLoad([table])).then(() => { try { render() } catch (e) { } }).catch(() => { });
  }, SB_RT_DEBOUNCE);
  return 'queued';
}

async function sbRtStart() {
  const R = sbRtState();
  if (!sbCfg() || !window.__sbClient) return R;
  const want = sbRtCompanies();
  const same = want.length === R.companies.length && want.every(c => R.companies.indexOf(c) >= 0);
  if (same && R.channels.length) return R;
  await sbRtStop();
  if (!want.length) return R;
  const cl = window.__sbClient, me = (window.__sbMe && window.__sbMe.email) || 'anon';
  R.companies = want;
  R.channels = want.map((cid) => {
    const ch = cl.channel(sbRtTopic(cid), { config: { private: true, broadcast: { ack: true, self: false }, presence: { key: me } } });
    SB_RT_TABLES.filter(sbOn).concat(['memberships']).forEach((t) => ch.on('postgres_changes', { event: '*', schema: 'public', table: t }, (p) => sbRtEvent(cid, t, p)));
    if (ch.on) ch.on('presence', { event: 'sync' }, () => { try { const st = ch.presenceState ? ch.presenceState() : {}; R.peers = Object.keys(st).map(k => (st[k][0] || {}).email || k) } catch (e) { R.peers = [] } });
    ch.subscribe((status, err) => {
      if (status === 'SUBSCRIBED') { try { if (ch.track) ch.track({ email: me, company: cid, at: Date.now() }) } catch (e) { } }
      else if (err) R.errs.push(String(err.message || err).slice(0, 140));
    });
    return ch;
  });
  /* Watcher: ndjek ndërrimin e kompanisë pa prekur kodin e aplikacionit. Vetëm në
     faqe të dukshme — kështu testet (pa DOM të plotë) nuk lënë timer pas. */
  if (!R.watch && typeof setInterval === 'function' && typeof document !== 'undefined' && document && document.visibilityState === 'visible') {
    R.watch = setInterval(() => { try { if (sbRtCompanies().join(',') !== R.companies.join(',')) sbRtStart() } catch (e) { } }, 3000);
  }
  return R;
}

async function sbRtStop() {
  const R = sbRtState(), cl = window.__sbClient;
  for (const ch of R.channels || []) {
    try { if (ch && ch.untrack && ch.untrack) { await ch.untrack() } } catch (e) { }
    try { if (cl && cl.removeChannel) { await cl.removeChannel(ch); continue } } catch (e) { }
    try { if (ch && ch.unsubscribe) ch.unsubscribe() } catch (e) { }
  }
  R.channels = []; R.companies = []; R.peers = [];
  if (R.timer) { clearTimeout(R.timer); R.timer = 0 }
  if (R.watch && typeof clearInterval === 'function') { clearInterval(R.watch); R.watch = 0 }
  return R;
}
function sbRtStatus() {
  const R = sbRtState();
  return { channels: R.channels.length, companies: R.companies, topic: sbRtTopic(R.companies[0] || null), tables: SB_RT_TABLES.filter(sbOn).concat(['memberships']), peers: (R.peers || []).length, dirty: R.dirty || 0, last: R.last || null, errs: (R.errs || []).slice(-2) };
}
/* Dera e shtresës kohë-real: instaluesi (hapi 4) e fut te `supabase.rt` i derës
   publike të aplikacionit. `const` + globale: testet e thërrasin nga M, hostët nga window. */
const __sbRtApi = { auto: sbAutoAfter, scope: () => SB_SCOPE, badge: sbLiveBadge, mark: sbMark, logo: sbLogo, gateHtml: sbGateHtml, gate: sbGateShow, gateHide: sbGateHide, start: sbRtStart, stop: sbRtStop, status: sbRtStatus, companies: sbRtCompanies, event: sbRtEvent, tables: SB_RT_TABLES, topic: sbRtTopic };
window.__sbRtApi = __sbRtApi;

/* ── porta e hyrjes: ekran i vetëm, me markë, kur instanca ka konfigurim por nuk ka sesion.
      Shtohet mbi prototip pa e prekur atë: mbyllet me 'Vazhdo lokal' (për punë offline)
      dhe automatikisht sapo `auth.getSession()` kthehet me përdorues. */
const SB_GATE_ID = 'sbGate';
function sbLogo(kind, w) {
  const src = kind === 'dark' ? './assets/brand/autopilot-lockup-dark.png' : './assets/brand/autopilot-lockup-light.png';
  const wid = w || 188, hei = Math.round(wid * 282 / 1368);
  return '<img class="sblogo" src="' + src + '" alt="AutoPilot" width="' + wid + '" height="' + hei +
    '" loading="eager" decoding="async" onerror="window.__sbLogoFail ? window.__sbLogoFail(this) : this.setAttribute(\'data-failed\',\'1\')">';
}
window.__sbLogoFail = (el) => {
  try {
    const fb = document.createElement('span');
    fb.className = 'sblogo-fb';
    fb.innerHTML = sbMark(30) + '<b style="color:#eef6f3;font-size:15px;margin-left:8px">AutoPilot</b>';
    if (el.replaceWith) el.replaceWith(fb); else if (el.parentNode) el.parentNode.replaceChild(fb, el);
  } catch (e) { }
};
function sbMark(size) {
  const px = size || 30;
  return '<svg viewBox="0 0 64 64" width="' + px + '" height="' + px + '" role="img" aria-label="AutoPilot" focusable="false">' +
    '<defs><linearGradient id="sbgA" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1b7a63"/><stop offset="1" stop-color="#0f4c46"/></linearGradient></defs>' +
    '<rect x="1" y="1" width="62" height="62" rx="15" fill="url(#sbgA)"/>' +
    '<path d="M32 13 L47 46 H40.5 L37.6 39.4 H26.4 L23.5 46 H17 Z M32 26.6 L28.6 34.4 H35.4 Z" fill="#f6faf8"/>' +
    '<path d="M14 50.5 h13 M36 50.5 h14" stroke="#8fd6bd" stroke-width="2.6" stroke-linecap="round" opacity=".85"/></svg>';
}
function sbGateCss() {
  if (document.getElementById('sbGateCss')) return;
  const st = document.createElement('style'); st.id = 'sbGateCss';
  st.textContent = '#sbGate{position:fixed;inset:0;z-index:9999;display:grid;place-items:center;padding:22px;' +
    'background:radial-gradient(1100px 620px at 50% -8%,#0d3b36 0%,#061c1e 58%,#04141a 100%);color:#eef6f3}' +
    '#sbGate .gbox{width:min(430px,100%);background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.14);' +
    'border-radius:20px;padding:26px 24px 20px;box-shadow:0 26px 70px rgba(0,0,0,.45);backdrop-filter:blur(7px)}' +
    '#sbGate .gbrand{display:flex;align-items:center;gap:11px;margin-bottom:10px}' +
    '#sbGate .sblogo{display:block;max-width:100%;height:auto}#sbGate .sblogo-fb{display:inline-flex;align-items:center}' +
    '#sbGate h1{font-size:16px}' +
    '#sbGate h1{font-size:20px;margin:0;letter-spacing:.2px}#sbGate .gsub{font-size:12.5px;opacity:.72;margin:2px 0 18px;line-height:1.5}' +
    '#sbGate label{display:block;font-size:11.5px;text-transform:uppercase;letter-spacing:.7px;opacity:.68;margin:12px 0 5px}' +
    '#sbGate input{width:100%;box-sizing:border-box;padding:11px 12px;border-radius:11px;border:1px solid rgba(255,255,255,.2);' +
    'background:rgba(0,0,0,.25);color:#f2fbf8;font:inherit;outline:none}#sbGate input:focus{border-color:#59c9a5;box-shadow:0 0 0 3px rgba(89,201,165,.18)}' +
    '#sbGate .gbtn{margin-top:18px;width:100%;padding:11px 14px;border-radius:11px;border:0;background:linear-gradient(180deg,#28a37f,#157a5f);' +
    'color:#fff;font:inherit;font-weight:650;cursor:pointer}#sbGate .gbtn:hover{filter:brightness(1.06)}' +
    '#sbGate .gbtn[disabled]{opacity:.6;cursor:progress}#sbGate .galt{margin-top:11px;display:flex;justify-content:space-between;gap:10px;font-size:12.5px}' +
    '#sbGate .galt a{color:#8fd6bd;text-decoration:none;cursor:pointer}#sbGate .galt a:hover{text-decoration:underline}' +
    '#sbGate .gerr{margin-top:12px;font-size:12.5px;color:#ffb4a8;min-height:16px;white-space:pre-wrap}' +
    '#sbGate .grow{display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin:12px 0 5px}' +
    '#sbGate .grow label{margin:0}' +
    '#sbGate .glink{border:0;background:none;padding:0;color:#8fd6bd;cursor:pointer;font-size:11.5px;text-decoration:none}' +
    '#sbGate .glink:hover{text-decoration:underline}' +
    '#sbGate .gtip{margin-top:12px;font-size:11.5px;opacity:.7;line-height:1.5}#sbGate .gtip b{font-weight:600}' +
    '#sbGate .gerr.gok{color:#8fd6bd}' +
    '#sbGate .gmeter{height:4px;border-radius:3px;background:rgba(255,255,255,.14);margin:8px 0 2px;overflow:hidden}' +
    '#sbGate .gmeter i{display:block;height:100%;width:0;background:#59c9a5;transition:width .18s ease-out}' +
    '#sbLive{display:inline-flex;align-items:center;gap:6px;font-size:11.5px}#sbLive i{width:7px;height:7px;border-radius:50%;background:#59c9a5;box-shadow:0 0 0 3px rgba(89,201,165,.2);animation:sbp 2.2s ease-in-out infinite}' +
    '#sbGate .gnina{display:flex;align-items:center;gap:10px;margin-top:14px;padding:10px 11px;border:1px solid rgba(255,255,255,.16);border-radius:12px;background:rgba(255,255,255,.05)}' +
    '#sbGate .gnina i{flex:none;width:38px;height:38px;border-radius:50%;background-image:var(--nina-face,none);background-size:cover;background-position:center 24%;background-color:#14b8a6}' +
    '#sbGate .gnina div{display:flex;flex-direction:column;gap:2px;font-size:11.5px;opacity:.82;line-height:1.45}' +
    '#sbGate .gnina b{font-size:12.5px;font-weight:600;opacity:1}' +
    '#sbGate .gnina button{margin-left:auto;flex:none;border:0;background:#59c9a5;color:#06231d;border-radius:999px;padding:6px 12px;font-size:11.5px;font-weight:700;cursor:pointer}' +
    '#sbGate .gnina button:hover{background:#7ad9bd}' +
    '#sbLive.off i{background:#8a9aa2;animation:none;box-shadow:none}@keyframes sbp{0%,100%{opacity:1}50%{opacity:.35}}';
  (document.head || document.documentElement).appendChild(st);
}
function sbGateHtml() {
  return '<form class="gbox" novalidate><div class="gbrand">' + sbLogo('light', 196) + '</div>' +
    '<h1>Hyr në llogarinë e punës</h1>' +
    '<p class="gsub">Faturat, TVSH-ja, stoku dhe marketingu në një vend. ' +
    'Hyr me llogarinë tënde të punës — të dhënat e kompanive të tjera nuk shfaqen këtu.</p>' +
    '<div class="gnina"><i aria-hidden="true"></i><div><b>Nina · asistentja juaj</b>' +
    'Pyet ose urdhëro: fatura, TVSH, stok, pagesa.' +
    '</div><button type="button" id="sbgNina">Hap Ninën</button></div>' +
    '<label for="sbgEmail">Email i punës</label><input id="sbgEmail" name="email" type="email" autocomplete="username" placeholder="emri@kompania.al" spellcheck="false">' +
    '<div class="grow"><label for="sbgPass">Fjalëkalimi</label><button class="glink" type="button" id="sbgForgot">Harrova fjalëkalimin?</button></div>' +
    '<input id="sbgPass" name="password" type="password" autocomplete="current-password" placeholder="••••••••••">' +
    '<button class="gbtn" type="submit" id="sbgGo">Hyr →</button>' +
    '<div class="gerr" id="sbgErr" role="alert" aria-live="polite"></div>' +
    '<div class="galt"><a id="sbgLocal">Vazhdo pa u identifikuar</a><a id="sbgHelp">Ndihmë</a></div></form>';
}
function sbGateForgotHtml(mail) {
  return '<form class="gbox" novalidate><div class="gbrand">' + sbLogo('light', 196) + '</div>' +
    '<h1>Ripërtërij fjalëkalimin</h1>' +
    '<p class="gsub">Shkruaj emailin e punës. Nëse llogaria ekziston, dërgojmë një email me udhëzimet për fjalëkalimin e ri.</p>' +
    '<label for="sbgFEmail">Email i punës</label><input id="sbgFEmail" name="email" type="email" autocomplete="username" spellcheck="false" placeholder="emri@kompania.al" value="' + esc(String(mail || '')) + '">' +
    '<button class="gbtn" type="submit" id="sbgFOk">Dërgo udhëzimet</button>' +
    '<div class="gerr" id="sbgFMsg" role="status" aria-live="polite"></div>' +
    '<div class="galt"><a id="sbgFBack">← Kthehu te hyrja</a><a id="sbgFHelp">Ndihmë</a></div></form>';
}
function sbGateResetHtml() {
  return '<form class="gbox" novalidate><div class="gbrand">' + sbLogo('light', 196) + '</div>' +
    '<h1>Fjalëkalim i ri</h1>' +
    '<p class="gsub">Zgjidh fjalëkalimin e ri për llogarinë tënde. Me të do të hysh menjëherë, pa email tjetër.</p>' +
    '<label for="sbgP1">Fjalëkalimi i ri</label><input id="sbgP1" name="new_password" type="password" autocomplete="new-password" placeholder="të paktën 8 karaktere">' +
    '<div class="gmeter" aria-hidden="true"><i id="sbgPM"></i></div>' +
    '<label for="sbgP2">Përsërit fjalëkalimin</label><input id="sbgP2" name="confirm" type="password" autocomplete="new-password">' +
    '<button class="gbtn" type="submit" id="sbgPOk">Ruaj fjalëkalimin</button>' +
    '<div class="gerr" id="sbgPMsg" role="alert" aria-live="polite"></div>' +
    '<p class="gtip">Llogaria: <b id="sbgPWho">—</b></p></form>';
}
function sbGateHelp() {
  try {
    openModal('<h3>Hyrja në AutoPilot</h3><p class="muted">Llogaritë e punës i krijon dhe u cakton rolet përgjegjësi i kompanisë. ' +
      'Nëse nuk ke akses ose ke harruar fjalëkalimin, shtyp <b>Harrova fjalëkalimin?</b> te dera e hyrjes dhe ndiq emailin që merr. ' +
      'Pa hyrje, faqja punon me të dhënat e ruajtura në këtë pajisje — ato nuk dërgohen askund.</p>');
  } catch (e) { }
}
/** mesazhe për përdoruesin: pa akronime, pa anglisht, pa detaje instancash */
function sbForgotCopy(v, detail) {
  const t = {
    sent: 'Nëse ky email ka llogari, ke marrë një email me udhëzimet (lidhja vlen 1 orë). Kontrollo edhe folderin Spam.',
    bademail: 'Kontrollo formatin e emailit (emri@kompania.al).',
    wait: 'Kërkesa u dërgua disa herë njëri pas tjetrit. Prit një minutë e provo sërish.',
    off: 'Ripërtëritja online s’është e hapur për këtë instancë. Kërko ndihmë nga përgjegjësi i kompanisë.',
    noclient: 'S’mund të rifreskojmë hyrjen tani. Provo pas pak ose kontakto përgjegjësin e kompanisë.',
    expired: 'Lidhja e rikthimit ka skaduar ose është përdorur. Kërko një tjetër.',
    net: 'Kërkesa s’u dërgua dot. Kontrollo lidhjen dhe provo sërish.',
    weak: 'Fjalëkalimi s’u pranua. Zgjidh një tjetër (të paktën 8 karaktere).',
    ok: 'Fjalëkalimi u ndryshua.'
  };
  const base = t[v] || 'Diçka s’shkoi mirë. Provo sërish ose kontakto përgjegjësin e kompanisë.';
  return base;
}
function sbAuthMsg(e) {
  const m = String((e && e.message) || e || '');
  if (/invalid login credentials|Invalid login/i.test(m)) return 'Email ose fjalëkalim i pasaktë.';
  if (/not confirmed|confirm your email/i.test(m)) return 'Emaili s’është konfirmuar ende. Kontakto përgjegjësin e kompanisë.';
  if (/rate|too many|twice/i.test(m)) return 'Shumë tentativa njëri pas tjetrit. Prit një minutë.';
  if (/failed to fetch|network|load failed|timed out|ERR_/i.test(m)) return 'S’arrijmë te shërbyesi. Kontrollo lidhjen me internetin.';
  if (/no match|not found|doesn't exist|does not exist/i.test(m)) return 'Kjo llogari s’gjendet në këtë instancë.';
  return 'Hyrja s’u krye. Provo sërish ose kontakto përgjegjësin e kompanisë.';
}
const SB_RECOVER_HASH = '#/rikthim';
function sbRecoverUrl() {
  try { return String(location.origin || '') + String(location.pathname || '/') + SB_RECOVER_HASH } catch (e) { return SB_RECOVER_HASH }
}
/** fragmenti i lidhjes së rikthimit: #access_token=…&type=recovery (implicit) ose ?code=… (PKCE) */
function sbRecoverInfo() {
  let h = '', q = '';
  try { h = String(location.hash || ''); q = String(location.search || '') } catch (e) { return null }
  const g = (k, src) => { const m = new RegExp('[?&#]' + k + '=([^&#]*)').exec(src || ''); return m ? decodeURIComponent(m[1]) : '' };
  const marker = /(^|[#&/])rikthim/.test(h) || /recovery|recover=1/.test(h + '&' + q);
  const tok = g('access_token', h) || g('access_token', q);
  const code = g('code', h) || g('code', q);
  const isRec = /type=recovery/.test(h) || /type=recovery/.test(q);
  if (!code && !(tok && isRec) && !(marker && tok) && !(marker && code)) return null;
  return { kind: code ? 'code' : 'token', code: code || null, token: tok || null, email: g('email', h) || g('email', q) || '', redirect: sbRecoverUrl() };
}
function sbRecoverClean() {
  window.__sbRecover = null;
  let keep = '';
  try {
    keep = String(location.pathname || '/');
    const q = String(location.search || '').replace(/([?&])code=[^&#]*/g, '$1').replace(/[?&]+$/, '').replace(/&&/g, '&');
    if (q && q !== '?') keep += q;
  } catch (e) { }
  try {
    if (typeof history !== 'undefined' && history.replaceState) { history.replaceState(null, '', keep); return 'replaceState' }
  } catch (e) { }
  try { location.hash = ''; } catch (e) { }
  return 'hash';
}
function sbPassScore(p) {
  const a = String(p || '');
  let v = (a.length - 6) / 10;
  if (/[A-Z]/.test(a)) v += 0.12;
  if (/[a-z]/.test(a)) v += 0.08;
  if (/[0-9]/.test(a)) v += 0.16;
  if (/[^A-Za-z0-9]/.test(a)) v += 0.18;
  if (/(.)\1{2,}/.test(a) || /^(0123|1234|abcd|qwer)/i.test(a)) v -= 0.2;
  return Math.max(0, Math.min(100, Math.round(v * 100)));
}
function sbPassCheck(p1, p2, mail) {
  const a = String(p1 || ''), b = String(p2 || '');
  if (a.length < 8) return { ok: false, msg: 'Fjalëkalimi duhet të ketë të paktën 8 karaktere.' };
  if (a !== b) return { ok: false, msg: 'Fjalëkalimet nuk përputhen.' };
  if (mail && a.toLowerCase() === String(mail).toLowerCase()) return { ok: false, msg: 'Mos përdor emailin si fjalëkalim.' };
  if (!/[0-9]/.test(a) && !/[^A-Za-z0-9]/.test(a)) return { ok: false, msg: 'Shto të paktën një numër ose një shenjë.' };
  if (/^(password|fjalekalim|123456|qwerty)/i.test(a)) return { ok: false, msg: 'Ky fjalëkalim parashikohet lehtë. Zgjidh një tjetër.' };
  return { ok: true, score: sbPassScore(a) };
}
async function sbForgotSend(email) {
  const em = String(email == null ? '' : email).trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/.test(em)) return { state: 'bademail' };
  if (!sbCfg()) return { state: 'off' };
  try {
    const cl = await sbCli();
    if (!cl || !cl.auth || !cl.auth.resetPasswordForEmail) return { state: 'noclient' };
    const r = await cl.auth.resetPasswordForEmail(em, { redirectTo: sbRecoverUrl() });
    const m = String((r && r.error && r.error.message) || '');
    if (m) {
      if (/rate|too many|twice/i.test(m)) return { state: 'wait', detail: m.slice(0, 90) };
      if (/not found|doesn't exist|does not exist|signups not enabled|not exist|could not be sent|valid email address|smtp/i.test(m)) return { state: 'sent', email: em };
      return { state: 'net', detail: m.slice(0, 90) };
    }
    window.__sbRecover = { at: Date.now(), email: em };
    return { state: 'sent', email: em };
  } catch (e) {
    const m = String((e && e.message) || e);
    if (/pa konfigurim/i.test(m)) return { state: 'off' };
    if (/fetch|network|Failed to execute|ERR_/i.test(m)) return { state: 'net', detail: m.slice(0, 90) };
    return { state: 'noclient', detail: m.slice(0, 90) };
  }
}
async function sbResetApply(pass) {
  const p = String(pass == null ? '' : pass);
  if (p.length < 8) return { state: 'weak' };
  if (!sbCfg()) return { state: 'off' };
  try {
    const cl = await sbCli();
    if (!cl || !cl.auth) return { state: 'noclient' };
    if (!cl.auth.updateUser) return { state: 'noclient' };
  // PKCE: kodi vjen brenda fragmentit (#/rikthim?code=…) → e shkëmbejmë vetë, kur SDK s'e ka bërë
  const rv = sbRecoverInfo();
  if (rv && rv.kind === 'code' && rv.code && cl.auth.exchangeCodeForSession) {
    const s0 = cl.auth.getSession ? (await cl.auth.getSession()).data : null;
    if (!s0 || !s0.session) {
      const ex = await cl.auth.exchangeCodeForSession(rv.code);
      if (ex && ex.error) {
        const em = String(ex.error.message || '');
        if (!/already|used|session/i.test(em)) return { state: 'expired', detail: em.slice(0, 90) };
      }
    }
  }
    const r = await cl.auth.updateUser({ password: p });
    if (r && r.error) return { state: 'weak', detail: String(r.error.message || '').slice(0, 90) };
    if (r && r.data && r.data.user) window.__sbMe = { email: r.data.user.email, id: r.data.user.id };
    try { if (cl.auth.refreshSession) await cl.auth.refreshSession() } catch (e) { }
    window.__sbRecover = null;
    return { state: 'ok' };
  } catch (e) {
    const m = String((e && e.message) || e);
    if (/pa konfigurim/i.test(m)) return { state: 'off' };
    return { state: 'net', detail: m.slice(0, 90) };
  }
}
function sbGateView(v) {
  if (typeof document === 'undefined' || !document.getElementById) return null;
  const d = document.getElementById(SB_GATE_ID);
  if (!d) return null;
  const view = (v === 'forgot' || v === 'reset') ? v : 'login';
  window.__sbGateView = view;
  d.innerHTML = view === 'forgot' ? sbGateForgotHtml(window.__sbForgotMail) : view === 'reset' ? sbGateResetHtml() : sbGateHtml();
  sbGateWire(view);
  const f = document.getElementById(view === 'forgot' ? 'sbgFEmail' : view === 'reset' ? 'sbgP1' : 'sbgEmail');
  if (f && f.focus) setTimeout(() => { try { f.focus() } catch (e) { } }, 60);
  return view;
}
function sbGateWire(view) {
  const at = (id, fn) => { const b = document.getElementById(id); if (b) b.onclick = fn };
  at('sbgLocal', () => { window.__sbGateSkipped = true; sbGateHide(false); try { toast('Pa hyrje · të dhënat që shfaqen ruhen vetëm në këtë pajisje') } catch (e) { } });
  at('sbgHelp', sbGateHelp);
  at('sbgFHelp', sbGateHelp);
  at('sbgForgot', () => sbGateView('forgot'));
  at('sbgNina', () => { try { ninaToggle(true) } catch (e) { } });
  at('sbgFBack', () => sbGateView('login'));
  if (view === 'reset') {
    const p1 = document.getElementById('sbgP1'), bar = document.getElementById('sbgPM'), who = document.getElementById('sbgPWho');
    if (p1 && p1.addEventListener) p1.addEventListener('input', () => { const v2 = document.getElementById('sbgPM'); if (v2 && v2.style) v2.style.width = sbPassScore(p1.value) + '%' });
    if (bar && bar.style) bar.style.width = '0';
    if (who) who.textContent = (window.__sbMe && window.__sbMe.email) || (sbRecoverInfo() && sbRecoverInfo().email) || 'llogaria e punës';
  }
}
async function sbGateSubmit(v) {
  const view = (v === 'forgot' || v === 'reset') ? v : 'login';
  const msgId = view === 'forgot' ? 'sbgFMsg' : view === 'reset' ? 'sbgPMsg' : 'sbgErr';
  const btnId = view === 'forgot' ? 'sbgFOk' : view === 'reset' ? 'sbgPOk' : 'sbgGo';
  const el = (id) => document.getElementById(id);
  const val = (id) => String((el(id) || {}).value || '');
  const say = (t, ok) => { const e = el(msgId); if (e) { e.textContent = String(t || '').slice(0, 240); e.className = ok ? 'gerr gok' : 'gerr' } };
  const go = el(btnId);
  if (go) go.disabled = true;
  say('');
  try {
    if (view === 'forgot') {
      const em = val('sbgFEmail');
      const r = await sbForgotSend(em);
      window.__sbForgotMail = String(em || '').trim();
      say(sbForgotCopy(r.state, r.detail), r.state === 'sent');
      if (r.state === 'sent' && go) go.textContent = 'Ridërgo';
      return r;
    }
    if (view === 'reset') {
      const mail = (window.__sbMe && window.__sbMe.email) || '';
      const chk = sbPassCheck(val('sbgP1'), val('sbgP2'), mail);
      if (!chk.ok) { say(chk.msg); return { state: 'weak' } }
      const r = await sbResetApply(val('sbgP1'));
      if (r.state === 'ok') { say(''); sbRecoverClean(); sbGateHide(true); try { render() } catch (e) { } try { toast('Fjalëkalimi u ndryshua') } catch (e) { } }
      else say(sbForgotCopy(r.state, r.detail));
      return r;
    }
    const r = await sbSignIn(val('sbgEmail'), val('sbgPass'));
    sbGateHide(true);
    try { render() } catch (e) { }
    const n = Object.keys((r && r.rows) || {}).length;
    try { toast(n ? 'Mirë se erdhe' : 'Mirë se erdhe. Kjo llogari s’ka kompani të lidhur — kontakto përgjegjësin e kompanisë.') } catch (e) { }
    return r;
  } catch (e) {
    say(sbAuthMsg(e));
    try { console.warn('[hyrja]', String((e && e.message) || e).slice(0, 200)) } catch (x) { }
    return { state: 'error' };
  } finally { if (go) go.disabled = false }
}
/** «reset» është e përkohshme: mbajtet vetëm sa ka lidhje rikthimi, jo si gjendje */
function sbGateWant() {
  if (sbRecoverInfo() || window.__sbRecover) return 'reset';
  return window.__sbGateView === 'forgot' ? 'forgot' : 'login';
}
function sbGateShow() {
  if (typeof document === 'undefined' || !document.body) return false;
  const view = sbGateWant();
  if (window.__sbGateMounted) { sbGateView(view); return true; }
  sbGateCss();
  const d = document.createElement('div'); d.id = SB_GATE_ID;
  if (d.addEventListener) d.addEventListener('submit', (ev) => { ev.preventDefault(); sbGateSubmit(String(window.__sbGateView || 'login')) });
  document.body.appendChild(d);
  try { document.body.classList.add('sbGating') } catch (e) { }
  window.__sbGateMounted = true;
  sbGateView(view);
  return true;
}
function sbGateHide(afterLogin) {
  const d = (typeof document !== 'undefined' && document.getElementById) ? document.getElementById(SB_GATE_ID) : null;
  if (d && d.parentNode && d.parentNode.removeChild) d.parentNode.removeChild(d);
  try { document.body.classList.remove('sbGating') } catch (e) { }
  window.__sbGateMounted = false;
  if (afterLogin) window.__sbGateSkipped = false;
  return !window.__sbGateMounted;
}
/** shenja e gjallë e lidhjes (përdoret te shiriti i sipërm nga host-i) */
/** shenja e gjallë e lidhjes (përdoret te shiriti i sipërm nga host-i) */
function sbLiveBadge() {
  const st = sbStatus().realtime || { channels: 0, peers: 0 };
  const on = st.channels > 0;
  return '<span id="sbLive" class="' + (on ? '' : 'off') + '"><i></i>' + (on ? ('live · ' + (st.peers || 1) + ' brenda') : 'pa lidhje') + '</span>';
}

function sbBoot() {
  if (window.__sbBooted) return window.__sbBooted;
  window.__sbBooted = (async () => {
    if (sbCfg()) { window.__sbBootInfo = { source: 'localStorage' }; return sbAutoload() }
    const inj = window.__AUTOPILOT_SB;
    if (inj && typeof inj === 'object' && inj.url) { sbSet({ url: inj.url, anonKey: inj.anonKey, ready: inj.ready, source: 'window', autoload: inj.autoload }); return sbAutoload() }
    const inl = sbInlineCfg();
    if (inl) { sbSet({ url: inl.url, anonKey: inl.anonKey, ready: inl.ready, source: 'inline', autoload: inl.autoload }); return sbAutoload() }
    if (!sbIsWeb()) { window.__sbBootInfo = { skipped: 'file:// · pa konfigurim · vetëm në këtë pajisje' }; return window.__sbBootInfo }
    try { await sbFileCfg(); return sbAutoload() }
    catch (e) { window.__sbBootInfo = { skipped: String((e && e.message) || e).slice(0, 180) }; return window.__sbBootInfo }
  })();
  return window.__sbBooted;
}

function sbStatus() {
  const c = sbCfg();
  return {
    configured: !!c, url: c ? c.url : null, sdk: !!(window.supabase && window.supabase.createClient),
    client: !!window.__sbClient, ready: c ? c.ready : [], local: SB_TABLES.filter(t => !sbOn(t)),
    hydrated: S.remote ? S.remote.rows : null, at: S.remote ? S.remote.at : null,
    source: c ? (c.source || 'dorë') : null, sdkFrom: window.__sbSdkFrom || null,
    me: window.__sbMe || null, web: sbIsWeb(), boot: window.__sbBootInfo || null, realtime: sbRtStatus(), scope: SB_SCOPE, auto: Object.keys(SB_AUTO_MAP),
  };
}
function sbSnippets() {
  const n = S.docs.length;
  return { docs: n, receipts: S.receipts.length, moves: S.moves.length, articles: S.articles.length, remote: sbStatus().hydrated ? Object.keys(sbStatus().hydrated).length : 0 };
}

/** kartela e gjendjes te Migrimi — tregon saktësisht çfarë është lokale dhe çfarë jo */
function sbCard() {
  const st = sbStatus(), sn = sbSnippets();
  const badge = t => (sbOn(t) ? '<span class="tag t-cis">Supabase</span>' : '<span class="tag t-manual">lokale</span>');
  const tables = SB_TABLES.slice(0, 8).map(t => '<li>' + badge(t) + ' <span class="mono">' + t + '</span></li>').join('');
  return `<div class="card" style="margin:14px 0"><h3>Shtresa e të dhënave <span class="sub">kalimi lokal → cloud, hap pas hapi</span></h3>
  ${st.configured ? `<div class="notice" style="border-left:3px solid var(--ok)">Lidhje e konfiguruar me <span class="mono">${esc(st.url)}</span> · ${st.ready.length} grupe të dhënash në cloud · burimi <span class="mono">${esc(String(st.source || 'dorë'))}</span>${st.sdkFrom ? ' · SDK <span class="mono">' + esc(String(st.sdkFrom)) + '</span>' : ''}${st.me ? ' · hyrë si <b>' + esc(String(st.me.email || st.me.id)) + '</b>' : ' · <b>pa sesion</b> — të dhënat e kompanisë nuk lexohen derisa të hysh'}</div>` : '<div class="notice">Aktualisht punohet me të dhënat e kësaj pajisje. Raportet llogariten njësoj; cloud-i përdoret vetëm për lexim dhe shkrim të të dhënave.</div>'}
  <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:8px">
    <input id="sbEmail" placeholder="email i punës" autocomplete="username" style="flex:1 1 190px">
    <input id="sbPass" type="password" placeholder="fjalëkalimi" autocomplete="current-password" style="flex:1 1 160px">
    <button class="btn sm primary" id="btnSbIn">→ Hyr</button>
    <button class="btn sm ghost" id="btnSbOut">Dil</button>${st.web && !st.configured ? ' <button class=\"btn sm ghost\" id=\"btnSbFile\">Lexo ' + esc(SB_FILE) + '</button>' : ''}
  <p class="muted" style="margin-top:6px">Hyrja bëhet me llogarinë e punës; shihen vetëm të dhënat që roli yt lejohet t’i shohë. Për fjalëkalim të harruar përdor <b>Harrova fjalëkalimin?</b> te dera e hyrjes.</p>
  </div>
  <ul style="line-height:1.7;list-style:none;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:2px 12px">${tables}</ul>
  <p class="muted" style="margin-top:4px">Kohë-real: ${st.realtime.channels ? `<span class="tag t-cis">● live</span> <b>${st.realtime.channels}</b> kanal(e) · <span class="mono">${esc(String(st.realtime.topic || ''))}</span> · ${st.realtime.tables.length} tabela ${st.realtime.peers ? ' · <b>' + st.realtime.peers + '</b> përdorues brenda' : ''}${st.realtime.last ? ' · i fundit <span class="mono">' + esc(st.realtime.last.type + ' ' + st.realtime.last.table) + '</span> ' + esc(st.realtime.last.at.slice(11, 19)) : ''}${st.realtime.errs && st.realtime.errs.length ? ' · <b>gabime:</b> ' + esc(st.realtime.errs.join(' | ')) : ''}` : '<span class="tag t-manual">◌ jo aktiv</span> — leximet vijin me kërkesa të thjeshta; ndizeni për sinkronizim midis përdoruesve'} <button class="btn sm ghost" id="btnSbRtOn">${st.realtime.channels ? '⟳ Rihyr' : '● Ndize'}</button>${st.realtime.channels ? '<button class="btn sm ghost" id="btnSbRtOff">◌ Ndalo</button>' : ''}</p>
  <p class="muted">Struktura: ${st.scope.source === 'bazë' ? `<span class="tag t-cis">☁ cloud</span> <b>${st.scope.companies}</b> kompani · <b>${st.scope.activities}</b> aktivitete · <b>${st.scope.warehouses}</b> magazina${st.scope.hidden ? ' · ' + st.scope.hidden + ' të fshehura nga RLS' : ''} · ndërruesi sipër punon me tenantët realë` : `<span class="tag t-manual">lokale</span> ${st.scope.companies} kompani të modelit ${st.scope.activities ? '· ' + st.scope.activities + ' aktivitete' : ''}`}${st.scope.error ? ' · <b>' + esc(String(st.scope.error)) + '</b>' : ''} <button class="btn sm ghost" id="btnSbScope">⟳ Faro strukturën</button></p>
  <p class="muted">Gjendja e lexuar: ${sn.docs} dokumente · ${sn.receipts} prurje · ${sn.moves} lëvizje · ${sn.articles} artikuj${st.hydrated ? ' (nga baza)' : ' (lokal)'}</p>
  <div class="row" style="gap:8px;flex-wrap:wrap">
    <button class="btn sm primary" id="btnSbLoad">⟳ Merr të dhënat nga cloud</button>
    <button class="btn sm ghost" id="btnSbCis">⇅ Rifresko nga sistemi i faturave</button>
    <button class="btn sm ghost" id="btnSbTest">✓ Verifico aksesin me 2 llogari</button>
  </div>
  <h3 style="margin-top:14px">Konfigurimi</h3>
  <textarea id="sbCfgTxt" class="mono" rows="4" style="width:100%;box-sizing:border-box">${esc(JSON.stringify({ url: st.url || 'https://<ref>.supabase.co', anonKey: '<anon>', ready: st.ready.length ? st.ready : ['documents', 'counterparties', 'articles', 'stock_movements'] }, null, 1))}</textarea>
  <div class="row" style="gap:8px;margin-top:6px"><button class="btn sm primary" id="btnSbSave">Ruaj konfigurimin</button><button class="btn sm ghost" id="btnSbOff">Hiq lidhjen</button></div>
  <p class="muted" style="margin-top:8px">Konfigurimi ruhet vetëm në këtë pajisje; të dhënat ekzistuese nuk preken. Kur faqja hostohet, lexohet edhe <span class="mono">./vendor/supabase-2.45.0.js</span> dhe <span class="mono">./autopilot.supabase.json</span>.</p>`;
}
function sbWire() {
  const on = (id, fn) => { const b = document.getElementById(id); if (b) b.onclick = () => fn().catch(e => toast('Supabase: ' + (e && e.message || e))) };
  on('btnSbRtOn', async () => { const R = await sbRtStart(); toast(sbRtStatus().channels ? 'Kohë-real: ' + sbRtStatus().channels + ' kanal(e) · ' + sbRtStatus().tables.length + ' tabela' : 'S’ka kompani për të dëgjuar (kontrollo memberships)'); render() });
  on('btnSbRtOff', async () => { await sbRtStop(); toast('Përditësimi automatik u ndal · të dhënat lexohen si më parë'); render() });
  on('btnSbLoad', async () => { const r = await sbLoad(); toast('Të dhënat u përditësuan · ' + Object.keys(r.rows || {}).length + ' grupe'); render() });
  on('btnSbScope', async () => { const r = await sbLoadScope(); if (r.ok) { try { await sbRtStart() } catch (e) { } toast('Strukturë reale: ' + r.companies + ' kompani · ' + r.activities + ' aktivitete · ' + r.warehouses + ' magazina'); render() } else toast('Struktura: ' + (r.reason || 'pa të dhëna')) });
  on('btnSbCis', async () => { const j = await sbCall('sync-cis', { scope: 'last_30d', company_id: S.companyId === 'all' ? null : S.companyId, autonomy: S.autonomy }); toast('Faturat nga kontabiliteti: ' + (j.inserted || 0) + ' të reja · ' + (j.updated || 0) + ' të përditësuara · ' + (j.review || 0) + ' në review'); if (sbOn('documents')) { await sbLoad(); render() } });
  on('btnSbTest', async () => {
    openModal(`<h3>Verifikim i aksesit (dy llogari)</h3><ol class="muted" style="padding-left:18px;line-height:1.8">
      <li>Krijo dy përdorues në Auth (Dashboard) dhe shto rreshta në <span class="mono">memberships</span>: njëri vetëm <span class="mono">c1</span>, tjetri <span class="mono">c2</span>.</li>
      <li>Me secilin, ekzekuto: <span class="mono">select count(*) from v_rpt_items;</span> → numrat duhet të jenë të ndryshëm.</li>
      <li>Provo shkrimin jashtë rol-it: <span class="mono">insert into documents(company_id,kind,source,status,issue_date,total_wo_vat,total) values (…)</span> me <span class="mono">kasier</span> → duhet 42501.</li>
      <li>Provo Storage: ngarko një foto te <span class="mono">docs/&lt;c2&gt;/</span> me përdoruesin e <span class="mono">c1</span> → duhet refuzuar (0008).</li></ol>`);
  });
  const sv = document.getElementById('btnSbSave');
  if (sv) sv.onclick = () => {
    try {
      const j = JSON.parse(document.getElementById('sbCfgTxt').value || '{}');
      sbSet(j); toast('Konfigurimi u ruajt'); render();
    } catch (e) { toast('Konfigurim i pavlefshëm: ' + (e && e.message || e)) }
  };
  on('btnSbIn', async () => {
    const e = document.getElementById('sbEmail'), p = document.getElementById('sbPass');
    if (!e || !String(e.value || '').trim()) { toast('Shkruaj emailin e punës'); return }
    const r = await sbSignIn(e && e.value, p && p.value);
    const n = Object.keys(r.rows || {});
    toast('Sesioni u hap' + (n.length ? ' · ' + n.length + ' grupe të dhënash' : ' · asnjë të dhënë për këtë llogari'));
    render();
  });
  on('btnSbOut', async () => { await sbSignOut(); toast('Diljet u bënë · të dhënat e marra mbeten në këtë skedë'); render() });
  on('btnSbFile', async () => { const c = await sbFileCfg(); toast('Konfigurimi nga ' + c.source + ' · ' + c.ready.length + ' tabela ready'); await sbAutoload(); render() });
  const off = document.getElementById('btnSbOff');
  if (off) off.onclick = () => { sbSet(null); toast('Lidhja u hoq · gjithçka mbetet lokale'); render() };
}

/* ── vetë-nisja: vetëm nëse host-i ka vendosur konfigurim (window / inline / skedar).
      Pa të, prototipi sillet fiks si para shtresës: asnjë kërkesë rrjeti, asnjë gabim. */
try { if (typeof window !== 'undefined' && typeof document !== 'undefined') sbBoot().catch(() => {}) } catch (e) {}

