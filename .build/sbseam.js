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
  'sync_runs', 'extraction_runs', 'export_log', 'wa_messages'];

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
    const rs = await sbQ(cl, 'documents', 'id,company_id,activity_id,warehouse_id,kind,source,status,counterparty_id,inv_num,issue_date,total_wo_vat,vat,total,currency_code,ex_rate,fic,iic,type_of_inv,intercompany,confidence,description,storage_path,sha256,is_paid,paid_at,pay_deadline,created_at,document_items(*),counterparties(name,nipt)', { order: 'issue_date' });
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
  if (out.user) { const m = await sbQ(cl, 'memberships', 'company_id,role,activity_id,warehouse_id'); S.memberships = m; if (m.length) S.role = m[0].role }
  S.remote = { at: new Date().toISOString(), rows: out.rows, user: out.user };
  save();
  return out;
}

/** Shkrim: vetëm tabelat e hapura; `onConflict: id` → rifreskimi i sekuencës s'hap nevojë */
async function sbWrite(table, row) {
  if (!sbOn(table)) return { ok: false, reason: 'tabela ' + table + ' s’është në listën ready (mbetet lokale)' };
  const cl = await sbCli();
  const r = await cl.from(table).upsert(row, { onConflict: 'id' });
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
  return { user: window.__sbMe, rows: (out && out.rows) || {} };
}
async function sbSignOut() {
  try { const cli = await sbCli(); if (cli.auth && cli.auth.signOut) await cli.auth.signOut() } catch (e) {}
  window.__sbClient = null; window.__sbMe = null;
  return null;
}
/** pas konfigurimit: ka sesion → S.* mbushet nga Postgres (nën RLS); s’ka → hesht, si prototip */
async function sbAutoload() {
  const c = sbCfg();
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
}
function sbBoot() {
  if (window.__sbBooted) return window.__sbBooted;
  window.__sbBooted = (async () => {
    if (sbCfg()) { window.__sbBootInfo = { source: 'localStorage' }; return sbAutoload() }
    const inj = window.__AUTOPILOT_SB;
    if (inj && typeof inj === 'object' && inj.url) { sbSet({ url: inj.url, anonKey: inj.anonKey, ready: inj.ready, source: 'window', autoload: inj.autoload }); return sbAutoload() }
    const inl = sbInlineCfg();
    if (inl) { sbSet({ url: inl.url, anonKey: inl.anonKey, ready: inl.ready, source: 'inline', autoload: inl.autoload }); return sbAutoload() }
    if (!sbIsWeb()) { window.__sbBootInfo = { skipped: 'file:// · pa konfigurim (prototip offline)' }; return window.__sbBootInfo }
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
    me: window.__sbMe || null, web: sbIsWeb(), boot: window.__sbBootInfo || null,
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
  ${st.configured ? `<div class="notice" style="border-left:3px solid var(--ok)">Lidhje e konfiguruar me <span class="mono">${esc(st.url)}</span> · ${st.ready.length} tabela në Supabase · burimi <span class="mono">${esc(String(st.source || 'dorë'))}</span>${st.sdkFrom ? ' · SDK <span class="mono">' + esc(String(st.sdkFrom)) + '</span>' : ''}${st.me ? ' · hyrë si <b>' + esc(String(st.me.email || st.me.id)) + '</b>' : ' · <b>pa sesion</b> → RLS jep 0 rreshta derisa të hash'}</div>` : '<div class="notice">Aktualisht gjithçka është <b>lokale</b> (localStorage). Engine-i i raporteve nuk ndryshon: Supabase përdoret vetëm për hidratare + shkrim.</div>'}
  <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:8px">
    <input id="sbEmail" placeholder="email i punës" autocomplete="username" style="flex:1 1 190px">
    <input id="sbPass" type="password" placeholder="fjalëkalimi" autocomplete="current-password" style="flex:1 1 160px">
    <button class="btn sm primary" id="btnSbIn">→ Hyr</button>
    <button class="btn sm ghost" id="btnSbOut">Dil</button>${st.web && !st.configured ? ' <button class=\"btn sm ghost\" id=\"btnSbFile\">Lexo ' + esc(SB_FILE) + '</button>' : ''}
  <p class="muted" style="margin-top:6px">Hyrja thërret <span class="mono">auth.signInWithPassword</span> dhe hidrataret me të njëjtin JWT: lexohen vetëm rreshtat që RLS u jep rolit të këtij përdoruesi (e njëjta rrugë që do të përdorë <span class="mono">vision.ts</span>). Pa hyrje, <span class="mono">anon</span> nuk ka të drejta në <span class="mono">documents</span> — kjo është në qëllim.</p>
  </div>
  <ul style="line-height:1.7;list-style:none;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:2px 12px">${tables}</ul>
  <p class="muted">Gjendja e lexuar: ${sn.docs} dokumente · ${sn.receipts} prurje · ${sn.moves} lëvizje · ${sn.articles} artikuj${st.hydrated ? ' (nga baza)' : ' (lokal)'}</p>
  <div class="row" style="gap:8px;flex-wrap:wrap">
    <button class="btn sm primary" id="btnSbLoad">⟳ Faro nga Supabase</button>
    <button class="btn sm ghost" id="btnSbCis">⇅ Sync CIS (Edge Function)</button>
    <button class="btn sm ghost" id="btnSbTest">✓ Test RLS me 2 përdorues</button>
  </div>
  <h3 style="margin-top:14px">Konfigurimi</h3>
  <textarea id="sbCfgTxt" class="mono" rows="4" style="width:100%;box-sizing:border-box">${esc(JSON.stringify({ url: st.url || 'https://<ref>.supabase.co', anonKey: '<anon>', ready: st.ready.length ? st.ready : ['documents', 'counterparties', 'articles', 'stock_movements'] }, null, 1))}</textarea>
  <div class="row" style="gap:8px;margin-top:6px"><button class="btn sm primary" id="btnSbSave">Ruaj konfigurimin</button><button class="btn sm ghost" id="btnSbOff">Hiq lidhjen</button></div>
  <p class="muted" style="margin-top:8px">Konfigurimi ruhet në <span class="mono">localStorage</span> të këtij shfletuesi; të dhënat ekzistuese nuk prekën. Kur faqja hostohet (GitHub Pages), <span class="mono">./vendor/supabase-2.45.0.js</span> dhe <span class="mono">./autopilot.supabase.json</span> lexohen nga i njëjti repository — asnjë URL absolute, asnjë CDN i detyrueshëm.</p></div>`;
}
function sbWire() {
  const on = (id, fn) => { const b = document.getElementById(id); if (b) b.onclick = () => fn().catch(e => toast('Supabase: ' + (e && e.message || e))) };
  on('btnSbLoad', async () => { const r = await sbLoad(); toast('U morën ' + Object.keys(r.rows || {}).map(k => k + '=' + r.rows[k]).join(' · ') || 'asnjë tabelë'); render() });
  on('btnSbCis', async () => { const j = await sbCall('sync-cis', { scope: 'last_30d', company_id: S.companyId === 'all' ? null : S.companyId, autonomy: S.autonomy }); toast('CIS: ' + (j.inserted || 0) + ' të reja · ' + (j.updated || 0) + ' të përditësuara · ' + (j.review || 0) + ' në review'); if (sbOn('documents')) { await sbLoad(); render() } });
  on('btnSbTest', async () => {
    openModal(`<h3>Testi i identitetit (2 përdorues)</h3><ol class="muted" style="padding-left:18px;line-height:1.8">
      <li>Krijo dy përdorues në Auth (Dashboard) dhe shto rreshta në <span class="mono">memberships</span>: njëri vetëm <span class="mono">c1</span>, tjetri <span class="mono">c2</span>.</li>
      <li>Me secilin, ekzekuto: <span class="mono">select count(*) from v_rpt_items;</span> → numrat duhet të jenë të ndryshëm.</li>
      <li>Provo shkrimin jashtë rol-it: <span class="mono">insert into documents(company_id,kind,source,status,issue_date,total_wo_vat,total) values (…)</span> me <span class="mono">kasier</span> → duhet 42501.</li>
      <li>Provo Storage: ngarko një foto te <span class="mono">docs/&lt;c2&gt;/</span> me përdoruesin e <span class="mono">c1</span> → duhet refuzuar (0008).</li></ol>`);
  });
  const sv = document.getElementById('btnSbSave');
  if (sv) sv.onclick = () => {
    try {
      const j = JSON.parse(document.getElementById('sbCfgTxt').value || '{}');
      sbSet(j); toast('U ruajt: ' + sbStatus().ready.length + ' tabela nga Supabase'); render();
    } catch (e) { toast('Konfigurim i pavlefshëm: ' + (e && e.message || e)) }
  };
  on('btnSbIn', async () => {
    const e = document.getElementById('sbEmail'), p = document.getElementById('sbPass');
    if (!e || !String(e.value || '').trim()) { toast('Shkruaj email-in e punës'); return }
    const r = await sbSignIn(e && e.value, p && p.value);
    const n = Object.keys(r.rows || {});
    toast('U hyr si ' + ((r.user && r.user.email) || '?') + (n.length ? ' · ' + n.map(k => k + '=' + r.rows[k]).join(' · ') : ' · 0 rreshta (kontrollo memberships/RLS)'));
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

