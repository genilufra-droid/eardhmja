import pathlib, sys
P = pathlib.Path('/home/user/index.html')
h = P.read_text(encoding='utf-8')
n0 = len(h)
def sub(needle, repl, label):
    global h
    c = h.count(needle)
    if c != 1:
        print('✗ %s: ndodhet %d herë (duhej 1)' % (label, c)); sys.exit(1)
    h = h.replace(needle, repl, 1)
    print('✓ %s' % label)

# ───────────────────────────── P1: motorri i sinkronizimit ─────────────────────────────
A = r'''
/* ── motorri i sinkronizimit: ç'do ndryshim lokal shkon në cloud, dhe tab-at e tjerë rifreskohen
   `save()` thërret sbTouch(); pas 500 ms krahasohet nënshkrimi i ç'do dokumenti me atë që u dërgua
   herën e fundit — vetëm ndryshimet radhiten. Shkrimi bëhet nga `put_document` (migrimi 0013):
   dokument + artikuj + `audit_log` në një transaksion, me kontroll konflikti tek `updated_at`.
   Pas shkrimit, faqja dërgon një *jehonë* në kanalin kohë-real; tab-at e tjerë e marrin si sinjal
   për të rifreskuar tabelën — kjo mbyll hendekun e tabelave që Realtime s'u dërgon atyre qytetare. */
const SB_SYNC_DEB = 500;
const SB_UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SB_TAB = String((window.__sbTab || (window.__sbTab = Math.random().toString(36).slice(2, 8))));
const SB_SYNC = { q: new Map(), sig: new Map(), t: 0, sent: 0, echo: 0, errs: [], conflicts: [], last: null, scan: 0, primed: false };
function sbSigOf(o) {
  let h = 2166136261; const s = JSON.stringify(o || {});
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) }
  return h | 0;
}
/** dokumenti i app-it → `p_doc` i `put_document` (emrat sipas migrimit 0013) */
function sbDocRow(d) {
  const cid = SB_UUID_RE.test(String(d._cid || '')) ? String(d._cid) : (SB_UUID_RE.test(String(d.id || '')) ? String(d.id) : null);
  return {
    id: cid, company_id: d.company_id, activity_id: d.activity_id || null, warehouse_id: d.warehouse_id || null,
    kind: d.kind || 'sale', source: d.source || 'manual', status: d.status || 'review',
    inv_num: String(d.inv_num || ''), date: d.date || TODAY,
    counterparty_name: (d.counterparty && d.counterparty.name) || '—',
    counterparty_nipt: (d.counterparty && d.counterparty.nipt) || null,
    total_wo_vat: +d.total_wo_vat || 0, vat: +d.vat || 0, total: +d.total || 0,
    currency_code: d.currency || d.currency_code || 'ALL', ex_rate: +d.ex_rate || 1,
    fic: d.fic || null, iic: d.iic || null, type_of_inv: d.type_of_inv || null,
    intercompany: !!d.intercompany, confidence: d.confidence == null ? 1 : +d.confidence,
    note: d.note || d.description || null, paid: !!d.paid, paid_at: d.paid_at || null,
    pay_deadline: d.pay_deadline || null, pay_state: d.pay_state || 'ok',
    fiscal_state: d.fiscal_state || 'none', fiscal_attempts: d.fiscal_attempts | 0,
    fiscal_error: d.fiscal_error || null, fiscal_at: d.fiscal_at || null,
    corr_of: SB_UUID_RE.test(String(d.corr_of || '')) ? d.corr_of : null,
    corr_type: d.corr_type || null,
    merged_into: SB_UUID_RE.test(String(d.merged_into || '')) ? d.merged_into : null,
    replace_items: true,
    items: (d.items || []).slice(0, 200).map(i => ({ name: String(i.name || 'pa emër').slice(0, 200), qty: +i.qty || 0, unit_price: +i.unit_price || 0, line_total: +i.line_total || 0 })),
  };
}
function sbTouch() {
  try {
    if (!sbCfg() || !sbOn('documents') || !window.__sbMe) return;
    if (!SB_SYNC.t) SB_SYNC.t = setTimeout(() => { SB_SYNC.t = 0; sbSyncScan() }, SB_SYNC_DEB);
  } catch (e) { }
}
function sbSyncScan() {
  if (!sbOn('documents') || !window.__sbMe) return 0;
  SB_SYNC.scan++;
  let n = 0;
  for (const d of S.docs) {
    let row; try { row = sbDocRow(d) } catch (e) { continue }
    const k = 'documents|' + (row.id || d.id);
    const sg = sbSigOf(row);
    if (SB_SYNC.sig.get(k) === sg) continue;
    SB_SYNC.q.set(k, { table: 'documents', key: d.id, row, ua: d._ua || null }); n++;
  }
  if (n) sbSyncFlush();
  return n;
}
/** pas leximit nga cloud-i: nënshkrimiet fillojnë nga gjendja e bazës (pa shkrim të kotë) */
function sbSyncPrime() {
  SB_SYNC.sig.clear(); SB_SYNC.q.clear();
  if (!sbOn('documents')) { SB_SYNC.primed = false; return 0 }
  let n = 0;
  for (const d of S.docs) { try { const row = sbDocRow(d); SB_SYNC.sig.set('documents|' + (row.id || d.id), sbSigOf(row)); n++ } catch (e) { } }
  SB_SYNC.primed = true;
  return n;
}
async function sbSyncFlush() {
  const items = Array.from(SB_SYNC.q.entries());
  SB_SYNC.q.clear();
  if (!items.length) return 0;
  let cl; try { cl = await sbCli() } catch (e) { return 0 }
  for (const [k, e] of items) {
    try {
      const r = await cl.rpc('put_document', { p_doc: e.row, p_if_updated_at: e.ua || null });
      if (r && r.error) throw new Error(String(r.error.message || r.error).slice(0, 140));
      const o = (r && r.data) || {};
      const d = S.docs.find(x => x.id === e.key);
      if (o.conflict) {
        SB_SYNC.sig.set(k, sbSigOf(e.row));                    // ndalon lakun e pafundëm
        if (d) d._conflict = (o.remote && o.remote.updated_at) || new Date().toISOString();
        SB_SYNC.conflicts.push({ key: e.key, nr: e.row.inv_num, at: new Date().toISOString(), remote: o.remote && o.remote.updated_at });
        try { toast('⚠ Konflikt te ' + esc(e.row.inv_num) + ': dikush tjetër redaktoi më parë. Rifreskoj nga cloud-i…') } catch (x) { }
        try { await sbLoad(['documents']) } catch (x) { }
        try { render() } catch (x) { }
        continue;
      }
      if (d) {
        if (o.id) d._cid = o.id;
        d._ua = o.updated_at || null; d._conflict = null;
        if (o.sum_fixed) d.note = (d.note ? d.note + ' · ' : '') + 'totali u rregullua nga aritmetika e TVSH-së';
      }
      SB_SYNC.sig.set(k, sbSigOf(e.row));
      SB_SYNC.sent++;
      SB_SYNC.last = { at: new Date().toISOString(), key: e.key, nr: e.row.inv_num, id: o.id || null, items: o.items, total: o.total, created: !e.row.id };
      sbEcho('documents', o.id || e.key);
    } catch (err) {
      const why = String((err && err.message) || err).slice(0, 140);
      SB_SYNC.errs.push(why); if (SB_SYNC.errs.length > 8) SB_SYNC.errs.shift();
      try { toast('Cloud: ' + why) } catch (x) { }
    }
  }
  return items.length;
}
/** jehona: u thotë tab-at e tjerë (edhe atyre që s'deojnë ndryshimet e tabelës) ç'të rifreskojnë */
function sbEcho(table, id) {
  const R = sbRtState();
  SB_SYNC.echo++;
  window.__sbEcho = { table: String(table), id: String(id == null ? '' : id).slice(0, 8), at: Date.now() };
  for (const ch of (R.channels || [])) {
    try { if (ch && ch.send) ch.send({ type: 'broadcast', event: 'db', payload: { table: String(table), id: String(id == null ? '' : id), tab: SB_TAB, by: (window.__sbMe && window.__sbMe.email) || '?', at: Date.now() } }) } catch (e) { }
  }
}
/** para mbylljes së skedës: dërgo atë që radhitet, me keepalive (PostgREST RPC, pa SDK) */
function sbSyncFlushKeepalive() {
  try {
    const c = sbCfg();
    if (!c || !SB_SYNC.q.size) return 0;
    const tok = window.__sbToken || null;
    if (!tok) return 0;
    let n = 0;
    for (const [k, e] of SB_SYNC.q) {
      if (n >= 3) break;
      SB_SYNC.q.delete(k);
      try {
        fetch(c.url + '/rest/v1/rpc/put_document', {
          method: 'POST', keepalive: true, headers: { 'content-type': 'application/json', apikey: c.anonKey, authorization: 'Bearer ' + tok, prefer: 'return=representation' },
          body: JSON.stringify({ p_doc: e.row, p_if_updated_at: e.ua || null }),
        }).catch(() => { });
        n++;
      } catch (e2) { }
    }
    return n;
  } catch (e) { return 0 }
}
if (typeof window !== 'undefined' && !window.__sbNetWired && window.addEventListener) {
  window.__sbNetWired = 1;
  window.addEventListener('online', () => { try { toast('Rrjeti u kthye · rifreskoj nga cloud'); sbSyncScan(); sbLoad() } catch (e) { } });
  window.addEventListener('offline', () => { try { toast('Pa rrjet · ndryshimet mbeten në këtë pajisje derisa të kthehet lidhja') } catch (e) { } });
  window.addEventListener('beforeunload', () => { try { sbSyncFlushKeepalive() } catch (e) { } });
  if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('visibilitychange', () => { try { if (document.visibilityState === 'hidden') sbSyncFlushKeepalive(); else sbTouch() } catch (e) { } });
}

/* ── vetë-shërbimi: regjistrim, onboarding, ftesa (pa dashboard, pa sekret) ─────────
   `signUp` krijon llogarinë te GoTrue; `enroll_org` (0013, security definer) krijon
   kompaninë + anëtaresinë owner + profilin. `accept_invite` i bashkon punonjësit.
   `demo_inbox` lejon që kodi i rikthimit të shihet brenda faqes kur s'ka SMTP — vetëm
   për email-at që përdoruesi vetë i regjistron, prandaj nuk u hap çelës të tjerësh. */
async function sbSignUp(email, pass, display) {
  const c = sbCfg();
  if (!c) return { state: 'off' };
  const cl = await sbCli();
  if (!cl.auth || !cl.auth.signUp) return { state: 'noclient' };
  const r = await cl.auth.signUp({ email: String(email == null ? '' : email).trim().toLowerCase(), password: String(pass == null ? '' : pass), options: { data: { display_name: String(display == null ? '' : display).trim().slice(0, 60) } } });
  if (r.error) {
    const m = String(r.error.message || '');
    if (/already|registered|exists/i.test(m)) return { state: 'exists', detail: m.slice(0, 90) };
    if (/password|weak|short|confirm/i.test(m)) return { state: 'weak', detail: m.slice(0, 90) };
    return { state: 'net', detail: m.slice(0, 90) };
  }
  const u = r.data && r.data.user;
  const needMail = !!(u && !u.email_confirmed_at && !r.data.session);
  window.__sbMe = u ? { email: u.email, id: u.id } : window.__sbMe;
  return { state: needMail ? 'confirm' : 'ok', email: (u && u.email) || '', uid: (u && u.id) || null };
}
async function sbDemoInboxAdd(email) {
  const c = sbCfg(); if (!c) return { ok: false, reason: 'pa konfigurim' };
  try {
    const cl = await sbCli();
    const r = await cl.from('demo_inbox').insert({ email: String(email || '').trim().toLowerCase(), added_by: (window.__sbMe && window.__sbMe.id) || null, note: 'kërkesë nga përdoruesi' });
    if (r && r.error) throw new Error(String(r.error.message || '').slice(0, 100));
    return { ok: true };
  } catch (e) { return { ok: false, reason: String((e && e.message) || e).slice(0, 120) } }
}
async function sbEnrollOrg(f) {
  const c = sbCfg(); if (!c) return { state: 'off' };
  const cl = await sbCli();
  const r = await cl.rpc('enroll_org', {
    p_company: String(f.company || '').trim(), p_nipt: String(f.nipt || '').trim(),
    p_activity: String(f.activity || '').trim() || null, p_display: String(f.display || '').trim() || null,
    p_municipality: String(f.municipality || '').trim() || null, p_phone: String(f.phone || '').trim() || null,
    p_email: String(f.email || '').trim() || null,
  });
  if (r && r.error) return { state: 'error', detail: String(r.error.message || r.error).slice(0, 160) };
  const o = (r && r.data) || {};
  if (!o.ok) return { state: 'error', detail: 's'u pranua kërkesa' };
  try { const s = await cl.auth.getSession(); window.__sbToken = s && s.data && s.data.session ? s.data.session.access_token : null } catch (e) { }
  try { await sbLoad() } catch (e) { }
  try { sbRtStart() } catch (e) { }
  try { if (typeof render === 'function') render() } catch (e) { }
  return { state: 'ok', org: o.company, company_id: o.company_id };
}
async function sbJoinByCode(code) {
  const c = sbCfg(); if (!c) return { state: 'off' };
  const cl = await sbCli();
  const r = await cl.rpc('accept_invite', { p_code: String(code || '').trim().toUpperCase() });
  if (r && r.error) return { state: 'error', detail: String(r.error.message || r.error).slice(0, 160) };
  const o = (r && r.data) || {};
  if (!o.ok) return { state: 'error', detail: 's'u pranua kërkesa' };
  try { const s = await cl.auth.getSession(); window.__sbToken = s && s.data && s.data.session ? s.data.session.access_token : null } catch (e) { }
  try { await sbLoad() } catch (e) { }
  try { sbRtStart() } catch (e) { }
  try { if (typeof render === 'function') render() } catch (e) { }
  return { state: 'ok', role: o.role, already: !!o.already };
}
function sbInviteCode() {
  const al = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const rnd = (n) => {
    const a = new Uint32Array(n);
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) crypto.getRandomValues(a);
    else for (let i = 0; i < n; i++) a[i] = Math.floor(Math.random() * 4294967295);
    return Array.from(a).map(x => al[x % al.length]).join('');
  };
  return 'AP-' + rnd(4) + '-' + rnd(4);
}
async function sbNewInvite(role, companyId) {
  const c = sbCfg(); if (!c) return { state: 'off' };
  const cid = companyId || (S.companyId !== 'all' ? S.companyId : null) || ((S.memberships || [])[0] || {}).company_id;
  if (!cid) return { state: 'nocompany', detail: 'zgjidh një kompani në ndërrues' };
  const code = sbInviteCode();
  try {
    const cl = await sbCli();
    const r = await cl.from('org_invites').insert({ code, company_id: cid, role: role || 'accountant', created_by: (window.__sbMe && window.__sbMe.id) || null, expires_at: new Date(Date.now() + 7 * 864e5).toISOString(), note: 'krijuar nga faqja' }).select('code,role,uses,max_uses');
    if (r && r.error) throw new Error(String(r.error.message || '').slice(0, 120));
    const row = (r && r.data && r.data[0]) || { code, role: role || 'accountant' };
    try { sbEcho('org_invites', row.code) } catch (e) { }
    return { state: 'ok', code: row.code, role: row.role };
  } catch (e) { return { state: 'error', detail: String((e && e.message) || e).slice(0, 140) } }
}
async function sbMyInvites() {
  const c = sbCfg(); if (!c) return [];
  try {
    const cl = await sbCli();
    const r = await cl.from('org_invites').select('code,role,uses,max_uses,created_at,expires_at').order('created_at', { ascending: false }).limit(12);
    if (r && r.error) throw new Error(String(r.error.message || '').slice(0, 100));
    return (r && r.data) || [];
  } catch (e) { return [] }
}
async function sbEnrollStatus() {
  const c = sbCfg(); if (!c) return null;
  try { const cl = await sbCli(); const r = await cl.rpc('enroll_status'); return (r && r.data) || null } catch (e) { return null }
}
'''
sub("window.__sbCashDay = (companyId, day) => sbCashDay(companyId, day);\nwindow.__sbMapDoc = sbMapDoc;",
    "window.__sbCashDay = (companyId, day) => sbCashDay(companyId, day);\nwindow.__sbMapDoc = sbMapDoc;" + A, 'P1 motorri i sinkronizimit + vetë-shërbimi')

