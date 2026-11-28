/* ════ 11. §18 — SHTRESA SUPABASE (migrime + Edge Function + hidratare e mbrojtur) ════ */
/* Filozofia e testeve: (a) shtresa duhet të jetë INERTE pa konfigurim (sjellje e njëjtë
   offline si para saj); (b) hartimi rresht→S.* të jetë i saktë, sepse aty hyjnë të dhënat
   reale; (c) artefaktet SQL/TS verifikohen me mjetet e vetë projektit (validuesi statik,
   gramatika reale e Postgres, tsc) — jo me supozime.                                       */
import { execFileSync } from 'node:child_process';
const sbHtml = () => fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const sbRead = (p) => { try { return fs.readFileSync(path.join(root, p), 'utf8') } catch { return '' } };
const sbSnap = () => ({ docs: M.S.docs, receipts: M.S.receipts, moves: M.S.moves, articles: M.S.articles, camp: M.S.camp, audit: M.S.audit, batches: M.S.batches, remote: M.S.remote, memberships: M.S.memberships, role: M.S.role, companyId: M.S.companyId, activityId: M.S.activityId,
    filter: Object.assign({}, M.inboxFilter), adv: M.S.adv && M.S.adv.docs ? JSON.parse(JSON.stringify(M.S.adv.docs)) : null });
const sbRestore = (o) => { for (const k in o) M.S[k] = o[k]; M.save(); };

const SB_ROW = {
  id: '7c9e6679-7425-40de-944b-e07fc1f90ae7', company_id: 'c1', activity_id: 'a1', warehouse_id: 'w1',
  kind: 'purchase', source: 'cis', status: 'posted', counterparty_id: 'p1', inv_num: '991/2026',
  issue_date: '2026-10-05T00:00:00+00:00', total_wo_vat: '1000.0000', vat: '200.0000', total: '1200.0000',
  currency_code: 'ALL', ex_rate: '1.000000', fic: '2fad4c2b-fe59-c3aa-d8ce-47eb1b41aafc', iic: 'ABC123',
  type_of_inv: 'H', intercompany: false, confidence: null, description: 'CIS: i synkronizuar',
  storage_path: null, sha256: null, is_paid: 't', paid_at: '2026-11-01', pay_deadline: '2026-11-04',
  created_at: '2026-10-05T09:12:00Z',
  document_items: [{ id: 1, name: 'Vaj luledielli 1L', qty: '4.000', unit_price: '250.0000', line_total: '1000.0000' }],
  counterparties: { name: 'Agro Export Fier sh.p.k.', nipt: 'Z29911501K' },
};
/** Klient stub: mjafton për të provuar hidrataren/shkrimin pa rrjet (paradigma e suitës) */
function sbStub(rows = {}) {
  const log = [];
  const mkQ = (table) => {
    const q = {
      select() { return q }, eq() { return q }, order() { return q }, limit() { return q },
      upsert(row, opt) { log.push({ table, kind: 'upsert', row, opt }); return Promise.resolve({ data: row, error: null }) },
      update(patch) { log.push({ table, kind: 'update', patch }); return q },
      then(res, rej) { log.push({ table, kind: 'select' }); return Promise.resolve({ data: rows[table] || [], error: null }).then(res, rej) },
    };
    return q;
  };
  return {
    cli: {
      from: (t) => mkQ(t),
      auth: {
        getUser: async () => ({ data: { user: { id: 'u1', email: 'kontabil@lala.al' } }, error: null }),
        getSession: async () => ({ data: { session: { access_token: 'JWT' } }, error: null }),
      },
      rpc: async () => ({ data: [], error: null }),
    }, log,
  };
}