# ── P2: save() → sbTouch()
sub("function save(){try{localStorage.setItem(LS_KEY,JSON.stringify(S))}catch(e){}}",
    "function save(){try{localStorage.setItem(LS_KEY,JSON.stringify(S))}catch(e){}try{sbTouch()}catch(e){}}", 'P2 save() → sbTouch()')

# ── P3: sbLoad → priming
sub("""  S.remote = { at: new Date().toISOString(), rows: out.rows, user: out.user };
  save();""",
    """  S.remote = { at: new Date().toISOString(), rows: out.rows, user: out.user };
  try { sbSyncPrime() } catch (e) { }        // nënshkrimiet fillojnë nga gjendja e bazës
  save();""", 'P3 sbLoad → sbSyncPrime')

# ── P15: documents select + map → updated_at (bazë për konfliktin)
sub("'id,company_id,activity_id,warehouse_id,kind,source,status,counterparty_id,inv_num,issue_date,total_wo_vat,vat,total,currency_code,ex_rate,fic,iic,type_of_inv",
    "'id,company_id,activity_id,warehouse_id,kind,source,status,counterparty_id,inv_num,issue_date,total_wo_vat,vat,total,currency_code,ex_rate,fic,iic,type_of_inv,updated_at",
    'P15 select i documents += updated_at')

# ── P4: sbRtEvent → injoro jehonën e vet
sub("""function sbRtEvent(cid, table, p) {
  const R = sbRtState(), rec = (p && (p.new || p.old)) || {};""",
    """function sbRtEvent(cid, table, p) {
  const R = sbRtState(), rec = (p && (p.new || p.old)) || {};
  // ndryshimi e ka burimin te kjo skedë (radha e SB_SYNC): rreshti është tashmë optimistik
  const ec = window.__sbEcho;
  if (ec && ec.table === table && Date.now() - ec.at < 4000 && (!ec.id || String(rec.id || '').slice(0, 8) === ec.id)) return 'self';""",
    'P4 sbRtEvent → injoro jehonën')

# ── P5: sbRtStart → broadcast + presence me kyç për skedë
sub("""function sbRtState() { return window.__sbRt || (window.__sbRt = SB_RT_INIT()); }""",
    """function sbRtState() { return window.__sbRt || (window.__sbRt = SB_RT_INIT()); }
/** ndryshim nga një skedë tjetër (edhe për tabela që Realtime s'i dërgon) → rifresko */
function sbRtPeer(cid, p) {
  const R = sbRtState();
  if (!p || !p.table || p.tab === SB_TAB) return 'ignored';
  if (!sbOn(p.table)) return 'ignored';
  R.peers = R.peers || [];
  R.lastPeer = { at: new Date().toISOString(), table: p.table, by: p.by || '?', tab: p.tab };
  R.peerHits = (R.peerHits || 0) + 1;
  if (R.timer) clearTimeout(R.timer);
  R.timer = setTimeout(() => {
    R.timer = 0;
    return Promise.resolve(sbLoad([p.table])).then(() => { R.applied = (R.applied || 0) + 1; try { render() } catch (e) { } }).catch(() => { });
  }, SB_RT_DEBOUNCE);
  return 'peer-queued';
}""", 'P5 sbRtPeer')