await t('SB: pa konfigurim shtresa është krejtësisht inerte', () => {
  localStorage.removeItem('autopilot_sb');
  if (M.sbCfg() !== null) throw new Error('sbCfg duhet null');
  for (const tb of M.SB_TABLES) if (M.sbOn(tb)) throw new Error('sbOn(' + tb + ') duhet false');
  const st = M.sbStatus();
  if (st.configured || st.hydrated) throw new Error('status: ' + JSON.stringify(st));
  if (M.SB_TABLES.length < 12) throw new Error('SB_TABLES tepër i shkurtër');
  return 'ok: ' + M.SB_TABLES.length + ' tabela të njohura · 0 në cloud';
});
await t('SB: sbSet refuzon URL jo-Supabase dhe anonKey bosh', () => {
  const bad = [{ url: 'http://ref.supabase.co', anonKey: 'A' }, { url: 'https://evil.test', anonKey: 'A' }, { url: 'https://ref.supabase.co', anonKey: '' }];
  let n = 0;
  for (const b of bad) { try { M.sbSet(b); throw new Error('u pranua ' + JSON.stringify(b)) } catch (e) { if (/u pranua/.test(e.message)) throw e; n++ } }
  return 'ok: ' + n + ' konfigurime të pavlefshme refuzohen';
});
await t('SB: sbSet pranon konfigurim të saktë · sbOn aktivizon vetëm tabelat e lista', () => {
  const c = M.sbSet({ url: 'https://ref.supabase.co/', anonKey: 'ANON', ready: ['documents', 'tabelë_jo'] });
  if (!c || c.url !== 'https://ref.supabase.co') throw new Error('normalize: ' + JSON.stringify(c));
  if (c.ready.length !== 1 || c.ready[0] !== 'documents') throw new Error('ready: ' + JSON.stringify(c.ready));
  if (!M.sbOn('documents')) throw new Error('documents duhet true');
  if (M.sbOn('articles')) throw new Error('articles duhet false (mbetet lokale)');
  const st = M.sbStatus();
  if (!st.configured || st.local.length !== M.SB_TABLES.length - 1) throw new Error('status: ' + JSON.stringify(st));
  return 'ok: url u normalizua · ' + st.local.length + ' tabela mbeten lokale';
});
await t('SB: sbNum pranon formën shqipe, numerike dhe stringjet e Postgres', () => {
  const cases = [['1000.0000', 1000], ['1.234,56', 1234.56], ['1200,00', 1200], [42.5, 42.5], [null, 0], ['', 0], ['abc', 0], [NaN, 0], ['1 234,5', 1234.5]];
  for (const [inp, want] of cases) { const got = M.sbNum(inp); if (got !== want) throw new Error(JSON.stringify(inp) + ' → ' + got + ' ≠ ' + want) }
  return 'ok: ' + cases.length + ' raste (numeric(18,4) → numër i vërtetë)';
});
await t('SB: sbDay + sbBool për data/boole të PostgREST', () => {
  if (M.sbDay('2026-10-05T00:00:00+00:00') !== '2026-10-05') throw new Error('ISO');
  if (M.sbDay('2026-11-04') !== '2026-11-04') throw new Error('datë e pastër');
  if (M.sbDay(null) !== null || M.sbDay('') !== null) throw new Error('null');
  if (M.sbDay(new Date('2026-01-02T03:04:05Z').toISOString()) !== '2026-01-02') throw new Error('Date ISO');
  for (const t of ['t', 'true', 1, '1', true]) if (!M.sbBool(t)) throw new Error('sbBool(' + t + ')');
  for (const f of ['f', 'false', 0, '0', null, undefined]) if (M.sbBool(f)) throw new Error('sbBool(' + f + ') duhet false');
  return 'ok: 4 data + 10 boole';
});
await t('SB: sbMapDoc — harta e plotë e rreshtit Postgres në formën e app-it', () => {
  const d = M.sbMapDoc(SB_ROW);
  const want = { id: SB_ROW.id, kind: 'purchase', source: 'cis', status: 'posted', date: '2026-10-05', inv_num: '991/2026', total_wo_vat: 1000, vat: 200, total: 1200, paid: true, paid_at: '2026-11-01', pay_deadline: '2026-11-04', confidence: 1, note: 'CIS: i synkronizuar', company_id: 'c1', activity_id: 'a1', warehouse_id: 'w1' };
  for (const [k, v] of Object.entries(want)) if (d[k] !== v) throw new Error(k + ': ' + JSON.stringify(d[k]) + ' ≠ ' + JSON.stringify(v));
  if (d.counterparty.name !== 'Agro Export Fier sh.p.k.' || d.counterparty.nipt !== 'Z29911501K') throw new Error('palë: ' + JSON.stringify(d.counterparty));
  if (d.items.length !== 1 || d.items[0].qty !== 4 || d.items[0].line_total !== 1000) throw new Error('items: ' + JSON.stringify(d.items));
  if (d.fic !== SB_ROW.fic) throw new Error('fic u humb');
  if (Math.abs(d.total_wo_vat + d.vat - d.total) >= 1) throw new Error('check-i i skemës do refuzonte: ∑ ≠ totali');
  return 'ok: ' + Object.keys(want).length + ' fusha + 1 rresht + palë · ∑ ' + (d.total_wo_vat + d.vat) + ' = ' + d.total;
});
await t('SB: sbMapDoc kalon nga docNorm (operator/koha/qytet) — pamjet s’mbinë undefined', () => {
  const d = M.sbMapDoc(Object.assign({}, SB_ROW, { source: 'ocr', confidence: '0.810', is_paid: 'f', description: null }));
  for (const k of ['operator', 'time', 'hour', 'city', 'segment']) if (d[k] === undefined || d[k] === null || d[k] === '') throw new Error('mungon ' + k);
  if (d.confidence !== 0.81) throw new Error('confidence: ' + d.confidence);
  if (d.paid !== false) throw new Error('is_paid false u bë ' + d.paid);
  if (d.note !== null) throw new Error('description null u bë ' + d.note);
  return 'ok: ' + d.operator + ' · ' + d.time + ' · ' + d.city;
});
await t('SB: sbMapReceipt heq prefixin “Marrë nga:” nga shënimi', () => {
  const r = M.sbMapReceipt({ id: 'g1', company_id: 'c1', warehouse_id: 'w1', activity_id: 'a1', document_id: 'd1', received_at: '2026-09-08', match: 'diff', note: 'Marrë nga: Gazmend', counterparties: { name: 'Agro-Import Durrës sh.p.k.', nipt: 'L41220905B' }, goods_receipt_lines: [{ name: 'Vaj luledielli 1L', qty_received: '71.000', qty_invoiced: '70.000' }] });
  if (r.received_by !== 'Gazmend') throw new Error('received_by: ' + r.received_by);
  if (r.supplier.nipt !== 'L41220905B' || r.lines[0].qty_received !== 71) throw new Error(JSON.stringify(r));
  if (r.match !== 'diff' || r.date !== '2026-09-08') throw new Error('match/date: ' + r.match + ' ' + r.date);
  return 'ok: ' + r.lines.length + ' rresht · diferencë ' + (r.lines[0].qty_received - r.lines[0].qty_invoiced);
});
await t('SB: sbMapArticle preferon legacy_code (që lëvizjet të gjejnë master-in)', () => {
  const a = M.sbMapArticle({ id: 'au1', company_id: 'c1', name: 'Coca-Cola 1.5L (pako 6)', unit: 'pakë', category: 'Pije', std_cost: '520.0000', shelf_life_days: 221, barcode: null, legacy_code: 'ar1', reorder_qty: '8.000' });
  if (a.id !== 'ar1' || a.uuid !== 'au1') throw new Error(JSON.stringify(a));
  if (a.std !== 520 || a.shelf !== 221 || a.barcode !== '') throw new Error('numra: ' + a.std + '/' + a.shelf + '/' + a.barcode);
  const b = M.sbMapArticle({ id: 'au2', name: 'X', std_cost: 1, legacy_code: null });
  if (b.id !== 'au2') throw new Error('pa legacy_code duhet uuid');
  return 'ok: legacy ar1 + uuid i ruajtur';
});
await t('SB: sbMapMove mban 8 fushat që lexon v_rpt_stock', () => {
  const m = M.sbMapMove({ id: 41, company_id: 'c1', warehouse_id: 'w1', activity_id: 'a1', article_id: 'ar7', article_name: 'Vaj luledielli 1L', move: 'in', qty: '71.000', unit_cost: '185.0000', doc_id: 'd8', occurred_on: '2026-09-08' });
  if (m.move !== 'in' || m.qty !== 71 || m.unit_cost !== 185 || m.article_id !== 'ar7') throw new Error(JSON.stringify(m));
  if (m.occurred_on !== '2026-09-08' || m.doc_id !== 'd8') throw new Error('datë/doc: ' + m.occurred_on + ' ' + m.doc_id);
  return 'ok: lëvizje ' + m.move + ' ' + m.qty + ' × ' + m.unit_cost + ' L';
});
await t('SB: hidratare me klient stub — S.* mbushet nga baza', async () => {
  const snap = sbSnap();
  try {
    M.sbSet({ url: 'https://ref.supabase.co', anonKey: 'ANON', ready: ['documents', 'goods_receipts', 'articles', 'stock_movements', 'stock_batches', 'campaigns', 'audit_log'] });
    const { cli, log } = sbStub({ documents: [SB_ROW], memberships: [{ company_id: 'c1', role: 'accountant', activity_id: null, warehouse_id: null }] });
    globalThis.window.__sbClient = cli;
    const r = await M.sbLoad();
    if (!r.ok) throw new Error('ok false: ' + JSON.stringify(r));
    if (M.S.docs.length !== 1 || M.S.docs[0].inv_num !== '991/2026') throw new Error('docs: ' + M.S.docs.length);
    if (!M.S.remote || !M.S.remote.rows.documents) throw new Error('M.S.remote: ' + JSON.stringify(M.S.remote));
    if (!M.S.memberships || M.S.memberships[0].role !== 'accountant') throw new Error('memberships: ' + JSON.stringify(M.S.memberships));
    if (M.S.role !== 'accountant') throw new Error('S.role: ' + M.S.role);
    if (log.length < 7) throw new Error('lexime: ' + log.length);
    if (!r.user || r.user.email !== 'kontabil@lala.al') throw new Error('përdoruesi: ' + JSON.stringify(r.user));
    return 'ok: ' + log.length + ' lexime · ' + M.S.docs.length + ' dokument nën RLS · përdorues ' + r.user.email;
  } finally { globalThis.window.__sbClient = null; M.sbSet(null); sbRestore(snap) }
});
await t('SB: pas hidratare, engine-i ekzistues llogarit dhe shfaq (scopeDocs + sums + vInbox)', async () => {
  const snap = sbSnap();
  try {
    M.sbSet({ url: 'https://ref.supabase.co', anonKey: 'ANON', ready: ['documents'] });
    // filtrat e përdoruesit janë pjesë e gjendjes: pa i zero, shkrimi i bazës mbetet jashtë scope
    M.S.companyId = 'all'; M.S.activityId = 'all';
    // filtrat e listës janë gjendje e përbashkët: një kërkim i mbetur nga testet paraardhëse
    // do ta përjashtonte dokumentin → pastrohen (dhe kthehen në fund)
    M.inboxFilter.kind = 'all'; M.inboxFilter.source = 'all'; M.inboxFilter.q = '';
    if (!M.S.adv) M.S.adv = { docs: M.ADV0(), rep: M.ADV0() };
    M.S.adv.docs = M.ADV0();
    globalThis.window.__sbClient = sbStub({ documents: [SB_ROW] }).cli;
    await M.sbLoad(['documents']);
    const scoped = M.scopeDocs({ companyId: 'c1', activityId: 'all' });
    if (!scoped.some(d => d.inv_num === '991/2026')) throw new Error('dokumenti s’hyn në scope (' + scoped.length + ')');
    const sm = M.sums(scoped.filter(d => d.inv_num === '991/2026'));
    // forma e sums: bllogaritet vetëm status 'posted' → dokumenti ynë hyn i plotë
    if (sm.n !== 1 || Math.round(sm.purchases) !== 1000 || Math.round(sm.vat_in) !== 200) throw new Error('shumat: ' + JSON.stringify(sm));
    if (sm.expenses !== 0 || sm.sales !== 0) throw new Error('klassifikim: ' + JSON.stringify(sm));
    const rows = M.inboxRows();
    if (!rows.some(d => d.inv_num === '991/2026')) throw new Error('inboxRows (' + rows.length + ') pa dokumentin e bazës');
    // vCash filtruar sipas moshës (vetëm të papaguar) → provohet me listën e inbox-it
    const html = M.vInbox();
    if (!/991\/2026/.test(html)) throw new Error('vInbox s’e shfaq dokumentin nga baza');
    if (M.S.docs[0].total !== 1200) throw new Error('totali u humb: ' + M.S.docs[0].total);
    return 'ok: ' + scoped.length + ' dokumente në shtrim · blerje ' + sm.purchases + ' L · TVSH hyrëse ' + sm.vat_in + ' L · rresht në vInbox';
  } finally {
    globalThis.window.__sbClient = null; M.sbSet(null);
    M.inboxFilter.kind = snap.filter.kind; M.inboxFilter.source = snap.filter.source; M.inboxFilter.q = snap.filter.q;
    if (snap.adv && M.S.adv) M.S.adv.docs = snap.adv;
    sbRestore(snap)
  }
});
await t('SB: sbWrite bllokon tabelat që nuk janë në ready (migrim hap pas hapi)', async () => {
  M.sbSet(null);
  const r = await M.sbWrite('documents', { id: 'x' });
  if (r.ok !== false || !/ready/.test(r.reason)) throw new Error(JSON.stringify(r));
  return 'ok: ' + r.reason.slice(0, 64);
});
await t('SB: sbWrite bën upsert me onConflict id (rigjenerimi s’dyfishon)', async () => {
  const snap = sbSnap();
  try {
    M.sbSet({ url: 'https://ref.supabase.co', anonKey: 'ANON', ready: ['documents'] });
    const { cli, log } = sbStub({ documents: [] });
    globalThis.window.__sbClient = cli;
    const r = await M.sbWrite('documents', { id: 'd1', total: 5 });
    const up = log.find(x => x.kind === 'upsert');
    if (!r.ok || !up || !up.opt || up.opt.onConflict !== 'id') throw new Error(JSON.stringify(log));
    return 'ok: upsert documents · onConflict=id';
  } finally { globalThis.window.__sbClient = null; M.sbSet(null); sbRestore(snap) }
});
await t('SB: sbCall pa konfigurim nuk prek rrjetin', async () => {
  M.sbSet(null);
  let hits = 0;
  const old = globalThis.fetch;
  globalThis.fetch = () => { hits++; return Promise.reject(new Error('s’duhet thirrur')) };
  try {
    const r = await M.sbCall('sync-cis', {});
    if (r.ok !== false) throw new Error('duhet {ok:false}: ' + JSON.stringify(r));
    if (hits) throw new Error('fetch u thirr pa konfigurim');
    return 'ok: ' + r.reason;
  } finally { globalThis.fetch = old }
});
await t('SB: sbCall — POST te Edge Function me Bearer të sesionit + JSON', async () => {
  const snap = sbSnap();
  const seen = [];
  const old = globalThis.fetch;
  globalThis.fetch = (url, opt) => { seen.push({ url, opt }); return Promise.resolve({ ok: true, status: 200, json: async () => ({ inserted: 3, updated: 1, review: 2, errors: [] }) }) };
  try {
    M.sbSet({ url: 'https://ref.supabase.co', anonKey: 'ANON', ready: ['documents'] });
    globalThis.window.__sbClient = sbStub({}).cli;
    const j = await M.sbCall('sync-cis', { scope: 'last_30d', company_id: 'c1' });
    if (!j.ok || j.inserted !== 3) throw new Error('përgjigjja: ' + JSON.stringify(j));
    const s = seen[0];
    if (!/\/functions\/v1\/sync-cis$/.test(s.url)) throw new Error('url: ' + s.url);
    if (s.opt.method !== 'POST') throw new Error('method: ' + s.opt.method);
    if (s.opt.headers.authorization !== 'Bearer JWT') throw new Error('auth: ' + s.opt.headers.authorization);
    if (JSON.parse(s.opt.body).scope !== 'last_30d') throw new Error('trupi: ' + s.opt.body);
    return 'ok: ' + s.url + ' · Bearer nga sesioni · ' + s.opt.body.length + ' kark';
  } finally { globalThis.fetch = old; globalThis.window.__sbClient = null; M.sbSet(null); sbRestore(snap) }
});
await t('SB: sbCall refuzon emra funksionesh jashtë modelit (path traversal)', async () => {
  M.sbSet({ url: 'https://ref.supabase.co', anonKey: 'ANON', ready: ['documents'] });
  globalThis.window.__sbClient = sbStub({}).cli;
  try {
    for (const evil of ['../sql', 'a b', 'SYNC', '']) {
      let threw = false;
      try { await M.sbCall(evil, {}) } catch (e) { threw = /i pavlefshëm/.test(e.message) }
      if (!threw) throw new Error('u pranua: ' + JSON.stringify(evil));
    }
    return 'ok: 4 emra të dëmshëm ndalohen para fetch';
  } finally { globalThis.window.__sbClient = null; M.sbSet(null) }
});
await t('SB: kolonat e select-eve të shtresës ekzistojnë në skemë (kontrata SQL↔JS)', () => {
  const mig = ['0001_tables.sql', '0002_semantic.sql', '0006_rls_writes.sql', '0012_market_fiscal.sql'].map(f => sbRead('supabase/migrations/' + f)).join('\n');
  const colsBy = {};
  for (const m of mig.matchAll(/create table (?:if not exists )?([a-z_]+) \(/g)) {
    const tb = m[1];
    let i = m.index + m[0].length, d = 1, cur = '', parts = [];
    while (i < mig.length && d > 0) {
      const ch = mig[i];
      if (ch === "'") { const j = mig.indexOf("'", i + 1); cur += mig.slice(i, j + 1); i = j + 1; continue }
      if (ch === '-' && mig[i + 1] === '-') { const j = mig.indexOf('\n', i); i = j < 0 ? mig.length : j; continue }
      if (ch === '(') d++; else if (ch === ')') { d--; if (d === 0) break }
      if (ch === ',' && d === 1) { parts.push(cur); cur = ''; i++; continue }
      cur += ch; i++;
    }
    parts.push(cur);
    colsBy[tb] = new Set(parts.map(p => ((String(p).replace(/\s+/g, ' ').trim().match(/^([a-z_][a-z0-9_]*)/) || [])[1])).filter(Boolean));
  }
  // kolonat e shtuara me migrime (0012…) bëjnë pjesë në skemën e deploy-uar
  for (const m of mig.matchAll(/alter table (?:if exists )?(public\.)?([a-z_]+) add column (?:if not exists )?([a-z_][a-z0-9_]*)/g)) {
    const tb = m[2];
    if (!colsBy[tb]) colsBy[tb] = new Set();
    colsBy[tb].add(m[3]);
  }
  if (!colsBy.cash_days) throw new Error('tabela cash_days (0012) s’u foldua nga parseri');
  if (Object.keys(colsBy).length < 15) throw new Error('parseri gjeti ' + Object.keys(colsBy).length + ' tabela (priteshin ≥21)');
  const src = sbHtml();
  let n = 0; const miss = [];
  for (const m of src.matchAll(/sbQ\(cl,\s*'([a-z_]+)',\s*'([^']+)'/g)) {
    n++;
    const tb = m[1];
    const list = m[2].replace(/[a-z_]+\([^)]*\)/g, '').split(',').map(x => x.trim()).filter(x => x && x.indexOf('*') < 0);
    if (!colsBy[tb]) { miss.push(tb + ' (tabelë e panjohur)'); continue }
    for (const c of list) if (!colsBy[tb].has(c)) miss.push(tb + '.' + c);
  }
  if (n < 6) throw new Error('u gjetën vetëm ' + n + ' thirrje sbQ — parseri u prish');
  if (miss.length) throw new Error('kolona fantazmë: ' + Array.from(new Set(miss)).join(', '));
  return 'ok: ' + n + ' select-e · çdo kolonë ekziston (përveç rel(*) të fikuara)';
});
await t('SB: kartela e shtresës është te Migrimi, me butonat e vet', () => {
  const h = M.vMigrate();
  for (const need of ['Shtresa e të dhënave', 'btnSbLoad', 'btnSbCis', 'btnSbTest', 'btnSbSave', 'sbCfgTxt']) if (h.indexOf(need) < 0) throw new Error('mungon ' + need);
  if (/undefined|NaN|\[object Object\]/.test(h)) throw new Error('kartela ka ' + (h.match(/.{0,40}(undefined|NaN).{0,30}/) || [''])[0]);
  if (h.indexOf('lokale') < 0) throw new Error('pa tregimin e tabelave lokale');
  if (!/if\(S\.view==='migrate'\)sbWire\(\)/.test(sbHtml().replace(/\s+/g, ''))) throw new Error('sbWire s’lidhet nga render-i');
  return 'ok: 6 elemente + lidhja në render (vetëm pamja migrate)';
});
await t('SB: dera publike window.AutoPilot.supabase (kontrata e 13 metodave)', () => {
  const src = sbHtml();
  const i = src.indexOf('window.AutoPilot = Object.assign');
  if (i < 0) throw new Error('faqja s’e ekspozon window.AutoPilot');
  const blk = src.slice(i, src.indexOf('} });', i) + 4);
  const need = ['cfg:', 'set:', 'on:', 'load:', 'write:', 'call:', 'status:', 'snippets:', 'mapDoc:', 'mapReceipt:', 'mapMove:', 'mapArticle:', 'tables:', 'rt:'];
  const miss = need.filter(k => blk.indexOf(k) < 0);
  if (miss.length) throw new Error('mungon: ' + miss.join(' '));
  for (const k of need) {
    const sym = (blk.match(new RegExp(k + '\\s*([A-Za-z_][A-Za-z0-9_]*)')) || [])[1];
    if (!sym || typeof M[sym] !== 'function' && sym !== 'SB_TABLES' && sym !== '__sbRtApi') throw new Error(k.replace(':', '') + ' → ' + sym + ' (simbol i panjohur)');
  }
  // kontroll funksional kur globale është ende e virgjër (testet e fiskalit e zëvendësojnë window)
  const api = globalThis.window.AutoPilot && globalThis.window.AutoPilot.supabase;
  if (api && !api.load) throw new Error('derja ekziston por pa load');
  return 'ok: ' + need.length + ' metoda · çdo simbol ekziston në modul' + (api ? ' · globale e gjallë' : ' (window u rishkrua nga testi paraprak)');
});
await t('Migrime: numerim rreshtas unik, kokë + mbyllje për secilin (≥ 10 skedarë)', () => {
  const files = fs.readdirSync(path.join(root, 'supabase', 'migrations')).filter(f => f.endsWith('.sql')).sort();
  if (files.length < 10) throw new Error('më pak se 10 skedarë: ' + files.length);
  const nums = files.map(f => Number(f.split('_')[0]));
  if (nums.some((x, i) => x !== i + 1)) throw new Error('renditja: ' + nums.join(','));
  for (const f of files) {
    const s = sbRead('supabase/migrations/' + f);
    if (!new RegExp('^-- 0' + String(nums[files.indexOf(f)]).padStart(3, '0')).test(s)) throw new Error(f + ' pa kokë përkatëse');
    if (!s.trimEnd().endsWith(';')) throw new Error(f + ' mbaron pa ;');
  }
  return 'ok: ' + files[0] + ' … ' + files[files.length - 1];
});
await t('Migrime: çdo pamje filtër me is_member_of (pamja kalon RLS-në e tabelës)', () => {
  const s = sbRead('supabase/migrations/0007_views_member.sql');
  const chunks = s.split(/create or replace view/).slice(1);
  if (chunks.length < 8) throw new Error('pamje: ' + chunks.length);
  const bad = chunks.filter(c => !/is_member_of|is_service/.test(c.split(';')[0]));
  if (bad.length) throw new Error(bad.length + ' pamje pa filtër: ' + ((bad[0].match(/\s*([a-z_.]+)/) || [])[1] || '?'));
  if (!/revoke all on mv_activity_pnl_monthly/.test(s)) throw new Error('matview s’është mbyllur për klientët');
  if (!/grant select on mv_activity_pnl_monthly to service_role/.test(s)) throw new Error('wrapper-i pa grant për service_role');
  return 'ok: ' + chunks.length + ' pamje të gjitha me filtër anësie';
});
await t('Migrime: çdo tabelë e shkruar ka update/deletë ose është append-only me arsye', () => {
  const all = ['0004_rls.sql', '0006_rls_writes.sql'].map(f => sbRead('supabase/migrations/' + f)).join('\n');
  const c = (re) => (all.match(re) || []).length;
  const sel = c(/for select/g), ins = c(/for insert/g), up = c(/for update/g), del = c(/for delete/g);
  if (sel < 20 || ins < 10 || up < 5 || del < 2) throw new Error('politicë: select=' + sel + ' insert=' + ins + ' update=' + up + ' delete=' + del);
  // append-only = regjistrat s'ndryshojnë (gjurmë, sinkronizime, eksporte, lëvizje të mbyllura)
  const APPEND_ONLY = ['audit_log', 'sync_runs', 'extraction_runs', 'export_log', 'document_items', 'goods_receipt_lines', 'production_inputs', 'stock_movements', 'stock_batches', 'wa_messages'];
  const tables = Array.from(new Set((all.match(/on ([a-z_]+) for insert/g) || []).map(x => x.match(/on ([a-z_]+)/)[1])));
  const bad = [];
  for (const tb of tables) {
    const hasUpd = new RegExp('on ' + tb + ' for update').test(all) || new RegExp('on ' + tb + ' for all').test(all);
    const hasDel = new RegExp('on ' + tb + ' for delete').test(all) || new RegExp('on ' + tb + ' for all').test(all);
    if (!hasUpd && !hasDel && APPEND_ONLY.indexOf(tb) < 0) bad.push(tb);
  }
  if (bad.length) throw new Error('insert pa update/delete dhe pa arsye: ' + bad.join(', '));
  for (const tb of ['documents', 'articles', 'goods_receipts', 'stock_movements', 'campaigns']) {
    if (!new RegExp('on ' + tb + ' for (insert|all)\\b').test(all)) throw new Error(tb + ' pa politikë inserti');
  }
  if (!/with check/.test(all)) throw new Error('asnjë WITH CHECK → shkrimet pa kufi');
  if (!/for delete[\s\S]{0,160}array\['owner'\]/.test(all) && !/role = 'owner'/.test(all)) throw new Error('fshirjet pa kufizim owner');
  return 'ok: ' + sel + ' lexim · ' + ins + ' insert · ' + up + ' update · ' + del + ' delete · ' + tables.length + ' tabela me insert (' + APPEND_ONLY.length + ' append-only)';
});
await t('Migrime: rolet e shkrimit ndahen sipas fushës (magazinieri ≠ fatura)', () => {
  const h = sbRead('supabase/migrations/0005_auth_helpers.sql');
  const w6 = sbRead('supabase/migrations/0006_rls_writes.sql');
  for (const fn of ['writable_roles', 'stock_writable', 'marketing_writable', 'production_writable']) {
    if (!new RegExp('create or replace function public\\.' + fn).test(h)) throw new Error('mungon public.' + fn + '()');
  }
  if (!/public\.stock_writable\(\)/.test(w6)) throw new Error('stoku s’përdor stock_writable()');
  const docsIns = (w6.match(/create policy documents_insert[\s\S]{0,220}/) || [''])[0];
  if (!/writable_roles/.test(docsIns)) throw new Error('documents_insert pa writable_roles()');
  if (/stock_writable/.test(docsIns)) throw new Error('dokumentet i lejon magazinierin!');
  return 'ok: 4 bashkësi rolesh · documents pa magazinier';
});
await t('Migrime: Storage kufizon kompaninë e path-it (0008)', () => {
  const s = sbRead('supabase/migrations/0008_storage.sql');
  for (const need of ['insert into storage.buckets', "'docs'", 'storage_company_of(name)', 'for insert', 'for delete', '8388608', 'image/jpeg']) if (s.indexOf(need) < 0) throw new Error('mungon ' + need);
  if ((s.match(/create policy/g) || []).length < 4) throw new Error('më pak se 4 politika');
  if (!/array\['owner'\]/.test(s)) throw new Error('fshirja duhet vetëm owner');
  if (!/drop policy if exists/.test(s)) throw new Error('pa drop policy → rierdhja dështon (42712)');
  return 'ok: 4 politika · kufi 8 MiB · fshirje vetëm owner · idempotente';
});
await t('Migrime: ai_query është vetëm SELECT, INVOKER, me kufi rreshtash (0010)', () => {
  const s = sbRead('supabase/migrations/0010_assistant_sql.sql');
  for (const need of ['create or replace function public.ai_query', 'language plpgsql stable', 'Vetëm SELECT lejohet', 'position(' + "';'" + ' in v)', 'limit', 'row_to_json', "coalesce(r, '[]'::jsonb)"]) if (s.indexOf(need) < 0) throw new Error('mungon ' + need);
  if (/security definer/.test(s)) throw new Error('ai_query duhet SECURITY INVOKER që RLS të zbatohet');
  if (!/grant execute on function public\.ai_query/.test(s)) throw new Error('pa grant execute');
  if (/grant[^;]*to anon/.test(s)) throw new Error('anon ka execute te ai_query!');
  if (!/least\(coalesce\(p_limit/.test(s)) throw new Error('LIMIT pa kuvertë');
  return 'ok: SELECT-only · LIMIT i detyrueshëm · pa anon';
});
await t('Migrime: validuesi statik i projektit del me 0 gabime', () => {
  let out;
  try { out = execFileSync('python3', [path.join(root, 'supabase/tools/check_migrations.py')], { encoding: 'utf8', cwd: root }) }
  catch (e) { throw new Error('validuesi dështoi: ' + String(e.stdout || e.message).split('\n').filter(l => /✗/.test(l)).slice(0, 3).join(' | ')) }
  const m = /Pohime gjithsej: (\d+) \| gabime: (\d+)/.exec(out);
  if (!m) throw new Error('formati i raportit: ' + out.slice(-180));
  if (m[2] !== '0') throw new Error(m[2] + ' gabime: ' + out.split('\n').filter(l => /✗/.test(l)).slice(0, 3).join(' | '));
  if (Number(m[1]) < 150) throw new Error('pohime tepër pak: ' + m[1]);
  if (!/1:1/.test(out)) throw new Error('validuesi s’kontron më 1:1 me SQL_SCHEMA');
  return 'ok: ' + m[1] + ' pohime · 0 gabime · 1:1 me SQL_SCHEMA (7 FIX)';
});
await t('Migrime: gramatika reale e Postgres i pranon të gjithë skedarët + trupa PL/pgSQL', () => {
  let out = '';
  try { out = execFileSync('node', [path.join(root, '.build/pgparse.mjs')], { encoding: 'utf8', cwd: root }) }
  catch (e) { throw new Error('parser: ' + String(e.stdout || e.message).split('\n').filter(l => /✗/.test(l)).slice(0, 3).join(' | ')) }
  if (/PARALAJMËRIM/.test(out)) return 'kapërcyer: libpg-query s’është i instaluar (npm i libpg-query)';
  const m = /gabime: (\d+)/.exec(out);
  if (!m || m[1] !== '0') throw new Error(out.split('\n').filter(l => /✗/.test(l)).slice(0, 3).join(' | '));
  const n = Number((/Pohime të parsa: (\d+)/.exec(out) || [])[1] || 0);
  const b = Number((/trupa PL\/pgSQL: (\d+)/.exec(out) || [])[1] || 0);
  if (n < 150 || b < 5) throw new Error('pohime=' + n + ' trupa=' + b);
  return 'ok: ' + n + ' pohime + ' + b + ' trupa plpgsql të parsa';
});
await t('Seed: rreshtat përputhen me gjendjen reale të prototipit (pa kopjim manual)', () => {
  const s = sbRead('supabase/seed.sql');
  if (!s) throw new Error('supabase/seed.sql mungon');
  const marks = [...s.matchAll(/^insert into ([a-z_.]+) \(/gm)];
  // një tabelë mund të shkruhet në parti (60 rreshta për pohim) → numëro çdo parti
  const starts = marks.map((m, i) => ({ tb: m[1].split('.').pop(), a: m.index, b: i + 1 < marks.length ? marks[i + 1].index : s.length }));
  const count = (tb) => starts.filter(x => x.tb === tb).reduce((n, x) => n + (s.slice(x.a, x.b).match(/^ +\(/gm) || []).length, 0);
  if (starts.length < 30) throw new Error('pohime insert: ' + starts.length);
  const fresh = M.defaultState();   // generate() është deterministike → e njëjta numërim
  const want = { documents: fresh.docs.length, stock_movements: fresh.moves.length, campaigns: fresh.camp.length, goods_receipts: fresh.receipts.length, production_orders: fresh.prod.length, articles: fresh.articles.length * 2, audit_log: fresh.audit.length };
  for (const [tb, n] of Object.entries(want)) { const got = count(tb); if (got !== n) throw new Error(tb + ': ' + got + ' ≠ ' + n) }
  for (const need of ['begin;', 'commit;', 'refresh materialized view mv_activity_pnl_monthly', 'truncate table']) if (s.indexOf(need) < 0) throw new Error('mungon ' + need);
  if (/undefined|nullnull|'null'::/.test(s)) throw new Error('seed ka vlera të prishura');
  return 'ok: ' + Object.entries(want).map(([k, v]) => k + '=' + v).join(' · ');
});
await t('Seed: gjeneruesi e raporton të njëjtin numër (--check)', () => {
  let out = '';
  try { out = execFileSync('node', [path.join(root, '.build/mkseed.mjs'), '--check'], { encoding: 'utf8', cwd: root }) }
  catch (e) { throw new Error('mkseed --check: ' + String(e.stdout || e.message).slice(0, 200)) }
  const fresh = M.defaultState();
  if (out.indexOf('documents=' + fresh.docs.length) < 0) throw new Error(out.split('\n')[0].slice(0, 160));
  if (!/FIC→(uuid|NIVF): të gjitha/.test(out)) throw new Error(out.split('\n').slice(1).join(' | ').slice(0, 160));
  return 'ok: ' + out.split('\n')[0].slice(0, 92);
});
await t('Edge Function: tre derë me Deno.serve + CORS + klient admin', () => {
  for (const f of ['sync-cis', 'ocr-extract', 'assistant-sql']) {
    const s = sbRead('supabase/functions/' + f + '/index.ts');
    if (!s) throw new Error(f + ' mungon');
    for (const need of ['Deno.serve(', 'withCors(', '../_shared/config.ts']) if (s.indexOf(need) < 0) throw new Error(f + ': mungon ' + need);
    if (f !== 'assistant-sql' && s.indexOf('adminClient(') < 0) throw new Error(f + ' pa adminClient');
    if (f !== 'sync-cis' && s.indexOf('authorize(') < 0) throw new Error(f + ' pa authorize()');
  }
  return 'ok: 3 funksione';
});
await t('Edge Function: sync-cis → documents + sync_runs + audit_log (invariantja e gjurmës)', () => {
  const s = sbRead('supabase/functions/sync-cis/index.ts');
  for (const need of ["from('documents')", "from('document_items')", "from('sync_runs')", "from('audit_log')", 'cisAll(', 'normalizeCis(', 'dryRun', 'L0', "eq('fic',"]) if (s.indexOf(need) < 0) throw new Error('mungon ' + need);
  if (!/status: d\.review_reason \|\| !d\.fic \? 'review' : 'posted'/.test(s)) throw new Error('kushti i statusit ndryshoi pa u përditësuar testi');
  const ep = sbRead('supabase/functions/_shared/easypos.ts');
  if (!/if \(r\.rows\.length < perPage\) break/.test(ep) || !/maxPages/.test(ep)) throw new Error('pagëzimi pa kufi mund të vallojë');
  if (!/cis-invoices/.test(ep) || !/fiscalisation-service\/v1\/invoice\/pdf/.test(ep)) throw new Error('endpointet e easyPos ndryshuan');
  return 'ok: CIS → documents (review kur pa FIC) + gjurmë në audit_log';
});
await t('Edge Function: ocr-extract — sha256 idempotent, CIS lookup, prag besueshmërie', () => {
  const s = sbRead('supabase/functions/ocr-extract/index.ts');
  for (const need of ['sha256Hex(', "eq('sha256', hash)", 'findInCis(', 'OCR_MIN_CONFIDENCE', "from('extraction_runs')", 'duplicate_in_cis', 'body.force', 'totalsOk(', 'NIPT_OK']) if (s.indexOf(need) < 0) throw new Error('mungon ' + need);
  if (!/docs\\\/\[0-9a-f-]\{36\}/.test(s)) throw new Error('forma e path s’verifikohet');
  const v = sbRead('supabase/functions/_shared/vision.ts');
  for (const need of ['response_format', 'temperature: 0', 'parseModelJson', 'toFields', 'PROMPT_VERSION']) if (v.indexOf(need) < 0) throw new Error('vision.ts: mungon ' + need);
  const cl = sbRead('supabase/functions/_shared/cis-lookup.ts');
  if (!/strength/.test(cl) || !/normalizeNr/.test(cl)) throw new Error('cis-lookup pa renditje fuqie');
  return 'ok: cache sha256 + validim + autonomies (posted vetëm mbi prag)';
});
await t('Edge Function: assistant-sql — vetëm SELECT, listë e bardhë, ekzekutohet si përdorues', () => {
  const s = sbRead('supabase/functions/assistant-sql/index.ts');
  for (const need of ["rpc('ai_query'", 'userClient(jwt)', 'ALLOWED', 'Vetem SELECT', 'localPlan(', "from('audit_log')", 'schemaHint', 'information_schema']) if (s.indexOf(need) < 0) throw new Error('mungon ' + need);
  if (/adminClient\(\)\.from\('documents'\)/.test(s)) throw new Error('asistenti lexon dokumentet me service role → RLS kapërcehet');
  const n = (s.match(/one\(\//g) || []).length;
  if (n < 7) throw new Error('plane lokale: ' + n);
  if (!/v_supplier_aging/.test(s) || !/v_activity_pnl_monthly/.test(s)) throw new Error('planet lokale s’lexojnë pamjet');
  return 'ok: ' + n + ' plane lokale + validim para ekzekutimit';
});
await t('Edge Function: planet lokale — SQL parsues + kolona ekzistuese', () => {
  const s = sbRead('supabase/functions/assistant-sql/index.ts');
  // vetëm planet e PLANS (one(<regex>, `select …`, '<titull>')) — kërkesa e katalogut nuk është plan
  const plans = [...s.matchAll(/one\([^`]*?`(select[\s\S]*?)`/g)].map(m => m[1].replace(/\$\{[^}]*\}/g, ' and 1 = 1'));
  if (plans.length < 7) throw new Error('plane: ' + plans.length);
  const mig = sbRead('supabase/migrations/0002_semantic.sql') + sbRead('supabase/migrations/0007_views_member.sql');
  const cols = new Set((mig.match(/\bas ([a-z_]+)/g) || []).map(x => x.slice(3)));
  for (const c of ['vat_out', 'vat_in', 'days_overdue', 'open_amount', 'oldest_due', 'sales', 'purchases', 'expenses', 'spread', 'impressions', 'clicks']) if (!cols.has(c) && !sbRead('supabase/migrations/0001_tables.sql').includes(c)) throw new Error('kolonë e pamatur: ' + c);
  for (const p of plans) {
    if (!/\blimit\b/i.test(p)) throw new Error('pa LIMIT: ' + p.slice(0, 60));
    if (/;\s*$/.test(p)) throw new Error('pikëprerje në plan: ' + p.slice(0, 40));
    if (!/^select\b/i.test(p.trim())) throw new Error('jo SELECT: ' + p.slice(0, 40));
  }
  return 'ok: ' + plans.length + ' plane · LIMIT + SELECT + kolona reale';
});
await t('Edge Function: asnjë sekret i hardkoduar, vetëm Deno.env', () => {
  const dir = path.join(root, 'supabase/functions');
  const files = [];
  const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name.endsWith('.ts')) files.push(p) } };
  walk(dir);
  const bad = [];
  for (const f of files) {
    const s = fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    if (/Bearer [A-Za-z0-9._-]{20,}/.test(s)) bad.push(f.split('/').pop() + ': Bearer me vlerë');
    if (/(apikey|service_role_key|password)\s*[:=]\s*['"][^'"]{8,}['"]/i.test(s)) bad.push(f.split('/').pop() + ': sekret literal');
    if (/eyJ[A-Za-z0-9_-]{20,}/.test(s)) bad.push(f.split('/').pop() + ': JWT i hardkoduar');
  }
  if (bad.length) throw new Error(bad.join(' | '));
  const cfg = sbRead('supabase/functions/_shared/config.ts');
  if (!/Deno\.env\.get/.test(cfg)) throw new Error('config.ts pa Deno.env');
  if (!/CRON_SECRET/.test(cfg)) throw new Error('mungon CRON_SECRET për cron');
  return 'ok: ' + files.length + ' skedarë .ts pa sekrete';
});
await t('Edge Function: tipet kontrollohen me mjetet e projektit (deno ose tsc)', () => {
  let out = '';
  try { out = execFileSync('bash', [path.join(root, 'supabase/tools/typecheck.sh')], { encoding: 'utf8', cwd: root }) }
  catch (e) { throw new Error('typecheck: ' + String(e.stdout || e.message).split('\n').filter(l => /error TS|✗/.test(l)).slice(0, 3).join(' | ')) }
  if (/error TS/.test(out)) throw new Error(out.split('\n').filter(l => /error TS/.test(l)).slice(0, 3).join(' | '));
  if (/PARALAJMËRIM/.test(out)) return 'kapërcyer: asaj deno as tsc';
  if (!/OK:/.test(out)) throw new Error('formati: ' + out.slice(-160));
  return 'ok: ' + out.split('\n').slice(-1)[0].slice(0, 60);
});
await t('Config:.toml — tre funksione me verify_jwt, seed aktiv, _shared jo funksion', () => {
  const s = sbRead('supabase/config.toml');
  if (!s) throw new Error('config.toml mungon');
  for (const f of ['sync-cis', 'ocr-extract', 'assistant-sql']) if (!new RegExp('\\[functions\\.' + f + '\\][\\s\\S]{0,140}verify_jwt = true').test(s)) throw new Error(f + ' pa verify_jwt');
  if (!/sql_paths = \["\.\/seed\.sql"\]/.test(s)) throw new Error('seed s’është në db.seed.sql_paths');
  if (!/\[functions\._shared\]\nenabled = false/.test(s)) throw new Error('_shared duhet enabled = false');
  if (!/enable_signup = false/.test(s)) throw new Error('vetëregjistrimi duhet i mbyllur (rolet vijnë nga memberships)');
  if (/sk-[A-Za-z0-9]{10,}|eyJ/.test(s)) throw new Error('sekret në config.toml');
  return 'ok: 3 funksione · seed · auth i mbyllur · pa sekrete';
});
await t('README: hapat e deploy, testi i RLS dhe çfarë s’verifikohet këtu', () => {
  const s = sbRead('supabase/README.md');
  if (s.length < 3000) throw new Error('tepër i shkurtër (' + s.length + ' kark)');
  for (const need of ['supabase db push', 'secrets set', 'memberships', 'Spike J0', '42501', 's’verifikohet', '0010_assistant_sql.sql', 'pg_cron', '<PROJECT_REF>', 'NULLS NOT DISTINCT']) if (s.indexOf(need) < 0) throw new Error('mungon ' + need);
  if (/Ã|Â|ï»¿/.test(s)) throw new Error('mojibake në README');
  if (!/localStorage/.test(s) || !/window\.AutoPilot/.test(s)) throw new Error('pa udhëzim për lidhjen e faqes');
  return 'ok: ' + s.split('\n').length + ' rreshta · ' + s.length + ' kark';
});
await t('Testi i identitetit: rls_selftest.sql ekziston, ka ≥51 kontrolle (C1..C6 për arkën) dhe parsues', () => {
  const f = 'supabase/tools/rls_selftest.sql';
  const s = sbRead(f);
  if (!s) throw new Error(f + ' mungon');
  const n = (s.match(/public\._st_add\(/g) || []).length;
  if (n < 51) throw new Error('kontrollore: ' + n + ' (priteshin ≥51, përfshirë C1..C6 për arkën e ditës)');
  for (const need of ['set local role authenticated', 'set_config(' + "'request.jwt.claims'", 'reset role', 'refresh materialized view', 'insufficient_privilege', 'unique_violation', 'check_violation', 'delete from auth.users', 'return query', 'ai_query']) if (s.indexOf(need) < 0) throw new Error('mungon ' + need);
  if ((s.match(/\$st\$/g) || []).length !== 2) throw new Error('dollar-quote i paBalancuar: ' + (s.match(/\$st\$/g) || []).length);
  if (!/(?:^|\n)select \* from public\.rls_selftest\(\);/.test(s)) throw new Error('thirrja është e komentuara → psql -f s’bën asgjë');
  const groups = ['I1', 'R1', 'R9', 'M2', 'A1', 'Q1', 'K2', 'K3', 'G1', 'S8', 'C1', 'C5'];
  const miss = groups.filter(g => !s.includes("'" + g + ' '));
  if (miss.length) throw new Error('gruppe kontrollesh që mungojnë: ' + miss.join(', '));
  return 'ok: ' + n + ' kontrolle · ' + groups.length + ' grupe të kërkuara · ndërrim roli brenda një deklarate';
});
await t('Testi i identitetit: gramatika e Postgres e pranon (parsim lokal)', () => {
  let out = '';
  try { out = execFileSync('node', [path.join(root, '.build/parse-selftest.mjs')], { encoding: 'utf8', cwd: root }) }
  catch (e) { const m = String(libpgErr(e)); if (/s’kapërcyer/.test(m)) return m; throw new Error('parsim: ' + m.split('\n')[0]) }
  // mjedisi pa paketën (ose me paketë pa parsues PL/pgSQL) → kontrolli s’mund të bëhet këtu
  if (/PARALAJMËRIM/.test(out)) return 'kapërcyer: ' + out.trim().split('\n')[0].slice(0, 96);
  if (!/✓/.test(out)) throw new Error(out.slice(0, 160));
  return out.trim().split('\n').pop().slice(0, 90);
});
function libpgErr(e) { return String((e && (e.stdout || e.message)) || '').replace(/\s+/g, ' ').slice(0, 300) }
await t('Diakritike: asnjë mojibake në shtresë, migrime ose seed', () => {
  const src = sbHtml();
  const i = src.indexOf('/* ===================== SHTRESA E SUPABASE'), j = src.indexOf('function vMigrate(');
  if (i < 0 || j < 0) throw new Error('blloku i shtresës s’u gjet');
  const parts = [src.slice(i, j)];
  for (const f of ['0001_tables.sql', '0005_auth_helpers.sql', '0006_rls_writes.sql', '0007_views_member.sql', '0009_grants_ops.sql']) parts.push(sbRead('supabase/migrations/' + f));
  parts.push(sbRead('supabase/seed.sql').slice(0, 4000));
  const s = parts.join('\n');
  for (const bad of ['Ã«', 'Ã‡', 'Â«', 'ï»¿', 'undefined,', 'nullnull']) if (s.indexOf(bad) >= 0) throw new Error('gjendet ' + JSON.stringify(bad));
  if (!/[ëç]/.test(s)) throw new Error('pa shkronja shqip (dyshim kodimi)');
  if (/s'ka\b/.test(s)) throw new Error('thonjëzë e thjeshtë në SQL: ' + ((s.match(/.{0,44}s'ka.{0,18}/) || [])[0] || ''));
  return 'ok: ' + s.length + ' kark · diakritike të sakta';
});

/* ════ 11c. HOSTIM — faqja e plotë si GitHub Pages (statike, me Supabase opsional) ════ */
/* Çfarë provojnë këto rreshta: që faqja e hostuar nuk varret nga CDN të huaj, që konfigurimi
   mund të vijnë nga repo-ja (pa localStorage), që kyçet sekrete nuk futohen dot në browser,
   dhe që pa hyrje / pa konfigurim faqja mbetet prototip i plotë (asnjë kërkesë rrjeti).   */
await t('HOSTIM: radha e SDK fillon nga ./vendor (relativ → punon edhe në nën-shteg Pages)', () => {
  if (!Array.isArray(M.SB_SDK_LIST)) throw new Error('SB_SDK_LIST mungon');
  if (M.SB_SDK_LIST[0] !== './vendor/supabase-2.45.0.js') throw new Error('radha: ' + M.SB_SDK_LIST.join(' → '));
  if (!M.SB_SDK_LIST[0].startsWith('./')) throw new Error('hapi i parë duhet të jetë relativ, jo absolute');
  const cdns = M.SB_SDK_LIST.slice(1);
  if (cdns.length < 2 || cdns.some(u => !/^https:\/\/(unpkg\.com|cdn\.jsdelivr\.net)\//.test(u))) throw new Error('CDN rrjedhës: ' + cdns.join(','));
  return 'ok: ' + M.SB_SDK_LIST.length + ' burime · i pari ' + M.SB_SDK_LIST[0];
});
await t('HOSTIM: ./vendor/supabase-2.45.0.js ekziston, është UMD me createClient dhe parsitet', () => {
  const p = path.join(root, 'vendor', 'supabase-2.45.0.js');
  let st; try { st = fs.statSync(p) } catch { throw new Error('mungon vendor/supabase-2.45.0.js (npm pack @supabase/supabase-js@2.45.0)') }
  if (st.size < 60000) throw new Error('i shkurtër: ' + st.size + ' kark');
  const v = fs.readFileSync(p, 'utf8');
  if (!v.includes('createClient')) throw new Error('pa createClient');
  if (!/exports\.supabase/.test(v)) throw new Error('s’është paketim UMD');
  try { execFileSync('node', ['--check', p], { encoding: 'utf8', cwd: root }) }
  catch (e) { throw new Error('node --check: ' + String((e && (e.stderr || e.message)) || '').replace(/\s+/g, ' ').slice(0, 120)) }
  if (!fs.existsSync(path.join(root, 'vendor', '26.supabase.js'))) throw new Error('mungon vendor/26.supabase.js (chunk i dytë i paketimit)');
  return 'ok: ' + st.size + ' kark · UMD · createClient · chunk 26 pranë';
});
await t('HOSTIM: sbCheckKey refuzon secret-at, placeholder-at dhe çelësat me role=service_role', () => {
  const jwt = o => 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.' + Buffer.from(JSON.stringify(o)).toString('base64url') + '.c2ln';
  if (M.sbKeyRole(jwt({ role: 'anon' })) !== 'anon') throw new Error('xhd: ' + M.sbKeyRole(jwt({ role: 'anon' })));
  if (M.sbKeyRole('jo-xhd') !== null) throw new Error('një varg s’tjetër duhet të kthejë null');
  const rejected = ['sb_secret_AAAA-BBBB', jwt({ role: 'service_role' }), '<anon>', '', '   ', 'abc def'];
  let n = 0;
  for (const bad of rejected) {
    let threw = false; try { M.sbCheckKey(bad) } catch (e) { threw = true }
    if (!threw) throw new Error('pranohi gabim: ' + JSON.stringify(bad).slice(0, 44));
    n++;
  }
  for (const good of ['sb_publishable_ZaOsXwN-ZLC6xkOmwxMsUA', jwt({ role: 'anon' }), jwt({ role: 'authenticated' }), 'k'])
    if (M.sbCheckKey(good) !== good) throw new Error('refuzohi gabim: ' + String(good).slice(0, 30));
  return 'ok: ' + n + ' refuzime + 4 pranime · rolet lexohen nga payload i JWT';
});
await t('HOSTIM: sbSet ruan burimin; konfigurimi i refuzuar nuk shkruan në localStorage', () => {
  M.sbSet(null);
  let msg = ''; try { M.sbSet({ url: 'https://ref.supabase.co', anonKey: 'sb_secret_ZZZ' }) } catch (e) { msg = e.message }
  if (!/SECRET/.test(msg)) throw new Error('pranoi kyç sekret: ' + msg);
  if (localStorage.getItem('autopilot_sb')) throw new Error('u shkruan megjithë refuzimin');
  msg = ''; try { M.sbSet({ url: 'https://evil.example.com', anonKey: 'k', ready: ['documents'] }) } catch (e) { msg = e.message }
  if (!/supabase\.co/.test(msg)) throw new Error('url jashtë supabase.co pranohi: ' + msg);
  msg = ''; try { M.sbSet({ url: 'http://ref.supabase.co', anonKey: 'k' }) } catch (e) { msg = e.message }
  if (!/supabase\.co/.test(msg)) throw new Error('http i pavlefshëm pranohi: ' + msg);
  msg = ''; try { M.sbSet({ url: 'https://ref.supabase.co.evil.com', anonKey: 'k' }) } catch (e) { msg = e.message }
  if (!/supabase\.co/.test(msg)) throw new Error('domain me sufiks pranohi: ' + msg);
  const c = M.sbSet({ url: 'https://ref.supabase.co/', anonKey: 'sb_publishable_ABC', ready: ['documents', 'articles', 'jo_tabelë'], source: './autopilot.supabase.json' });
  if (c.url !== 'https://ref.supabase.co') throw new Error('schema e sakosur: ' + c.url);
  if (c.source !== './autopilot.supabase.json' || c.ready.length !== 2) throw new Error(JSON.stringify(c));
  if (M.sbCfg().anonKey !== 'sb_publishable_ABC') throw new Error('round-trip');
  M.sbSet(null);
  if (M.sbCfg() !== null) throw new Error('sbSet(null) la gjurmë');
  return 'ok: burimi u ruajt · 2/3 tabela (1 e panjohur u hoq) · 0 shkruar pas refuzimit';
});
await t('HOSTIM: pa konfigurim sbBoot nuk bën asnjë kërkesë rrjeti dhe nuk shkruan asgjë', async () => {
  M.sbSet(null);
  let hits = 0, r = null;
  const oldF = globalThis.fetch, oldB = globalThis.window.__sbBooted;
  globalThis.fetch = (u) => { hits++; throw new Error('rrjet i papritur: ' + u) };
  try {
    globalThis.window.__sbBooted = null; globalThis.window.__sbBootInfo = null;
    r = await M.sbBoot();
    if (hits) throw new Error('fetch u thirr ' + hits + ' herë');
    if (localStorage.getItem('autopilot_sb')) throw new Error('boot shkroi konfigurim');
    if (!r || (!r.skipped && !r.source)) throw new Error('asnjë raport: ' + JSON.stringify(r));
    if (!globalThis.window.__sbBootInfo) throw new Error('__sbBootInfo bosh');
  } finally { globalThis.fetch = oldF; globalThis.window.__sbBooted = oldB || null }
  return 'ok: ' + String(r.skipped || r.source).slice(0, 54) + ' · 0 kërkesë';
});
await t('HOSTIM: konfigurimi inline (script#autopilot-sb-config) lexohet para çdo rrjeti', async () => {
  M.sbSet(null);
  const el = document.getElementById(M.SB_INLINE_ID);
  el.textContent = JSON.stringify({ url: 'https://ref.supabase.co', anonKey: 'sb_publishable_ABC', ready: ['documents'], autoload: false });
  globalThis.window.__sbBooted = null;
  try {
    const inl = M.sbInlineCfg();
    if (!inl || inl.url !== 'https://ref.supabase.co') throw new Error('sbInlineCfg: ' + JSON.stringify(inl));
    await M.sbBoot();
    const c = M.sbCfg();
    if (!c || c.source !== 'inline') throw new Error('burimi: ' + JSON.stringify(c));
    if (c.autoload !== false) throw new Error('autoload s’u çelës');
    if (M.sbOn('documents') !== true || M.sbOn('articles') !== false) throw new Error('ready u keqhartë');
    if (globalThis.window.__sbBootInfo && !/autoload/.test(String(globalThis.window.__sbBootInfo.skipped))) throw new Error('autoload:false u injorua: ' + JSON.stringify(globalThis.window.__sbBootInfo));
  } finally { el.textContent = ''; M.sbSet(null); globalThis.window.__sbBooted = null }
  return 'ok: inline → 1 tabelë ready · hidratare e ndaluar (autoload:false)';
});
await t('HOSTIM: ./autopilot.supabase.json lexohet me fetch relativ + no-store; 404 → heshtje', async () => {
  M.sbSet(null);
  const oldLoc = globalThis.location, oldF = globalThis.fetch;
  let out = null, seen = [], status = 200, body = { url: 'https://ref.supabase.co', anonKey: 'sb_publishable_ABC', ready: ['documents', 'articles'] };
  globalThis.location = { protocol: 'https:', href: 'https://shfrytez.github.io/autopilot/' };
  globalThis.fetch = (u, o) => {
    seen.push([String(u), (o && o.cache) || '-']);
    if (status !== 200) return Promise.resolve({ ok: false, status: status, json: async () => ({}) });
    return Promise.resolve({ ok: true, status: 200, json: async () => body });
  };
  try {
    out = await M.sbFileCfg();
    if (out.source !== './autopilot.supabase.json') throw new Error('burimi: ' + out.source);
    if (seen[0][0] !== './autopilot.supabase.json') throw new Error('URL jo-relativ: ' + seen[0][0]);
    if (seen[0][1] !== 'no-store') throw new Error('cache: ' + seen[0][1]);
    M.sbSet(null); status = 404; out = null;
    let msg = ''; try { out = await M.sbFileCfg() } catch (e) { msg = e.message }
    if (!/HTTP 404/.test(msg)) throw new Error('404 s’u raportua: ' + msg);
    status = 200; body = { anonKey: 'x' }; msg = '';
    try { await M.sbFileCfg() } catch (e) { msg = e.message }
    if (!/pa «url»/.test(msg)) throw new Error('skedar pa url: ' + msg);
    if (M.sbIsWeb() !== true) throw new Error('sbIsWeb me location https');
  } finally {
    globalThis.location = oldLoc; globalThis.fetch = oldF; M.sbSet(null);
  }
  const oldLoc2 = globalThis.location; globalThis.location = { protocol: 'file:' };
  let msg2 = ''; try { await M.sbFileCfg() } catch (e) { msg2 = e.message }
  globalThis.location = oldLoc2;
  if (!/http\(s\)/.test(msg2)) throw new Error('file:// pranon skedarin: ' + msg2);
  return 'ok: relativ+no-store · 404 → HTTP 404 · pa url → refuzim · file:// → ' + msg2.slice(0, 34);
});
await t('HOSTIM: hyrja mbush S.* nën RLS; dalja pastron klientin (pa prekur të dhënat lokale)', async () => {
  const snap = sbSnap();
  try {
    M.sbSet({ url: 'https://ref.supabase.co', anonKey: 'sb_publishable_ABC', ready: ['documents'] });
    const { cli, log } = sbStub({ documents: [SB_ROW] });
    let inArg = null;
    cli.auth.signInWithPassword = async (p) => { inArg = p; log.push({ table: 'auth', kind: 'signin' }); return { data: { user: { id: 'u9', email: p.email } }, error: null } };
    cli.auth.signOut = async () => { log.push({ table: 'auth', kind: 'signout' }); return { error: null } };
    globalThis.window.__sbClient = cli;
    const r = await M.sbSignIn('kontabilitet@autopilot.al', 'FjalKalim1!');
    if (!inArg || inArg.email !== 'kontabilitet@autopilot.al' || inArg.password !== 'FjalKalim1!') throw new Error('signInWithPassword: ' + JSON.stringify(inArg));
    if (r.user.email !== 'kontabilitet@autopilot.al') throw new Error('përdoruesi: ' + JSON.stringify(r.user));
    if (r.rows.documents !== 1) throw new Error('rrjeshtat: ' + JSON.stringify(r.rows));
    if (M.S.docs.length !== 1 || M.S.docs[0].inv_num !== '991/2026') throw new Error('S.docs pas hidratares: ' + JSON.stringify(M.S.docs.slice(0, 1)));
    if (!M.S.remote || !M.S.remote.user || M.S.remote.user.email !== 'kontabil@lala.al') throw new Error('S.remote.user: ' + JSON.stringify(M.S.remote && M.S.remote.user));
    if (globalThis.window.__sbMe !== null && globalThis.window.__sbMe.email !== 'kontabilitet@autopilot.al') throw new Error('__sbMe: ' + JSON.stringify(globalThis.window.__sbMe));
    await M.sbSignOut();
    if (globalThis.window.__sbClient !== null || globalThis.window.__sbMe !== null) throw new Error('dalja la gjurmë');
    if (!log.some(x => x.kind === 'signout')) throw new Error('signOut s’u thirr');
    return 'ok: 1 dokument nga baza · S.remote.user=' + M.S.remote.user.email + ' · dalja pastroi';
  } finally {
    globalThis.window.__sbClient = null; globalThis.window.__sbMe = null;
    M.sbSet(null); sbRestore(snap);
  }
});
await t('HOSTIM: kartela e Migrimit ka hyrjen, burimin dhe asnjë përshkrim sekreti', () => {
  const snap = sbSnap();
  try {
    const c = M.sbSet({ url: 'https://ref.supabase.co', anonKey: 'sb_publishable_ABC', ready: ['documents'] });
    globalThis.window.__sbMe = { email: 'kontabilitet@autopilot.al', id: 'u9' };
    const h = M.sbCard();
    for (const need of ['id="sbEmail"', 'id="sbPass"', 'id="btnSbIn"', 'id="btnSbOut"', 'burimi', 'hyrë si', 'Harrova fjalëkalimin?'])
      if (h.indexOf(need) < 0) throw new Error('mungon ' + need);
    for (const jargon of ['signInWithPassword', 'localStorage', 'JWT', 'RLS', 'Edge Function', 'hidratare'])
      if (h.indexOf(jargon) >= 0) throw new Error('kartela flet për arkitekturë: ' + jargon);
    if (h.indexOf('kontabilitet@autopilot.al') < 0) throw new Error('s’shfaq përdoruesin e hyrë');
    if (h.indexOf('sb_publishable_ABC') >= 0) throw new Error('textarea e rishfaq kyçin — duhet i mbuluar (redaktim me dorë)');
    if (h.indexOf('anonKey') < 0) throw new Error('textarea pa fushën anonKey');
    M.sbSet(null);
    const h2 = M.sbCard();
    if (/sb_secret_/.test(h2)) throw new Error('kartela flet për format e sekretit');
    if (h2.indexOf('Lexo ./autopilot.supabase.json') < 0 && M.sbIsWeb()) throw new Error('butoni i skedarit mungon (në web)');
    return 'ok: ' + h.length + ' kark · 7 kontrolle · kyçi qëndron i mbuluar te textarea';
  } finally { globalThis.window.__sbMe = null; M.sbSet(null); sbRestore(snap) }
});
await t('HOSTIM: index.html s’mban asnjë kyç dhe thërret vendor-in me rrugë relative', () => {
  const src = sbHtml();
  if (/eyJ[A-Za-z0-9_-]{30,}\.[A-Za-z0-9_-]{30,}/.test(src)) throw new Error('ka JWT të koduar në index.html');
  if (/sb_publishable_[A-Za-z0-9_-]{16,}/.test(src)) throw new Error('kyçi publik duhet të jetë te ./autopilot.supabase.json, jo në HTML');
  if (/sb_secret_[A-Za-z0-9_-]{8,}/.test(src)) throw new Error('ka vlerë faktike sekreti në index.html');
  const nSecret = (src.match(/sb_secret_/g) || []).length;
  if (nSecret > 2 || src.indexOf('/^sb_secret_/i.test(') < 0) throw new Error('përdorim i papritur i sb_secret_ (' + nSecret + ' herë; lejohen guard + mesazh)');
  if (src.indexOf("'./vendor/supabase-2.45.0.js'") < 0) throw new Error('hapi vendor s’është relativ');
  if (/<script[^>]+src=["']https?:\/\/[^"']*supabase-js/.test(src)) throw new Error('SDK i futur me <script src> absolut në HTML');
  if (!/const SB_FILE = '\.\/autopilot\.supabase\.json'/.test(src)) throw new Error('SB_FILE s’është relativ');
  return 'ok: ' + src.length + ' kark · 0 kyça · ' + nSecret + ' përmendje e formatit secret (vetëm guard-i)';
});
await t('HOSTIM: simulimi i ndërtimit Pages botohet me 0 rrjedhje (python3 .build/pages-sim.py)', () => {
  let out = '';
  try { out = execFileSync('python3', ['.build/pages-sim.py'], { encoding: 'utf8', cwd: root }) }
  catch (e) { throw new Error('pages-sim: ' + String((e && (e.stdout || e.stderr || e.message)) || '').replace(/\s+/g, ' ').slice(-160)) }
  if (out.indexOf('asnjë rrjedhje') < 0) throw new Error('rrjedhje: ' + (out.match(/s’dUHET publikuar.*/) || [''])[0].slice(0, 120));
  const m = out.match(/faqja e publikuar \(simulim\) · (\d+) skedarë · (\d+) kark/);
  if (!m) throw new Error('raporti: ' + out.split('\n')[0].slice(0, 90));
  const n = Number(m[1]), bytes = Number(m[2]);
  // lista e pritshme lexohet nga vetë raporti (që testi të mos mbajë numra me dorë)
  const needLine = (out.match(/duhet publikuar: ([^\n]+) →/) || [])[1] || '';
  const need = needLine.split(', ').filter(Boolean);
  if (!need.length) throw new Error('raporti s’ka listën e pritshme');
  if (n !== need.length) throw new Error('skedarë në faqe: ' + n + ' (prishej ' + need.length + ')');
  for (const a of ['assets/brand/autopilot-lockup-light.png', 'assets/brand/favicon-32.png'])
    if (need.indexOf(a) < 0) throw new Error('asete pa pritur në listë: ' + a);
  if (/[A-Za-z0-9_.-]+\.sql/.test(out.split('── përjashtuar')[0])) throw new Error('SQL në bllokun e publikuar');
  // Bashkësia e publikuar = faqja (≈630 KB) + vendor (≈109 KB) + motorët e §16 (≈9.1 MB)
  const idxB = fs.statSync(path.join(root, 'index.html')).size;
  if (idxB < 400000 || idxB > 950000) throw new Error('index.html: ' + idxB + ' bait');
  if (bytes < 400000 || bytes > 12000000) throw new Error('përmasa e faqes: ' + bytes);
  return 'ok: ' + n + ' skedarë · ' + bytes + ' kark · 0 rrjedhje · asetete markë ' + need.filter(x => x.startsWith('assets/')).length;
});await t('HOSTIM: Vercel merr të njëjtën bashkësi me Pages (vercel.json + pages-export)', () => {
  const v = JSON.parse(sbRead('vercel.json'));
  if (v.framework !== null) throw new Error('framework: ' + JSON.stringify(v.framework));
  if (!/pages-export\.py$/.test(String(v.buildCommand || ''))) throw new Error('buildCommand: ' + v.buildCommand);
  if (!String(v.outputDirectory || '').length) throw new Error('outputDirectory mungon');
  const cfg = sbRead('_config.yml');
  for (const k of ['vercel.json', 'deploy-out'])
    if (!new RegExp('^\\s+-\\s+' + k + '$', 'm').test(cfg)) throw new Error('Jekyll e publikon ' + k + ' (përjashtimi mungon te _config.yml)');
  const run = (args) => {
    try { return execFileSync('python3', args, { encoding: 'utf8', cwd: root }) }
    catch (e) { throw new Error(args.join(' ') + ': ' + String((e && (e.stdout || e.stderr || e.message)) || '').replace(/\s+/g, ' ').slice(-150)) }
  };
  const sim = run(['.build/pages-sim.py']);
  const m1 = sim.match(/faqja e publikuar \(simulim\) · (\d+) skedarë · (\d+) kark/);
  if (!m1) throw new Error('pages-sim: ' + sim.split('\n')[0].slice(0, 90));
  const exp = run(['.build/pages-export.py']);
  const m2 = exp.match(/deploy-out: (\d+) skedarë · (\d+) kark/);
  if (!m2) throw new Error('pages-export: ' + exp.split('\n')[0].slice(0, 90));
  if (m1[1] !== m2[1] || m1[2] !== m2[2]) throw new Error('bashkësitë ndryshojnë: Pages ' + m1[1] + '/' + m1[2] + ' vs Vercel ' + m2[1] + '/' + m2[2]);
  if (exp.indexOf('asnjë rrjedhje') < 0) throw new Error('eksportueshi s’raporton 0 rrjedhje: ' + exp.slice(-160));
  if (/\.sql|proto-test|DEPLOY-LOG|supabase\/migrations/.test(exp.replace(/^[^\n]*kark$/gm, ''))) throw new Error('skedarë jofaqe në deploy-out');
  const hs = JSON.stringify(v.headers || []);
  if (!/no-store/.test(hs)) throw new Error('autopilot.supabase.json pa no-store (ndryshimi i konfigurimit do të vonohej)');
  if (!/max-age=0, must-revalidate/.test(hs)) throw new Error('index.html pa must-revalidate');
  if (/Content-Security-Policy/.test(hs)) throw new Error('CSP do të bllokonte <script> inline të faqes me një skedar');
  const cfgLine = (exp.match(/konfigurimi: (\d+) tabela ready/) || [])[1];
  if (!cfgLine || Number(cfgLine) < 1) throw new Error('konfigurimi publik u hoq nga eksporti');
  return 'ok: ' + m2[1] + ' skedarë · ' + m2[2] + ' kark (njësoj me Pages) · ' + (v.headers || []).length + ' grupe header-ash · ' + cfgLine + ' tabela ready';
});

await t('HOSTIM: marka e faqes — asetete relative, favicon, rrëzim tekstual', () => {
  const src = sbHtml();

  const refs = [...src.matchAll(/["'](\.\/assets\/[A-Za-z0-9_./-]+)["']/g)].map(m => m[1]);
  if (refs.length < 2) throw new Error('referenca ./assets: ' + refs.length);
  if (/(?:src|href)="\/assets/.test(src)) throw new Error('referencë absolute /assets (do të thyej në /eardhmja/)');
  for (const r of new Set(refs)) {
    const f = path.join(root, r.slice(2));
    if (!fs.existsSync(f)) throw new Error('mungon aseteti: ' + r);
    if (fs.statSync(f).isDirectory()) throw new Error('referenca është dosje, jo skedar: ' + r);
    const b = fs.readFileSync(f);
    if (r.endsWith('.png')) {
      if (b.slice(0, 8).toString('hex') !== '89504e470d0a1a0a') throw new Error('jo PNG: ' + r);
      if (b.length < 400) throw new Error('PNG bosh: ' + r);
    } else if (b.length < 1000) throw new Error('asetet ' + b.length + ' bait: ' + r);
  }
  /* §16: motorët e skanimit thirren nga faqe me shteg relativ dhe duhet të ekzistojnë */
  for (const e of ['tesseract.min.js', 'tesseract-core-simd-lstm.wasm.js', 'eng.traineddata.gz', 'sqi.traineddata.gz', 'pdf.min.js'])
    if (!refs.some(x => x.endsWith('/' + e))) throw new Error('referenca mungon: assets/ocr/' + e);
  // favicon + apple-touch + theme-color te koka
  for (const need of ['rel="icon"', 'sizes="32x32" href="./assets/brand/favicon-32.png"', 'rel="apple-touch-icon"', 'name="theme-color" content="#0f3c36"'])
    if (src.indexOf(need) < 0) throw new Error('koka pa: ' + need);
  // rrëzimet: logo e portës → SVG; marka anësore → ⚡
  if (src.indexOf("this.parentNode.textContent='⚡'") < 0) throw new Error('shiriti pa rrëzim tekstual kur aseteti mungon');
  if (src.indexOf('window.__sbLogoFail') < 0) throw new Error('porta pa rrëzim SVG');
  // asetet e markës duhet të jenë të ndjekur nga git (përndryshe Pages s’i shikon)
  const tracked = execFileSync('git', ['ls-files', 'assets/brand'], { encoding: 'utf8', cwd: root }).trim().split('\n').filter(Boolean);
  if (tracked.length < 6) throw new Error('të ndjekur nga git: ' + tracked.length + ' → ' + tracked.join(','));
  return 'ok: ' + new Set(refs).size + ' referenca relative · ' + tracked.length + ' asetete të ndjekura';
});
await t('HOSTIM: _config.yml (.gitignore) — faqja publikohet, SQL/vejrat jo; repo-ja përmban vendor', () => {
  const cfg = sbRead('_config.yml'), gi = sbRead('.gitignore');
  if (!cfg) throw new Error('mungon _config.yml');
  for (const e of ['supabase', 'tests', '.build', 'node_modules', 'brand', "'Unselected files'"])
    if (!new RegExp('^\\s*-\\s*' + e.replace(/[.\\]/g, '\\$&') + '\\s*$', 'm').test(cfg)) throw new Error('mungon exclude: ' + e);
  if (/^exclude:\s*$/m.test(cfg) === false && !/^exclude:/m.test(cfg)) throw new Error('pa bllok exclude');
  if (!gi) throw new Error('mungon .gitignore');
  for (const e of ['node_modules/', '.env', '.bak']) if (gi.indexOf(e) < 0) throw new Error('.gitignore pa ' + e);
  if (gi.indexOf('autopilot.supabase.json') < 0) throw new Error('.gitignore duhet ta përmendë konfigurimin (komentuar = i qëllimshëm)');
  let files = null;
  try { files = execFileSync('git', ['ls-files'], { encoding: 'utf8', cwd: root }).split('\n').filter(Boolean) }
  catch (e) { return 'kapërcyer: s’ka repo git (' + String(e.message).slice(0, 40) + ')' }
  const need = ['index.html', 'vendor/supabase-2.45.0.js', 'vendor/26.supabase.js', 'autopilot.supabase.json', '_config.yml'];
  for (const f of need) if (files.indexOf(f) < 0) throw new Error('s’është në git: ' + f);
  if (files.some(f => f.startsWith('node_modules/'))) throw new Error('node_modules në git');
  const ex = (cfg.split(/^exclude:/m)[1] || '').split(/^keep_files:/m)[0];
  const nEx = (ex.match(/^\s*-\s+\S+$/gm) || []).length;
  if (nEx < 4) throw new Error('exclude me pak: ' + nEx);
  if (/^\s*-\s+vendor\s*$/m.test(ex)) throw new Error('vendor/ përjashtohet → ./vendor/supabase-2.45.0.js do të jepte 404');
  return 'ok: ' + files.length + ' skedarë të ndjekur · ' + need.length + ' thelbësorë pranë · ' + nEx + ' exclude (vendor/ jashtë listës)';
});
await t('HOSTIM: hidratare me 2 tabela (documents + goods_receipts) → të gjitha pamjet renderohen', async () => {
  const snap = sbSnap();
  const REC = {
    id: 'b1f0a1c2-3d4e-4f50-9a6b-7c8d9e0f1a2b', company_id: 'c1', warehouse_id: 'w1', activity_id: 'a1',
    document_id: SB_ROW.id, received_at: '2026-11-21T00:00:00+00:00', match: 'ok', note: 'Marrë nga: magazini demo',
    counterparties: { name: 'Agro Export Fier sh.p.k.', nipt: 'Z29911501K' },
    goods_receipt_lines: [{ id: 1, name: 'Vaj luledielli 1L', qty_received: '160.000', qty_invoiced: '160.000' }],
  };
  try {
    M.sbSet({ url: 'https://ref.supabase.co', anonKey: 'sb_publishable_ABC', ready: ['documents', 'goods_receipts'] });
    // SB_ROW është i pageshur (is_paid 't') → inbox e përjashton me të drejtë; për provë
    // të rrjedhës përdoret një kopje e papaguar, siç bën testi i hidratares më lart.
    const DOC = Object.assign({}, SB_ROW, { is_paid: 'f', paid_at: null });
    const { cli, log } = sbStub({ documents: [DOC], goods_receipts: [REC] });
    globalThis.window.__sbClient = cli;
    const out = await M.sbLoad();
    if (out.rows.documents !== 1 || out.rows.goods_receipts !== 1) throw new Error('numërat: ' + JSON.stringify(out.rows));
    if (M.S.receipts.length !== 1 || M.S.receipts[0].lines[0].qty_received !== 160) throw new Error('hartimi i pranimit: ' + JSON.stringify(M.S.receipts[0] && M.S.receipts[0].lines));
    if (M.S.receipts[0].supplier.name.indexOf('Agro') !== 0) throw new Error('furnitori: ' + JSON.stringify(M.S.receipts[0].supplier));
    const views = Object.keys(M.RENDERERS);
    if (views.length < 17 || views.length !== M.VIEWS.length) throw new Error('pamje: ' + views.length + ' (VIEWS ' + M.VIEWS.length + ')');
    const scopes = [['c1', 'all'], ['c1', 'a1'], ['all', 'all']];
    for (const v of views) for (const [c, a] of scopes) {
      M.S.companyId = c; M.S.activityId = a;
      let h = ''; try { h = M.RENDERERS[v](); } catch (e) { throw new Error(v + ' [' + c + '/' + a + ':] ' + (e && e.message)) }
      if (!h || h.length < 200) throw new Error(v + ' → HTML ' + (h ? h.length : 'null'));
      if (/undefined|NaN|\[object Object\]/.test(h)) throw new Error(v + ' ka ' + (h.match(/.{0,50}(undefined|NaN).{0,20}/) || [''])[0]);
    }
    // filtrat e inbox-it ishin mbushur nga teste të tjera (nyja e thellë e dokumentit) → pastrohen
    M.inboxFilter.q = ''; M.inboxFilter.kind = 'all'; M.inboxFilter.source = 'all'; M.advClear('docs');
    const k = M.inboxRows().length;
    if (k !== 1) throw new Error('inbox: ' + k + ' rreshta (pritej 1 dokument i papaguar)');
    const unpaid = M.S.docs[0];
    if (unpaid.paid !== false) throw new Error('paid: ' + unpaid.paid);
    if (unpaid.pay_deadline !== '2026-11-04') throw new Error('afati: ' + unpaid.pay_deadline);
    return 'ok: ' + views.length + ' pamje × ' + scopes.length + ' scope · ' + k + ' rreshta në inbox · log ' + log.length + ' kërkesa';
  } finally {
    globalThis.window.__sbClient = null; M.sbSet(null);
    M.S.companyId = snap.companyId; M.S.activityId = snap.activityId; sbRestore(snap);
  }
});
await t('HOSTIM: shtresa kohë-real — tema, izolimi sipas kompanisë, debounce', async () => {
  const snap = sbSnap();
  const C1 = '11111111-1111-4111-8111-111111111111', C2 = '22222222-2222-4222-8222-222222222222';
  try {
    M.sbSet({ url: 'https://ref.supabase.co', anonKey: 'sb_publishable_ABC', ready: ['documents', 'goods_receipts'] });
    M.S.memberships = [{ company_id: C1, role: 'manager' }, { company_id: C2, role: 'manager' }];
    M.S.companyId = C1;
    if (M.sbRtCompanies().join(',') !== C1) throw new Error('kompanitë (e zgjedhur): ' + M.sbRtCompanies().join(','));
    M.S.companyId = 'all';
    if (M.sbRtCompanies().join(',') !== C1 + ',' + C2) throw new Error('kompanitë (all): ' + M.sbRtCompanies().join(','));
    M.S.companyId = C1;
    if (M.sbRtTopic(C2) !== 'autopilot:' + C2) throw new Error('tema: ' + M.sbRtTopic(C2));
    // klient i rremë që numëron kanalet + pranon ngjarje
    const made = [];
    const cli = {
      channel: (name, opts) => { const ch = { name, opts, handlers: [], subs: [], on(kind, sel, cb) { this.handlers.push([kind, sel, cb]); return this }, subscribe(cb) { this.subs.push(cb); if (cb) setTimeout(() => cb('SUBSCRIBED'), 0); return this }, track: () => { }, presenceState: () => ({}) }; made.push(ch); return ch },
      removeChannel: async (ch) => { const i = made.indexOf(ch); if (i >= 0) made.splice(i, 1) },
      getChannels: () => made,
      from: () => ({ select: () => ({ then: (r) => r({ data: [], error: null }) }) }),
      auth: { getUser: async () => ({ data: { user: { id: 'u1', email: 'x@y.al' } } }) },
    };
    globalThis.window.__sbClient = cli;
    globalThis.window.__sbMe = { email: 'menaxhere@autopilot.al', id: 'u1' };
    M.S.memberships = [{ company_id: C1, role: 'manager' }, { company_id: C2, role: 'manager' }];
    const R = await M.sbRtStart();
    if (R.channels.length !== 1) throw new Error('kanale për kompaninë e zgjedhur: ' + R.channels.length);
    if (made[0].name !== 'autopilot:' + C1) throw new Error('tema e kanalit: ' + (made[0] && made[0].name));
    if (made[0].opts.config.private !== true) throw new Error('kanali duhet private:true (RLS)');
    const kinds = made[0].handlers.map(h => h[0]);
    if (kinds.indexOf('postgres_changes') < 0) throw new Error('pa porosi postgres_changes: ' + kinds.join(','));
    if (M.sbRtStatus().topic !== 'autopilot:' + C1) throw new Error('statusi: ' + JSON.stringify(M.sbRtStatus()));
    // ngjarja e kompanisë aktuale → radha e rifreskimit; e kompanisë tjetër → përjashtohet
    const before = M.sbRtStatus().dirty;
    if (M.sbRtEvent(C1, 'documents', { eventType: 'INSERT', new: { id: 'd1', company_id: C1 } }) !== 'queued') throw new Error('ngjarja brenda tenantit s’u radhit');
    if (M.sbRtEvent(C1, 'documents', { eventType: 'INSERT', new: { id: 'd2', company_id: C2 } }) !== 'skipped') throw new Error('ngjarja jashtë tenantit u pranoa');
    if (M.sbRtEvent(C1, 'stock_movements', { eventType: 'INSERT', new: { id: 'm1', company_id: C1 } }) !== 'ignored') throw new Error('tabela lokale u trajtua si cloud');
    if (M.sbRtStatus().dirty !== before + 1) throw new Error('numërimi i ndryshimeve: ' + M.sbRtStatus().dirty + ' (para ' + before + ')');
    if (M.sbRtStatus().last.type !== 'INSERT' || M.sbRtStatus().last.table !== 'documents') throw new Error('ngjarja e fundit: ' + JSON.stringify(M.sbRtStatus().last));
    // Watcher-i ndizet vetëm kur dokumenta është e dukshme (në tester stub-i e ka 'visible')
    const vis = (typeof document !== 'undefined' && document && document.visibilityState === 'visible');
    const w = (globalThis.window.__sbRt || {}).watch || 0;
    if (vis && !w) throw new Error('watcher s’u ndiz me dokumentë të dukshëm');
    if (!vis && w) throw new Error('watcher u ndiz me dokumentë të fshehur');
    // kalimi i kompanisë → kanali rihapet mbi temën e re
    M.S.companyId = C2;
    const R2 = await M.sbRtStart();
    if (R2.companies.join(',') !== C2) throw new Error('rihapja pas ndërrimit: ' + R2.companies.join(','));
    // kanali i vjetër mbyllet (removeChannel), nuk mbetet i dyfishtë: një kanal = një kompani
    if (made.length !== 1 || made[0].name !== 'autopilot:' + C2) throw new Error('kanalet pas ndërrimit: ' + made.map(c => c.name).join(','));
    if (R2.channels.length !== 1) throw new Error('kanale të regjistruara: ' + R2.channels.length);
    await M.sbRtStop();
    if (M.sbRtStatus().channels !== 0) throw new Error('ndalja la ' + M.sbRtStatus().channels + ' kanale');
    if (globalThis.window.__sbRt.timer !== 0 || globalThis.window.__sbRt.watch !== 0) throw new Error('timerë të mbetur');
  } finally {
    M.S.companyId = snap.companyId; M.S.activityId = snap.activityId;
    globalThis.window.__sbClient = null; globalThis.window.__sbMe = null; globalThis.window.__sbRt = undefined;
    M.sbSet(null); sbRestore(snap);
  }
});
await t('HOSTIM: porta e hyrjes (markë + fusha + gjendje gabimi) dhe shenja live', () => {
  const h = M.sbGateHtml();
  if (!/^<form/.test(h) || h.length < 800) throw new Error('garanci e shkurtër: ' + h.length);
  // marka vizuale: logo reale e ruajtur pranë faqes (rrugë relative) + rrëzim te SVG pa variabla
  if (h.indexOf('src="./assets/brand/autopilot-lockup-light.png"') < 0) throw new Error('porta nuk merr logon relative');
  if (h.indexOf('alt="AutoPilot"') < 0) throw new Error('logo pa alt');
  if (/src="(\/|http)/.test(h)) throw new Error('referencë absolute në garanci: ' + (h.match(/src="[^"]{0,40}/) || [''])[0]);
  const fb = M.sbMark(30);
  if (fb.indexOf('<svg') < 0 || fb.indexOf('</svg>') < 0) throw new Error('s’ka markë SVG për rrëzim');
  if (/undefined|\$\{/.test(fb)) throw new Error('SVG ka gjurmë gjeneratori');
  for (const need of ['sbgEmail', 'sbgPass', 'sbgGo', 'sbgErr', 'sbgLocal', 'type=\"email\"', 'type=\"password\"', 'autocomplete=\"username\"', 'autocomplete=\"current-password\"']) {
    if (h.indexOf(need) < 0) throw new Error('mungon: ' + need);
  }
  if (/undefined|NaN|\[object Object\]/.test(h)) throw new Error('garanci ka: ' + (h.match(/.{0,40}(undefined|NaN).{0,16}/) || [''])[0]);
  // asnjë sekret, asnjë URL absolute e instancës në markup
  if (/supabase\.co|eyJ|fjalëkalimi i demo/.test(h)) throw new Error(' Markup-u tërheq sekret ose URL të fiksuar');
  if (h.indexOf('window.__sbLogoFail') < 0) throw new Error('logo pa rrëzim kur skedari mungon (offline/file://)');
  if (!/aria-label="AutoPilot"/.test(M.sbMark(30))) throw new Error('rrëzimi SVG pa emër për lexuesit e ekranit');
  // CSS-ja e portës: një rregull për klasën, pa !important
  M.sbGateCss();
  const st = (globalThis.document.getElementById && globalThis.document.getElementById('sbGateCss')) || null;
  if (st && /!important/.test(st.textContent || '')) throw new Error('CSS me !important');
  // shenja live: dy gjendjet
  const off = M.sbLiveBadge();
  if (off.indexOf('class="off"') < 0 || off.indexOf('pa lidhje') < 0) throw new Error('badge pa kanal: ' + off);
  // forma e gjendjes është ajo që shkruan vetë shtresa: kanale/objekte, jo numra
  globalThis.window.__sbRt = { channels: [{ n: 1 }, { n: 2 }], companies: ['c1', 'c2'], peers: ['a@x.al', 'b@x.al', 'c@x.al'], dirty: 1, last: { at: '2026-11-27T10:00:00.000Z', company: 'c1', table: 'documents', type: 'INSERT' }, errs: [], timer: 0, watch: 0 };
  const on = M.sbLiveBadge();
  if (on.indexOf('class=""') < 0 || on.indexOf('live · 3 brenda') < 0) throw new Error('badge me kanale: ' + on);
  globalThis.window.__sbRt = undefined;
  // ikona e brendshme: madhësi e ndryshueshme, pa referencë të jashtme
  const svg = M.sbMark(28);
  if (svg.indexOf('width="28"') < 0 || svg.indexOf('href=') >= 0 || svg.indexOf('xlink') >= 0) throw new Error('marka: ' + svg.slice(0, 60));
  return 'markë ' + svg.length + ' kark · garanci ' + h.length + ' kark · badge ' + off.length + '/' + on.length;
});

/* ════ 12. §19 — STRUKTURA MULTI-KOMPANI (ndërruesi punon me tenantët realë) ════ */
const sbScopeIds = () => M.COMPANIES.map(c => c.id).join(',');
const sbActIds = () => M.ACTIVITIES.map(a => a.id).join(',');

await t('SB: sbApplyScope ndëron strukturën NË VEND dhe refuzon të dhëna pa kuptim', () => {
  const C1 = '5417530c-0000-4000-8000-0000000000a1', C2 = '8c2c3165-0000-4000-8000-0000000000b2';
  const before = sbScopeIds();
  // (a) pa rreshta → faqja nuk prekets
  const r0 = M.sbApplyScope([], [], [], []);
  if (r0.ok !== false || sbScopeIds() !== before) throw new Error('bosh: ' + JSON.stringify(r0));
  // (b) kompani pa anëtarësim → refuzohet (përdoruesi s’duhet të mbetet pa asnjë tenant)
  const r1 = M.sbApplyScope([{ id: C1, name: 'X', nipt: 'X1' }], [], [], [{ company_id: 'zc', role: 'manager' }]);
  if (r1.ok !== false || M.COMPANIES.length !== 2) throw new Error('pa memberships: ' + JSON.stringify(r1));
  if (M.GROUP_NIPTS.size !== 2) throw new Error('GROUP_NIPTS u preku nga një refuzim');
  // (c) dy tenantë, njëri i dukshëm → COMPANIES = 1, aktivitete/magazina të filtruara
  const corows = [{ id: C1, name: 'Demo AutoPilot sh.p.k.', nipt: 'L11111111A', easypos_token_ref: 'vault:cis/a' },
                  { id: C2, name: 'Demo Retail sh.p.k.', nipt: 'R22222222B' }];
  const actrows = [{ id: 'aa', company_id: C1, name: 'Tregti me shumicë', nace: '46.39' }, { id: 'bb', company_id: C2, name: 'Shitje me pakicë', nace: '47.11' },
                   { id: 'cc', company_id: 'c1', name: 'aktivitet lokal', nace: '01.13' }];
  const whrows = [{ id: 'ww1', company_id: C1, name: 'Magazina Qendrore' }, { id: 'ww2', company_id: C2, name: 'Dyqani' }];
  const r2 = M.sbApplyScope(corows, actrows, whrows, [{ company_id: C1, role: 'manager' }]);
  if (!r2.ok) throw new Error('zbatim: ' + JSON.stringify(r2));
  if (M.COMPANIES.length !== 1 || M.COMPANIES[0].id !== C1) throw new Error('COMPANIES: ' + JSON.stringify(M.COMPANIES));
  if (corows.length !== 2 || r2.hidden !== 1) throw new Error('numërimi i të fshehurve: ' + r2.hidden);
  if (sbActIds() !== 'aa') throw new Error('ACTIVITIES: ' + sbActIds());
  if (M.ACTIVITIES[0].wh.join(',') !== 'ww1') throw new Error('akt → magazina: ' + JSON.stringify(M.ACTIVITIES[0].wh));
  if (M.WAREHOUSES.length !== 1 || M.WAREHOUSES[0].id !== 'ww1') throw new Error('WAREHOUSES: ' + JSON.stringify(M.WAREHOUSES));
  if (!M.GROUP_NIPTS.has('L11111111A') || M.GROUP_NIPTS.has('K94431401T')) throw new Error('GROUP_NIPTS: ' + [...M.GROUP_NIPTS].join(','));
  if (corows[0].name !== 'Demo AutoPilot sh.p.k.' || M.COMPANIES[0] === corows[0]) throw new Error('input-i u mutua ose u ripërdor si referencë');
  // token-i nuk ripërsëritet në faqe: vetëm treguesi që vjen nga vault-ës
  if (/vault:cis/.test(M.COMPANIES[0].easypos_token)) throw new Error('rrjedhje e easypos_token_ref: ' + M.COMPANIES[0].easypos_token);
  // skopa lokale (c1) s’ekziston më në listën reale → konsolidim, jo UUID fantazmë
  if (M.S.companyId !== 'all' || M.S.activityId !== 'all') throw new Error('skopa: ' + M.S.companyId + '/' + M.S.activityId);
  if (M.SB_SCOPE.source !== 'bazë' || M.SB_SCOPE.companies !== 1) throw new Error('SB_SCOPE: ' + JSON.stringify(M.SB_SCOPE));
  if (M.sbScopeLabel().indexOf('1 tenantë') < 0) throw new Error('etiketa: ' + M.sbScopeLabel());
  if (typeof M.sbScopeCounts() !== 'object') throw new Error('sbScopeCounts: ' + typeof M.sbScopeCounts());
  // rreshtet që i përkasin tenantit real lexohen me emër, jo si ghost
  M.S.companyId = C1;
  if (M.co(C1).ghost || M.co('c1').ghost !== true) throw new Error('rrëzimi ghost: ' + JSON.stringify([M.co(C1), M.co('c1')]));
  if (M.act('zz').name.indexOf('aktivitet ') !== 0 || M.wh('zz').name.indexOf('magazinë ') !== 0) throw new Error('ghost act/wh: ' + M.act('zz').name + ' / ' + M.wh('zz').name);
  const rr = M.sbRestoreScope();
  if (!rr.ok || sbScopeIds() !== before) throw new Error('rikthim: ' + JSON.stringify(rr) + ' · ' + sbScopeIds());
  if (M.sbRestoreScope().ok !== false) throw new Error('rikthim i dyfishtë duhet të jetë pa efekt');
  if (!M.GROUP_NIPTS.has('K94431401T') || M.GROUP_NIPTS.has('L11111111A')) throw new Error('GROUP_NIPTS pas rikthimit');
  if (M.SB_SCOPE.source !== 'lokale') throw new Error('burimi pas rikthimit: ' + M.SB_SCOPE.source);
  return 'ok: ' + before + ' → 1 tenant real (' + r2.hidden + ' i fshehur nga RLS) → ' + sbScopeIds() + ' · ' + M.ACTIVITIES[0].wh.length + ' magazinë e lidhur';
});

await t('SB: hidratare reale + çdo pamje — asnjë pamje e bardhë kur company_id është UUID', async () => {
  const snap = sbSnap();
  const C1 = '5417530c-0000-4000-8000-0000000000a1', C2 = '8c2c3165-0000-4000-8000-0000000000b2';
  const before = sbScopeIds();
  const stub = sbStub({
    companies: [{ id: C1, name: 'Demo AutoPilot sh.p.k.', nipt: 'L11111111A', easypos_token_ref: 'vault:cis/a' },
                { id: C2, name: 'Demo Retail sh.p.k.', nipt: 'R22222222B' }],
    activities: [{ id: 'aa', company_id: C1, name: 'Tregti me shumicë', nace: '46.39' }, { id: 'bb', company_id: C2, name: 'Shitje me pakicë', nace: '47.11' }],
    warehouses: [{ id: 'ww1', company_id: C1, name: 'Magazina Qendrore' }, { id: 'ww2', company_id: C2, name: 'Dyqani Tiranë' }],
    memberships: [{ company_id: C1, role: 'manager' }, { company_id: C2, role: 'manager' }],
    documents: [SB_ROW], goods_receipts: [],
  });
  try {
    M.sbSet({ url: 'https://ref.supabase.co', anonKey: 'sb_publishable_ABC', ready: ['documents'] });
    globalThis.window.__sbClient = stub.cli;
    M.S.companyId = 'c1';
    const out = await M.sbLoad();
    if (!out.scope || out.scope.companies !== 2) throw new Error('sbLoad pa strukturë: ' + JSON.stringify(out.scope));
    if (out.scope.activities !== 2 || out.scope.warehouses !== 2 || out.scope.memberships !== 2) throw new Error('struktura: ' + JSON.stringify(out.scope));
    if (M.S.memberships.length !== 2 || M.S.role !== 'manager') throw new Error('memberships/role: ' + JSON.stringify(M.S.memberships) + '/' + M.S.role);
    if (out.rows.documents !== 1) throw new Error('dokumentet: ' + JSON.stringify(out.rows));
    if (M.S.companyId !== 'all') throw new Error('skopa e vjetër s’u pastër: ' + M.S.companyId);
    // çdo pamje, për çdo tenant real (dhe për rreshta lokalë pa firmë → rruga ghost)
    const views = Object.keys(M.RENDERERS);
    const scopes = [['all', 'all'], [C1, 'all'], [C1, 'aa'], [C2, 'bb'], ['c1', 'all']];
    for (const v of views) for (const [c, a] of scopes) {
      M.S.companyId = c; M.S.activityId = a;
      let h = ''; try { h = M.RENDERERS[v](); } catch (e) { throw new Error(v + ' [' + c + '/' + a + ']: ' + (e && e.message)) }
      if (!h || h.length < 200) throw new Error(v + ' → HTML ' + (h ? h.length : 'null'));
      if (/undefined|NaN|\[object Object\]/.test(h)) throw new Error(v + ' ka ' + ((h.match(/.{0,50}(undefined|NaN).{0,20}/) || [''])[0]));
    }
    // ndërruesi i gjeneruar: opsionet = tenantët realë + titulli tregon burimin
    M.S.companyId = C2; M.S.activityId = 'all';
    M.renderShell();
    const sc = document.getElementById('selCompany');
    if (!/value="all"/.test(sc.innerHTML) || sc.innerHTML.indexOf('value="' + C1 + '"') < 0 || sc.innerHTML.indexOf('value="' + C2 + '"') < 0) throw new Error('opsionet: ' + sc.innerHTML.slice(0, 200));
    if (/value="c1"/.test(sc.innerHTML)) throw new Error('ndërruesi mban ende kompanitë lokale');
    if (!/☁ 2 tenantë/.test(sc.innerHTML)) throw new Error('opsioni i grupit: ' + sc.innerHTML.slice(0, 120));
    if (!/Demo Retail sh\.p\.k\./.test(sc.innerHTML)) throw new Error('emri real s’shfaqet: ' + sc.innerHTML.slice(0, 160));
    if (sc.value !== C2) throw new Error('vlera e ndërruesit: ' + sc.value + ' ≠ ' + C2);
    if (!/Kompanitë vijnë nga regjistri i kompanive/.test(String(sc.title || ''))) throw new Error('title: ' + sc.title);
    const subt = String(document.getElementById('subtitle').textContent || '');
    if (!/Demo Retail sh\.p\.k\./.test(subt)) throw new Error('nëntitulli nuk merr emrin real: ' + subt);
    if (/Grupi LALA/.test(subt)) throw new Error('nëntitulli mban emrin e modelit: ' + subt);
    // pa hyrje: struktura hiqet dhe lista lokale kthehet (asnjë gjurmë UUID në ndërrues)
    const rr = M.sbRestoreScope();
    if (!rr.ok || sbScopeIds() !== before) throw new Error('rikthim: ' + JSON.stringify(rr) + ' · ' + sbScopeIds());
    M.renderShell();
    if (/value="5417530c/.test(document.getElementById('selCompany').innerHTML)) throw new Error('UUID e cloud-it mbeti në ndërrues pas daljes');
    return 'ok: ' + views.length + ' pamje × ' + scopes.length + ' skope · ' + (sc.innerHTML.match(/value="/g) || []).length + ' opsione · burimi ' + M.SB_SCOPE.source;
  } finally {
    M.sbSet(null); globalThis.window.__sbClient = null;
    if (M.SB_SCOPE.source === 'bazë') M.sbRestoreScope();
    M.S.companyId = snap.companyId; M.S.activityId = snap.activityId; sbRestore(snap);
    try { M.renderShell() } catch (e) { }
  }
});

await t('SB: AutoPilot→cloud — sbPatch dhe hartimi rregull→tabelë (inert pa ready)', async () => {
  const snap = sbSnap();
  const stub = sbStub({ documents: [SB_ROW], goods_receipts: [{ id: 'r1', company_id: 'c1' }] });
  try {
    if (typeof window.__sbAutoAfter !== 'function') throw new Error('window.__sbAutoAfter s’është funksion');
    if (typeof M.__sbRtApi.auto !== 'function') throw new Error('AutoPilot.supabase.rt.auto mungon');
    // (a) pa konfigurim → mbyllje e qetë (s’ka shkrim)
    M.sbSet(null);
    const r0 = await M.sbPatch('documents', 'x', { status: 'posted' });
    if (r0.ok !== false || !/lokal/.test(r0.reason)) throw new Error('pa konfigurim: ' + JSON.stringify(r0));
    // (b) vetëm tabelat ready; përditësim i pjesshëm, jo upsert
    //     (sbSet e pastron window.__sbClient → stub-i vendoset PAS tij, përndryshe thirret ngarkuesi i SDK)
    M.sbSet({ url: 'https://ref.supabase.co', anonKey: 'sb_publishable_ABC', ready: ['documents'] });
    globalThis.window.__sbClient = stub.cli;
    const rb = await M.sbPatch('articles', 'a1', { name: 'x' });
    if (rb.ok !== false || !/ready/.test(rb.reason)) throw new Error('tabelë lokale: ' + JSON.stringify(rb));
    const rn = await M.sbPatch('documents', '', { status: 'posted' });
    if (rn.ok !== false || !/pa id/.test(rn.reason)) throw new Error('pa id: ' + JSON.stringify(rn));
    const ok = await M.sbPatch('documents', '7c9e6679-7425-40de-944b-e07fc1f90ae7', { status: 'posted' });
    if (!ok.ok || ok.rows !== 1 || ok.id !== '7c9e6679') throw new Error('patch: ' + JSON.stringify(ok));
    const ups = stub.log.filter(x => x.kind === 'upsert').length, upd = stub.log.filter(x => x.kind === 'update');
    if (ups) throw new Error('u bë upsert (duhet PATCH): ' + ups);
    if (upd.length !== 1 || upd[0].table !== 'documents' || upd[0].patch.status !== 'posted') throw new Error('log: ' + JSON.stringify(upd));
    // (c) hartimi rregull → tabelë
    stub.log.length = 0;
    const a1 = await M.sbAutoAfter('post-hc', { id: '7c9e6679-7425-40de-944b-e07fc1f90ae7', status: 'posted' });
    if (!a1.ok) throw new Error('post-hc: ' + JSON.stringify(a1));
    if (!/reviewed_at/.test(JSON.stringify(stub.log))) throw new Error('pa review_at: ' + JSON.stringify(stub.log));
    const a2 = await M.sbAutoAfter('ask-inv', { id: 'r1', note: 'kërkesë' });
    if (a2.ok !== false || !/lokal/.test(a2.reason)) throw new Error('ask-inv pa ready: ' + JSON.stringify(a2));
    const a3 = await M.sbAutoAfter('vat-close', { id: 'z' });
    if (a3.ok !== false || !/s’ka kolonë/.test(a3.reason)) throw new Error('rregull pa hartë: ' + JSON.stringify(a3));
    // (d) me goods_receipts ready → shkruan match/note
    M.sbSet({ url: 'https://ref.supabase.co', anonKey: 'sb_publishable_ABC', ready: ['documents', 'goods_receipts'] });
    globalThis.window.__sbClient = stub.cli;
    stub.log.length = 0;
    const a4 = await M.sbAutoAfter('diff-ok', { id: 'r1', note: 'Diferenca ≤5% u pranua nga AutoPilot' });
    if (!a4.ok || a4.table !== 'goods_receipts') throw new Error('diff-ok: ' + JSON.stringify(a4));
    if (!/match/.test(JSON.stringify(stub.log))) throw new Error('pa match: ' + JSON.stringify(stub.log));
    // (e) gabimi i RLS nuk thithet: arsyen e shohim, dhe faqja s’ndalohet
    globalThis.window.__sbClient = { auth: { getUser: async () => ({ data: { user: { id: 'u', email: 'x@y.al' } } }), getSession: async () => ({ data: { session: { access_token: 'T' } } }) }, from: () => ({ update: () => ({ eq: () => ({ select: () => Promise.resolve({ error: { message: 'new row violates row-level security policy for table "goods_receipts"' } }) }) }) }) };
    const a5 = await M.sbAutoAfter('ask-inv', { id: 'r1', note: 'x' });
    if (a5.ok !== false || !/row-level security/.test(a5.reason)) throw new Error('RLS: ' + JSON.stringify(a5));
    return 'ok: 5 grupe · ' + Object.keys(M.SB_AUTO_MAP).join('/') + ' · PATCH (pa upsert) · RLS njoftohet';
  } finally {
    globalThis.window.__sbClient = null; M.sbSet(null); sbRestore(snap);
  }
});

await t('HOSTIM: lidhja AutoPilot→cloud është hook, jo varësi', () => {
  const h = sbHtml();
  const i0 = h.indexOf('const AUTO_RULES='), i2 = h.indexOf('/* ===================== SHTRESA E SUPABASE');
  const eng = h.slice(i0, i2);
  if (!/typeof window.__sbAutoAfter==='function'/.test(eng)) throw new Error('bërthama s’provon hook-un ekzistues');
  if (/await window.__sbAutoAfter/.test(eng)) throw new Error('bërthama e bllokon veten pas shkrimit cloud');
  if (!/p\.catch\(\(\)=>\{\}\)/.test(eng)) throw new Error('premtim i papaftuar (unhandled rejection)');
  if (/sbPatch\(|sbWrite\(|sbCall\(/.test(eng)) throw new Error('motori thërret shtresën direkt (duhet vetëm përmes hook-ut)');
  if (h.indexOf('async function sbPatch(') < 0 || h.indexOf('window.__sbAutoAfter = (id, obj) => sbAutoAfter(id, obj)') < 0) throw new Error('shtresa pa sbPatch/hook');
  const m = h.slice(h.indexOf('const SB_AUTO_MAP'), h.indexOf('async function sbAutoAfter'));
  if (m.length < 200) throw new Error('SB_AUTO_MAP: ' + m.length + ' kark');
  if (!/status:/.test(m) || !/match: 'ok'/.test(m) || !/slice\(0, 300\)/.test(m)) throw new Error('hartimi:\n' + m.slice(0, 200));
  if (/documents.*match|goods_receipts.*status/.test(m)) throw new Error('hartimi vendos kolona të tabelës tjetër');
  return 'ok: hook në bërthamë · ' + (m.match(/table: '/g) || []).length + ' përkatësi · ' + eng.length + ' kark motorri';
});

await t('HOSTIM: kontrata e shumë-kompanisë — strukturë nga baza, forma pa "c1" të fiksuar', () => {
  const h = sbHtml();
  const at = (needle, from) => h.indexOf(needle, from || 0);
  // (1) radha e ekzekutimit: struktura PARA të dhënave të biznesit (përndryshe filtri i parë do ishte bosh)
  const iLoad = at('async function sbLoad('), iScope = at('const sc = await sbLoadScope(cl)'), iRem = at('S.remote = { at:');
  if (iLoad < 0 || iScope < 0 || iRem < 0 || !(iLoad < iScope && iScope < iRem)) throw new Error('radha: sbLoad=' + iLoad + ' scope=' + iScope + ' remote=' + iRem);
  // (2) SB_SCOPE deklarohet para përdorimit të parë (const → rendi i gabuar do të jepte TDZ)
  const iDecl = at('const SB_SCOPE =');
  if (iDecl < 0 || iDecl > iScope) throw new Error('SB_SCOPE deklarohet pas përdorimit');
  // (3) dalja dhe heqja e lidhjes pastrojnë strukturën reale
  const iOut = at('async function sbSignOut()');
  if (iOut < 0 || at('sbRestoreScope()', iOut) < 0 || at('sbRestoreScope()', iOut) - iOut > 700) throw new Error('sbSignOut pa sbRestoreScope');
  const iWire = at('off.onclick = () => {');
  if (iWire < 0 || !/sbSet\(null\)/.test(h.slice(iWire, iWire + 400))) throw new Error('butoni «Hiq lidhjen» pa pastrim strukture');
  // (4) kartela e Migrimi raporton burimin e strukturës + butonin e farës
  for (const need of ['Struktura:', 'st.scope.source', 'btnSbScope', 'scope: SB_SCOPE']) if (at(need) < 0) throw new Error('mungon: ' + need);
  // (5) bërthama: rrëzimet e co/act/wh + ndërrues i gjeneruar (pa emra të fiksuar 'LALA')
  if (!/const ghost=\(id,pre\)=>/.test(h)) throw new Error('rrëzimi ghost nuk ekziston');
  for (const f of ['co', 'act', 'wh']) {
    const m = h.match(new RegExp('const ' + f + '=id=>[^\\n]*'));
    if (!m || !/ghost\(/.test(m[0])) throw new Error(f + '() pa rrëzim: ' + (m && m[0]));
  }
  if (at('sbScopeCounts()') < 0 || at('sc.title=') < 0) throw new Error('ndërruesi nuk tregon numëruesin/burimin');
  if (/scopeName=S\.companyId==='all'\?'Grupi LALA/.test(h)) throw new Error('etiketa e fiksuar «Grupi LALA» ka mbetur');
  // (6) asnjë URL e instancës, asnjë sekret, asnjë localStorage në tekstin e shtresës
  const blk = h.slice(at('/* ── 3d.'), at('const __sbScopeApi'));
  if (blk.length < 1500) throw new Error('blloku 3d: ' + blk.length + ' kark');
  if (/supabase\.co|eyJ|create table|alter table|GRANT /.test(blk)) throw new Error('blloku 3d ka gjurmë konfigurimi/SQL');
  if (/localStorage/.test(blk)) throw new Error('struktura s’duhet të mbështetet në localStorage');
  // (7) kontrata e objektit që merr sipas nga window.AutoPilot
  if (at('__sbScopeApi') < 0 || at('window.__sbScope = __sbScopeApi') < 0) throw new Error('window.__sbScope s’eksportohet');
  if (!/scope: \(\) => SB_SCOPE/.test(h)) throw new Error('__sbRtApi pa scope');
  // (8) asnjë firmë e fiksuar si parazgjedhje forme: format marrin defCo() (në cloud tenantët janë UUID)
  if (/S\.companyId==='all'\?'c1'/.test(h)) throw new Error('parazgjedhje e fiksuar ka mbetur: ' + ((h.match(/.{0,60}all'\?\'c1\'.{0,30}/) || [''])[0]));
  const iDef = at('const defCo=');
  if (iDef < 0 || iDef > at('function scopeDocs')) throw new Error('defCo() nuk e parashtron përdoruesin e parë');
  const nDef = (h.match(/defCo\(\)/g) || []).length;
  if (nDef < 9) throw new Error('defCo() përdoret ' + nDef + ' herë (pritej ≥9)');
  if (at("mob.wh=whs[0].id") < at('if(!whs.length)mob.wh=null')) throw new Error('ekrani i magazinierit pa rojë për tenant pa magazina');
  return 'ok: 9 pika kontracti · bllok 3d ' + blk.length + ' kark · defCo ×' + nDef + ' · ' + sbScopeIds();
});

/* ════ 13. §20 — QENDRA E AUTOMATIZIMEVE (ekonomist / jurist / magazinier) ════ */
const autoSnap = () => ({ docs: JSON.parse(JSON.stringify(M.S.docs)), receipts: JSON.parse(JSON.stringify(M.S.receipts)),
  audit: M.S.audit.slice(), batches: M.S.batches.slice(), autonomy: M.S.autonomy, companyId: M.S.companyId, activityId: M.S.activityId, view: M.S.view });
const autoBack = (o) => { M.S.docs = o.docs; M.S.receipts = o.receipts; M.S.audit = o.audit; M.S.batches = o.batches; M.S.autonomy = o.autonomy; M.S.companyId = o.companyId; M.S.activityId = o.activityId; M.S.view = o.view; M.save(); };
const autoIds = rid => (M.AUTO_RULES.find(r => r.id === rid) || { f: () => [] }).f(M.autoCtx()).map(x => x.id);

await t('AUTO: rregullat janë të mbyllura (filter + shkallë + veprim) dhe skopa e ndjek', () => {
  const R = M.AUTO_RULES;
  if (R.length < 9) throw new Error('rregulla: ' + R.length + ' (pritej ≥9)');
  const roles = new Set(['Ekonomist', 'Jurist', 'Magazinier']);
  const ids = new Set();
  for (const r of R) {
    for (const k of ['id', 'role', 't', 'why', 'f', 'run']) if (!(k in r)) throw new Error(r.id + ' pa ' + k);
    if (ids.has(r.id)) throw new Error('id i përsëritur: ' + r.id); ids.add(r.id);
    if (!roles.has(r.role)) throw new Error('rol i panjohur: ' + r.role);
    if (r.noRun && r.run !== null) throw new Error(r.id + ': noRun kërkon run:null');
    if (!r.noRun && typeof r.run !== 'function') throw new Error(r.id + ': pa run dhe pa noRun');
    if (typeof r.f !== 'function') throw new Error(r.id + ': filter f');
    if (!/^⚡|^[a-z0-9-]+$/.test(r.id)) throw new Error('id i parregullt: ' + r.id);
  }
  // çdo rregull gjen punë në të dhënat bazë (përndryhes është dekorativ)
  M.S.companyId = 'all'; M.S.activityId = 'all';
  const g = M.autoItems();
  if (g.length < 4) throw new Error('rregulla me punë: ' + g.length);
  const tot = g.reduce((t, x) => t + x.items.length, 0);
  if (tot < 5) throw new Error('rreshta pune: ' + tot);
  // skopa: ndërrimi i kompanisë ndan edhe punën e rolet
  M.S.companyId = 'c2';
  const only2 = M.autoItems();
  for (const x of only2) for (const it of x.items) {
    if (it.company_id && it.company_id !== 'c2') throw new Error(x.rule.id + ' solli rresht të kompanisë ' + it.company_id);
  }
  const t2 = only2.reduce((t, x) => t + x.items.length, 0);
  if (t2 >= tot) throw new Error('skopa c2 s’ngushton punën: ' + t2 + ' / ' + tot);
  // determinizmi: e njëjta gjendje → e njëjta listë
  M.S.companyId = 'all';
  const a1 = M.autoItems().map(x => x.rule.id + ':' + x.items.length).join(','), a2 = M.autoItems().map(x => x.rule.id + ':' + x.items.length).join(',');
  if (a1 !== a2) throw new Error('scan i pasigurt: ' + a1 + ' ≠ ' + a2);
  return 'ok: ' + R.length + ' rregulla (' + [...roles].join('/') + ') · ' + tot + ' rreshta pune · ' + g.length + ' rregulla me punë · skopa c2 → ' + t2;
});

await t('AUTO: ekzekutimi ndryshon vetëm objektivin dhe lë gjurmë në audit', () => {
  const snap = autoSnap();
  try {
    M.S.companyId = 'all'; M.S.activityId = 'all'; M.S.autonomy = 3; M.S.view = 'auto';
    const g = M.autoItems().find(x => x.rule.run);
    if (!g) throw new Error('asnjë rregull me veprim në të dhënat bazë (' + M.autoItems().length + ' rregulla)');
    const rid = g.rule.id, before = autoIds(rid), obj0 = JSON.stringify(g.items[0]), id0 = g.items[0].id;
    const n0 = M.S.audit.length, doc0 = M.S.docs.length, rec0 = M.S.receipts.length;
    const r = M.autoExec(rid, 0);
    if (!r.ok) throw new Error('ekzekutimi: ' + JSON.stringify(r));
    if (M.S.audit.length !== n0 + 1) throw new Error('audit: ' + (M.S.audit.length - n0) + ' rreshta të rinj');
    if (!new RegExp('^⚡ ' + rid + ' · ').test(M.S.audit[0].what)) throw new Error('gurma: ' + M.S.audit[0].what);
    if (M.S.docs.length < doc0) throw new Error('dokumente u humbën: ' + doc0 + ' → ' + M.S.docs.length);
    const grew = (M.S.docs.length - doc0) + (M.S.receipts.length - rec0);
    if (grew > 1) throw new Error('u shtuan ' + grew + ' objekte (pritej 0-1, vetëm link-gr)');
    const coll = [...M.S.docs, ...M.S.receipts, ...M.S.batches, ...M.S.moves].find(x => x.id === id0);
    if (!coll) throw new Error('objektivi nuk u gjet pas ekzekutimit');
    // efekti duhet të jetë i matshëm: ose objekti ndryshon, ose krijohet një dokument i ri (link-gr)
    if (JSON.stringify(coll) === obj0 && grew !== 1) throw new Error('as objektivi s’ndryshoi, as u krijua rresht: ' + rid);
    if (autoIds(rid).length !== before.length - 1) throw new Error('radha s’u shkurtua: ' + autoIds(rid).length + ' (para ' + before.length + ')');
    if (M.autoDoneToday() < 1) throw new Error('numërimi i veprimeve të sotme: ' + M.autoDoneToday());
    // ekzekutim i dytë mbi të njëjtin objekt → refuzohet (radha u shkurtua, s’ka duplikim)
    if (autoIds(rid).indexOf(before[0]) >= 0) throw new Error('objektivi u kthye në radhë');
    const again = M.autoExec(rid, before.length);   // indeks përtej fundit pas shkurtimit
    if (again.ok || !/trajtua tashmë/.test(again.why)) throw new Error('rishikimi: ' + JSON.stringify(again));
    // gabim i qëllimshëm: rregull ekzistues pa veprim → njoftim
    const nr = M.AUTO_RULES.find(x => x.noRun);
    const r3 = M.autoExec(nr.id, 0);
    if (r3.ok || !/vetëm njoftim/.test(r3.why)) throw new Error('njoftim u ekzekutua: ' + JSON.stringify(r3));
    const r4 = M.autoExec('rregull-qe-s-ekziston', 0);
    if (r4.ok) throw new Error('id fantazmë u pranoa');
    return 'ok: ' + rid + ' ' + before.length + ' → ' + autoIds(rid).length + ' rreshta · audit +' + (M.S.audit.length - n0) + ' · ' + M.S.audit[0].what.slice(0, 54);
  } finally { autoBack(snap); }
});

await t('AUTO: dyert e autonomisë — L0 asgjë, L1 vetëm propozimet, L2 auto-regjistrimet', () => {
  const snap = autoSnap();
  try {
    M.S.companyId = 'all'; M.S.activityId = 'all';
    const autoR = M.AUTO_RULES.find(r => r.auto && r.run), prop = M.AUTO_RULES.find(r => !r.auto && r.run);
    if (!autoR || !prop) throw new Error('mungon rregull auto ose propozim');
    for (const lvl of [0, 1, 2, 3]) {
      M.S.autonomy = lvl;
      const ca = M.autoCan(autoR), cp = M.autoCan(prop);
      if (ca !== (lvl >= 2)) throw new Error('L' + lvl + ': auto=' + ca);
      if (cp !== (lvl >= 1)) throw new Error('L' + lvl + ': propozim=' + cp);
      const hasA = autoIds(autoR.id).length > 0, hasP = autoIds(prop.id).length > 0;
      const ra = M.autoExec(autoR.id, 0), rp = M.autoExec(prop.id, 0);
      if (ra.ok !== (lvl >= 2 && hasA)) throw new Error('L' + lvl + ' auto ekzekutoi: ' + JSON.stringify(ra));
      if (rp.ok !== (lvl >= 1 && hasP)) throw new Error('L' + lvl + ' propozim ekzekutoi: ' + JSON.stringify(rp));
      if (!ra.ok && hasA && lvl < 2 && !/autonomia L/.test(ra.why)) throw new Error('arsye (L' + lvl + '): ' + ra.why);
      if (!rp.ok && hasP && lvl < 1 && !/autonomia L/.test(rp.why)) throw new Error('arsye propozim (L' + lvl + '): ' + rp.why);
    }
    // autoRunAll: në L1 s’lëviz asgjë; në L3 kryen çdo rregull auto deri në bosh
    M.S.autonomy = 1;
    const a1n = M.S.audit.length;
    const s1 = M.autoRunAll();
    if (s1.ran !== 0 || M.S.audit.length !== a1n) throw new Error('L1: ' + JSON.stringify(s1) + ' · audit +' + (M.S.audit.length - a1n));
    const propBefore = autoIds(prop.id).length;
    M.S.autonomy = 3;
    const s3 = M.autoRunAll();
    if (!(s3.ran > 0)) throw new Error('L3 s’kryeri asgjë: ' + JSON.stringify(s3));
    for (const r of M.AUTO_RULES) if (r.auto && r.run && M.autoCan(r)) {
      const left = r.f(M.autoCtx()).length;
      if (left !== 0) throw new Error(r.id + ' la ' + left + ' rreshta pas ekzekutimit');
    }
    // propozimet mbeten të hapura (s’i mbyll autoRunAll)
    if (autoIds(prop.id).length !== propBefore) throw new Error('autoRunAll u mbylli propozimet (' + propBefore + ' → ' + autoIds(prop.id).length + ')');
    return 'ok: L0 0 · L1 ' + (s1.ran) + ' · L3 ' + s3.ran + ' veprime · propozimi ' + prop.id + ' ende ' + autoIds(prop.id).length + ' radhë';
  } finally { autoBack(snap); }
});

await t('AUTO: pamja 17 — regjistrim, badge në nav, butona që thërrasin autoTap', () => {
  const snap = autoSnap();
  try {
    M.S.companyId = 'all'; M.S.activityId = 'all'; M.S.autonomy = 2; M.S.view = 'auto';
    const nav = M.VIEWS.find(v => v.id === 'auto');
    if (!nav) throw new Error('VIEWS pa „auto”');
    if (!/^⚡\s/.test(nav.label)) throw new Error('etiketa: ' + nav.label);
    if (typeof nav.badge !== 'function') throw new Error('badge mungon');
    if (M.RENDERERS.auto !== M.vAuto) throw new Error('RENDERERS.auto nuk tregon vAuto');
    M.renderShell();
    const n = M.autoCount();
    const navHtml = String(document.getElementById('nav').innerHTML || '');
    if (!/Automatizimet/.test(navHtml)) throw new Error('nav pa pamjen: ' + navHtml.slice(0, 80));
    if (n > 0 && navHtml.indexOf('>' + n + '<') < 0) throw new Error('badge ' + n + ' s’shfaqet në nav');
    const h = M.vAuto();
    for (const need of ['Rreshta të hapur pune', 'Kryhen pa njeri', 'Kërkojnë një klikim', 'U kryen sot', 'autoTap(', 'Ç’ka bërë sistemi'])
      if (h.indexOf(need) < 0) throw new Error('mungon: ' + need);
    if (n > 0 && h.indexOf('Ekzekuto gjithçka të sigurt (' + n + ')') < 0) throw new Error('butoni i numëruar: ' + n);
    // L1 → karta e bllokimit, jo butonat e gjelbër
    M.S.autonomy = 1; const h1 = M.vAuto();
    if (h1.indexOf('bllokuar nga autonomia') < 0) throw new Error('L1 pa tregim bllokimi');
    if (h1.indexOf('Ngrit në L2') < 0) throw new Error('L1 pa udhëzimin për ngritje');
    M.S.autonomy = 2;
    // asnjë rrugë ku butonat thërrasin veprime të panjohura
    const calls = [...h.matchAll(/onclick="([a-zA-Z_$][\w$]*)\(/g)].map(m => m[1]);
    const known = new Set(['autoTap', 'autoRunAll', 'render', 'go', 'showDoc', 'showArticle', 'S']);
    for (const c of new Set(calls)) if (!known.has(c)) throw new Error('onclick i panjohur: ' + c + '()');
    if (/autoExec\('/.test(h)) throw new Error('butonat duhet të thërrasin autoTap (me toast + rifreskim)');
    if (/undefined|NaN|\[object Object\]/.test(h)) throw new Error('pamja ka: ' + ((h.match(/.{0,44}(undefined|NaN).{0,14}/) || [''])[0]));
    return 'ok: ' + M.VIEWS.length + ' pamje · badge ' + n + ' · ' + new Set(calls).size + ' lloje veprimesh · ' + h.length + ' kark';
  } finally { autoBack(snap); }
});

await t('HOSTIM: kontrata e motorrit — pa rrjet, pa sekrete, me mbrojtje nga përsëritjet', () => {
  const h = sbHtml();
  const i0 = h.indexOf('const AUTO_RULES='), i1 = h.indexOf('function vAuto(){'), i2 = h.indexOf('/* ===================== SHTRESA E SUPABASE');
  if (i0 < 0 || i1 < 0 || i2 < 0 || !(i0 < i1 && i1 < i2)) throw new Error('rendi: rules=' + i0 + ' vAuto=' + i1 + ' seam=' + i2);
  const eng = h.slice(i0, i2);
  // (a) motori s’bën kurrë rrjet vetë (shkrimet shkojnë nëpër sbWrite/sbCall, kur të aktivizohen)
  if (/fetch\(|XMLHttpRequest|localStorage\.setItem|\.upsert\(/.test(eng)) throw new Error('motori preket direkt me rrjet/ruajtje');
  // (b) pa emra kompanish/fjalëkalime/UUID të fiksuar
  if (/LALA COMPANY|Green Life|autopilot\.al|supabase\.co|eyJ/.test(eng)) throw new Error('motori mban emra/sekrete të fiksuar');
  if (/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/.test(eng)) throw new Error('UUID e fiksuar në rregulla');
  // (c) mbrojtjet e numërimit: prag 60 përsëritjeje + kontroll `left !== 0` në test
  if (!/for\(let k=0;k<400;k\+\+\)/.test(eng)) throw new Error('autoRunAll pa kapak përsëritjeje');
  // (d) dyert e autonomisë janë në kod, jo vetëm në UI
  if (!/const need=r\.auto\?2:1/.test(eng)) throw new Error('autoExec pa pragun e autonomisë');
  if (!/autoCan\(r\)\{return !!r\.run&&S\.autonomy>=\(r\.auto\?2:1\)/.test(eng)) throw new Error('autoCan s’përputhet me autoExec');
  // (e) gjurma: të gjitha veprimet shkruajnë në audit me prefiks ⚡
  if (!/audit\('⚡ '\+id/.test(eng)) throw new Error('autoExec pa gjurmë audit');
  if (!/filter\(a=>a\.what&&\/\^⚡\//.test(eng)) throw new Error('pamja pa filtër të gjurmës');
  // (f) regjistrimet
  if (!/\{id:'auto',label:'⚡ Automatizimet',badge:\(\)=>autoCount\(\)\}/.test(h)) throw new Error('VIEWS: regjistrim i pamjes 17');
  if (!/auto:vAuto/.test(h)) throw new Error('RENDERERS pa auto:vAuto');
  if (!/function autoTap\(id,i\)/.test(eng)) throw new Error('autoTap mungon');
  // (g) rregujtë me veprim kanë objektiva realë (jo vetëm tekste)
  for (const rid of ['post-hc', 'link-gr', 'ask-inv', 'diff-ok', 'late-pay', 'legal-case'])
    if (!new RegExp("id:'" + rid + "'").test(eng)) throw new Error('rregull mungon: ' + rid);
  const n = (eng.match(/role:'/g) || []).length;
  if (n < 10) throw new Error('rregulla: ' + n);
  return 'ok: ' + n + ' rregulla · motor ' + eng.length + ' kark · 7 pika kontracti · rrjet: 0';
});