sub("""    const ch = cl.channel(sbRtTopic(cid), { config: { private: true, broadcast: { ack: true, self: false }, presence: { key: me } } });""",
    """    const ch = cl.channel(sbRtTopic(cid), { config: { private: true, broadcast: { ack: false, self: false }, presence: { key: SB_TAB } } });""",
    'P5a kanali: presence key = skeda, broadcast pa ack')

sub("""    if (ch.on) ch.on('presence', { event: 'sync' }, () => { try { const st = ch.presenceState ? ch.presenceState() : {}; R.peers = Object.keys(st).map(k => (st[k][0] || {}).email || k) } cat""",
    """    if (ch.on) ch.on('broadcast', { event: 'db' }, (m) => { try { sbRtPeer(cid, (m && m.payload) || null) } catch (e) { } });
    if (ch.on) ch.on('presence', { event: 'sync' }, () => { try { const st = ch.presenceState ? ch.presenceState() : {}; R.peers = Object.keys(st).filter(k => k !== SB_TAB).map(k => (st[k][0] || {}).email || k) } cat""",
    'P5b handler-i i broadcast-it')

sub("""      if (status === 'SUBSCRIBED') { try { if (ch.track) ch.track({ email: me, company: cid, at: Date.now() }) } catch (e) { } }""",
    """      if (status === 'SUBSCRIBED') { try { if (ch.track) ch.track({ email: me, tab: SB_TAB, view: (S && S.view) || 'dash', company: cid, at: Date.now() }) } catch (e) { } }""",
    'P5c track me tab/view')

# ── P7: SB_RT_INIT → fusha të reja
sub("""const SB_RT_INIT = () => ({ channels: [], companies: [], peers: [], dirty: 0, last: null, errs: [], timer: 0, watch: 0 });""",
    """const SB_RT_INIT = () => ({ channels: [], companies: [], peers: [], dirty: 0, last: null, lastPeer: null, peerHits: 0, applied: 0, errs: [], timer: 0, watch: 0 });""",
    'P7 SB_RT_INIT += peerHits/applied')

# ── sbStatus: + sync
sub("""    me: window.__sbMe || null, web: sbIsWeb(), boot: window.__sbBootInfo || null, realtime: sbRtStatus(), scope: SB_SCOPE, auto: Object.keys(SB_AUTO_MAP),""",
    """    me: window.__sbMe || null, web: sbIsWeb(), boot: window.__sbBootInfo || null, realtime: sbRtStatus(), scope: SB_SCOPE, auto: Object.keys(SB_AUTO_MAP),
    sync: { queued: SB_SYNC.q.size, sent: SB_SYNC.sent, echo: SB_SYNC.echo, scans: SB_SYNC.scan, primed: SB_SYNC.primed, conflicts: SB_SYNC.conflicts.length, last: SB_SYNC.last, errs: SB_SYNC.errs.slice(-3), tab: SB_TAB, online: (typeof navigator === 'undefined') ? null : !!navigator.onLine },""",
    'P8 sbStatus += sync')

# ── P9: mbaj tokenin për keepalive + badge me tab-at
sub("""async function sbSignIn(email, pass) {
  const cli = await sbCli();""",
    """async function sbSignIn(email, pass) {
  const cli = await sbCli();
  try { const t = await cli.auth.getSession(); window.__sbToken = t && t.data && t.data.session ? t.data.session.access_token : null } catch (e) { }""",
    'P9 sbSignIn mban tokenin (pa e ruajtur gjatë)')

sub("""function sbLiveBadge() {
  const st = sbStatus().realtime || { channels: 0, peers: 0 };
  const on = st.channels > 0;
  return '<span id="sbLive" class="' + (on ? '' : 'off') + '"><i></i>' + (on ? ('live · ' + (st.peers || 1) + ' brenda') : 'pa lidhje') + '</span>';
}""",
    """function sbLiveBadge() {
  const s0 = sbStatus(), st = s0.realtime || { channels: 0, peers: 0 }, sy = s0.sync || {};
  const on = st.channels > 0;
  const q = sy.queued ? ' · ' + sy.queued + ' në radhë' : '';
  const pe = (st.peers || 0) ? ' · ' + ((st.peers || 0) + 1) + ' skeda' : '';
  return '<span id="sbLive" class="' + (on ? '' : 'off') + '"><i></i>' + (on ? ('live' + pe + q) : 'pa lidhje') + '</span>';
}""", 'P10 badge: skeda + radhë')
P.write_text(h, encoding='utf-8')
print('— shkruar: %d → %d kark (+%d)' % (n0, len(h), len(h) - n0))
