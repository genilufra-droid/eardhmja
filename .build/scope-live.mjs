/* Multi-company me të dhëna REALË: të njëjtat 4 kërkesa që bën `sbLoadScope` + e njëjta
   funksion i faqes (`sbApplyScope`) xhirohen mbi rreshtat që RLS u jep 4 përdoruesve.
   Asnjë rishkrim logjike: moduli i faqes ngarkohet me të njëjtën EXPORTS që përdor
   tests/proto-test.mjs, prandaj matet kodi i dërguar, jo një zëvendësues.
   Përdorimi: DEMO_PW=$(cat /tmp/demopw) node .build/scope-live.mjs                     */
import { readFileSync, writeFileSync } from 'node:fs';

const U = 'https://uqwcccvhihwzegntoikj.supabase.co';
const K = 'sb_publishable_zaOsXwN-ZLC6xkOmwxMsUA_xk_C6Rbs';   // anon key publik (është në repo)
const PW = process.env.DEMO_PW || (console.error('Mungon DEMO_PW'), process.exit(2));

const rest = (path, tok, init = {}) => fetch(U + path, {
  ...init,
  headers: Object.assign({ apikey: K, ...(tok ? { Authorization: 'Bearer ' + tok } : {}), 'content-type': 'application/json' }, init.headers || {}),
});
const login = async (email) => {
  const r = await rest('/auth/v1/token?grant_type=password', '', { method: 'POST', body: JSON.stringify({ email, password: PW }) });
  const j = await r.json();
  if (!j.access_token) throw new Error('hyrja ' + email + ': ' + JSON.stringify(j).slice(0, 140));
  return j;
};
/** të njëjtat kolona si te .build/sbseam.js (që të mos matet një kontratë tjetër) */
async function q(tok, table, cols) {
  const r = await rest('/rest/v1/' + table + '?select=' + encodeURIComponent(cols) + '&limit=2000', tok);
  if (!r.ok) throw new Error(table + ' → HTTP ' + r.status + ' ' + (await r.text()).slice(0, 120));
  return r.json();
}

/* ── ngarkesa e modulit të faqes (shim minimal, si te runner-i i testeve) ── */
const html = readFileSync('/home/user/index.html', 'utf8');
const code = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const exp = readFileSync('/home/user/tests/proto-test.mjs', 'utf8').match(/const EXPORTS = `([\s\S]*?)`;/)[1];
if (!/sbApplyScope/.test(exp)) throw new Error('EXPORTS e runner-it s’përfshin sbApplyScope → xhiro splice-tests.py');
writeFileSync('/tmp/app-eval.mjs', code + exp);
const els = new Map();
const mk = (id) => ({
  id, innerHTML: '', textContent: '', value: '', scrollTop: 0, scrollHeight: 0, disabled: false,
  classList: { add() { }, remove() { }, contains: () => false }, files: [], style: {}, href: '',
  download: '', click() { }, oninput: null, remove() { }, appendChild() { }, checked: false,
  focus() { }, blur() { }, select() { }, scrollIntoView() { }, addEventListener() { }, querySelectorAll: () => [],
});
globalThis.document = { getElementById: (id) => { if (!els.has(id)) els.set(id, mk(id)); return els.get(id) }, createElement: mk, addEventListener() { }, querySelectorAll: () => [], body: { appendChild() { }, removeChild() { } } };
globalThis.window = { addEventListener() { } };
globalThis.navigator = { userAgent: 'node-live' };
const store = new Map();
globalThis.localStorage = { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };
globalThis.confirm = () => true; globalThis.alert = async () => { };
globalThis.Blob = class { constructor(p) { this.parts = p } };
globalThis.URL.createObjectURL = () => 'blob:x'; globalThis.URL.revokeObjectURL = async () => { };
const M = await import('/tmp/app-eval.mjs');

const RES = [];
const tick = (label, ok, detail) => { RES.push({ label, ok, detail }); console.log((ok ? ' ✓ ' : ' ✗ ') + label.padEnd(58) + ' → ' + detail) };

/* ── 1) katër përdorues, të njëjtat 4 kërkesa ── */
const USERS = {
  menaxhere: 'menaxhere@autopilot.al',   // manager në A + B
  pronare: 'pronare@autopilot.al',     // owner në A + B
  kontabilitet: 'kontabilitet@autopilot.al', // accountant, A vetëm
  marketing: 'marketing@autopilot.al',  // manager te B, A s’ekziston për të
  magaziniere: 'magaziniere@autopilot.al', // warehouse te A (shkruan te goods_receipts)
};
const data = {};
for (const [key, email] of Object.entries(USERS)) {
  const s = await login(email);
  const tok = s.access_token;
  const [mem, co, acts, whs] = await Promise.all([
    q(tok, 'memberships', 'company_id,role,activity_id,warehouse_id'),
    q(tok, 'companies', 'id,name,nipt,easypos_token_ref'),
    q(tok, 'activities', 'id,company_id,name,nace'),
    q(tok, 'warehouses', 'id,company_id,name'),
  ]);
  data[key] = { tok, mem, co, acts, whs };
  console.log('· ' + key.padEnd(13) + ' memberships ' + mem.length + ' · companies ' + co.length + ' · activities ' + acts.length + ' · warehouses ' + whs.length);
}

const A = data.menaxhere.co.find(c => c.name.includes('AutoPilot'));
const B = data.menaxhere.co.find(c => c.name.includes('Retail'));
if (!A || !B) throw new Error('dy tenantët demo s’u gjetën në `companies`: ' + data.menaxhere.co.map(c => c.name).join(', '));

tick('menaxhere (A+B) shikon 2 kompani nga RLS', data.menaxhere.co.length === 2, data.menaxhere.co.map(c => c.name).join(' + '));
tick('kontabilitet (A) shikon VETËM A', data.kontabilitet.co.length === 1 && data.kontabilitet.co[0].id === A.id, data.kontabilitet.co.map(c => c.name).join(',') || '(asnjë)');
tick('marketing (B) shikon VETËM B', data.marketing.co.length === 1 && data.marketing.co[0].id === B.id, data.marketing.co.map(c => c.name).join(',') || '(asnjë)');
tick('pronare (A+B) ka anëtarësime në të dyja tenantët', new Set(data.pronare.mem.map(m => m.company_id)).size === 2, data.pronare.mem.length + ' rreshta · rolet ' + [...new Set(data.pronare.mem.map(m => m.role))].join('/'));
tick('companies = projektioni i memberships (çdo përdorues)', Object.entries(data).every(([k, d]) => { const a = new Set(d.co.map(c => c.id)), b = new Set(d.mem.map(m => m.company_id)); return b.size >= a.size && [...a].every(x => b.has(x)) }), Object.entries(data).map(([k, d]) => k + ':' + d.co.length + '/' + d.mem.length).join(' · '));

/* ── 2) funksioni i faqes mbi rreshtat realë (për çdo përdorues) ── */
const before = M.COMPANIES.map(c => c.id).join(',');
M.S.companyId = 'c1'; M.S.activityId = 'a1';
for (const [key, d] of Object.entries(data)) {
  const r = M.sbApplyScope(d.co, d.acts, d.whs, d.mem);
  const expect = d.co.length;
  tick('sbApplyScope · ' + key, r.ok && M.COMPANIES.length === expect,
    'COMPANIES=' + M.COMPANIES.length + ' · ACTIVITIES=' + M.ACTIVITIES.length + ' · WAREHOUSES=' + M.WAREHOUSES.length + ' · hidden=' + r.hidden + ' · skopa ' + (M.S.companyId === 'all' ? '"all"' : M.S.companyId));
}
// struktura e menaxherit (A+B) për kontrollet e mëposhtme — të mos matet rasti i fundit të loop-i
M.sbRestoreScope();
const ra = M.sbApplyScope(data.menaxhere.co, data.menaxhere.acts, data.menaxhere.whs, data.menaxhere.mem);
tick('menaxhere: 2 tenantë në strukturë', ra.ok && M.COMPANIES.length === 2, 'COMPANIES=' + M.COMPANIES.length + ' · ACTIVITIES=' + M.ACTIVITIES.length + ' · WAREHOUSES=' + M.WAREHOUSES.length);
tick('skopa lokale c1 u pastër automatikisht', M.S.companyId === 'all' && M.S.activityId === 'all', M.S.companyId + '/' + M.S.activityId);
tick('emrat në ndërrues janë ata të bazës', M.COMPANIES.every(c => /sh\.p\.k\./.test(c.name) && c.id.length === 36), M.COMPANIES.map(c => c.name).join(' · '));
tick('nipt real në GROUP_NIPTS (shitjet ndërmjet firmave)', [...M.GROUP_NIPTS].length === 2 && M.GROUP_NIPTS.has(A.nipt), [...M.GROUP_NIPTS].join(' + '));
tick('a dertohet easypos_token_ref në UI', M.COMPANIES.every(c => !/vault:|[:/][A-Za-z0-9]{12,}/.test(c.easypos_token)), JSON.stringify(M.COMPANIES.map(c => c.easypos_token)));
tick('çdo aktivitet ka magazina të të njëjtit tenant', M.ACTIVITIES.every(a => a.wh.length > 0 && a.wh.every(w => M.WAREHOUSES.some(x => x.id === w && x.company_id === a.company_id))), M.ACTIVITIES.map(a => a.name + '→' + a.wh.length + 'm').join(' · '));

/* ndërruesi siç e shek përdoruesi: opsionet + titulli */
M.renderShell();
const sc = els.get('selCompany');
tick('opsionet e ndërruesit = tenantët realë', /value="all"/.test(sc.innerHTML) && sc.innerHTML.indexOf('value="' + A.id + '"') > 0 && sc.innerHTML.indexOf('value="' + B.id + '"') > 0 && !/value="c1"/.test(sc.innerHTML), (sc.innerHTML.match(/value="/g) || []).length + ' opsione');
tick('titulli i ndërruesit thotë burimin (RLS)', /Tenantët vijnë nga tabela/.test(String(sc.title || '')), String(sc.title || '').slice(0, 70));
tick('nëntitulli merr emrin e tenantit, jo „LALA”', (() => { M.S.companyId = A.id; M.renderShell(); const t = String(els.get('subtitle').textContent || ''); return t.includes(A.name) && !/LALA/.test(t) })(), String(els.get('subtitle').textContent || '').slice(0, 70));

/* ── 3) izolimi i të dhënave pas ndërrimit (me dokumente reale) ── */
const docsAll = await q(data.menaxhere.tok, 'documents', 'id,company_id,activity_id,warehouse_id,kind,source,status,inv_num,issue_date,total_wo_vat,vat,total,is_paid,confidence');
M.S.docs = docsAll.map(r => M.sbMapDoc({ ...r, paid_at: null, pay_deadline: null, created_at: null, description: null, storage_path: null, sha256: null, intercompany: false, counterparties: null }));
const nA = M.S.docs.filter(d => d.company_id === A.id).length, nB = M.S.docs.filter(d => d.company_id === B.id).length;
tick('dokumentet reale hidrataren', M.S.docs.length === docsAll.length && docsAll.length >= 2, docsAll.length + ' rreshta · A=' + nA + ' · B=' + nB);
M.S.activityId = 'all'; M.S.companyId = 'all';
const all = M.scopeDocs({}).length;
M.S.companyId = A.id; const onlyA = M.scopeDocs({}).length;
M.S.companyId = B.id; const onlyB = M.scopeDocs({}).length;
tick('ndërrimi i kompanisë ndan rreshtat (A ⊎ B = gjithçka)', onlyA === nA && onlyB === nB && onlyA + onlyB === all, onlyA + ' + ' + onlyB + ' = ' + all + ' (pa përsëritje)');
M.S.companyId = A.id;
tick('asnjë rresht i B nuk futet te A', M.scopeDocs({}).every(d => d.company_id === A.id), M.scopeDocs({}).length + ' rreshta, të gjithë company_id=A');
/* 16 pamjet me strukturë reale + dokumente reale, për të dy tenantët */
const views = Object.keys(M.RENDERERS);
let bad = [], bl = 0;
for (const scope of [['all', 'all'], [A.id, 'all'], [B.id, 'all']]) {
  for (const v of views) {
    M.S.companyId = scope[0]; M.S.activityId = scope[1];
    try { const h = M.RENDERERS[v](); if (!h || h.length < 200 || /undefined|NaN|\[object Object\]/.test(h)) bad.push(v + ' @' + scope[0] + ' → ' + (h ? ((h.match(/.{0,40}(undefined|NaN).{0,16}/) || [''])[0]) : 'bosh')); else bl += h.length } catch (e) { bad.push(v + ' @' + scope[0] + ' → ' + e.message) }
  }
}
tick(views.length + ' pamje × 3 skope me të dhëna reale', bad.length === 0, bad.length ? bad.slice(0, 3).join(' | ') : (bl / 1000).toFixed(0) + 'k kark HTML, asnjë undefined/NaN');

/* ── 4) dalja → struktura lokale kthehet ── */
const rr = M.sbRestoreScope();
tick('sbRestoreScope kthen listat lokale', rr.ok && M.COMPANIES.map(c => c.id).join(',') === before, M.COMPANIES.map(c => c.id).join(',') + ' · burimi ' + M.SB_SCOPE.source);
const idsOut = M.COMPANIES.map(c => c.id).join(',');
tick('asnjë gjurmë UUID pas daljes', idsOut === before && idsOut.indexOf(A.id) < 0 && idsOut.indexOf(B.id) < 0, idsOut);


/* ── 5) AutoPilot→cloud: e njëjta rrugë shkrimi që bën faqja (sbPatch), mbi RLS real ── */
const q2 = async (tok, table, select, extra) => {
  const r = await rest('/rest/v1/' + table + '?select=' + encodeURIComponent(select) + (extra ? '&' + extra : ''), tok);
  if (!r.ok) throw new Error(table + ' → HTTP ' + r.status + ' ' + (await r.text()).slice(0, 140));
  return r.json();
};
const DOC_A = (await q2(data.kontabilitet.tok, 'documents', 'id,status,description', 'order=issue_date.desc&limit=1'))[0];
const REC_A = (await q2(data.magaziniere.tok, 'goods_receipts', 'id,note,match', 'order=received_at.desc&limit=1'))[0];
const DOC_B = (await q2(data.marketing.tok, 'documents', 'id,status,description', 'order=issue_date.desc&limit=1'))[0];
if (!DOC_A || !DOC_B) throw new Error('s’ka dokumente demo për të matur shkrimin (A: ' + !!DOC_A + ', B: ' + !!DOC_B + ')');
/** klient i vërtetë: zinxhiri update→eq→select përkthehet në PATCH REST me JWT-në e aktorit */
const restClient = (tok) => ({
  auth: { getUser: async () => ({ data: { user: { id: 'live', email: 'live@autopilot.al' } } }), getSession: async () => ({ data: { session: { access_token: tok } } }) },
  from: (table) => ({
    update: (patch) => ({
      eq: (col, val) => ({
        select: async () => {
          const r = await rest('/rest/v1/' + table + '?' + col + '=eq.' + encodeURIComponent(val), tok,
            { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify(patch) });
          let body = null; try { body = await r.json() } catch (e) { }
          const data2 = Array.isArray(body) ? body : null;
          return { data: data2, error: r.ok ? null : { message: table + ' → HTTP ' + r.status + ' ' + JSON.stringify(body).slice(0, 120) } };
        },
      }),
    }),
  }),
});
const stSel = t => (t === 'documents' ? 'status,description' : 'note,match');
const st = async (tok, table, id) => (await q2(tok, table, stSel(table), 'id=eq.' + encodeURIComponent(id)))[0] || null;
M.sbSet({ url: U, anonKey: K, ready: ['documents', 'goods_receipts'], source: 'live-scope-test' });
try {
  /* (a) ekonomisti: `post-hc` i vërtetë — kontabilitet e kthen dokumentin A në review */
  globalThis.window.__sbClient = restClient(data.kontabilitet.tok);
  const pa = await M.sbAutoAfter('post-hc', { id: DOC_A.id, status: 'review' });
  const afterA = await st(data.kontabilitet.tok, 'documents', DOC_A.id);
  tick('kontabilitet · sbAutoAfter post-hc → PATCH në bazë', pa.ok === true && pa.rows === 1 && afterA && afterA.status === 'review',
    JSON.stringify(pa) + ' · statusi në bazë: ' + (afterA && afterA.status));
  /* (b) kasieri: e njëjta kërkesë → RLS e filtroj (0 rreshta), dokumenti s’ndryshon */
  globalThis.window.__sbClient = restClient(data.marketing.tok);   // marketing: anëtar vetëm i B
  const pb = await M.sbPatch('documents', DOC_A.id, { status: 'posted' });
  const afterB = await st(data.kontabilitet.tok, 'documents', DOC_A.id);
  tick('përdorues B · PATCH mbi dokumentin e A → asnjë rresht', (pb.ok === true ? pb.rows === 0 : true) && afterB && afterB.status === 'review',
    JSON.stringify(pb) + ' · statusi: ' + (afterB && afterB.status) + ' (RLS s’lejon as leximin e ndryshimit)');
  /* (c) menaxheri: përmbysja e kthim mbrapsht (riautentikim me të njëjtin kanal) */
  globalThis.window.__sbClient = restClient(data.menaxhere.tok);
  const pc = await M.sbAutoAfter('post-hc', { id: DOC_A.id, status: DOC_A.status });
  const afterC = await st(data.kontabilitet.tok, 'documents', DOC_A.id);
  tick('menaxhere · kthimi i statusit ' + DOC_A.status, pc.ok === true && afterC && afterC.status === DOC_A.status,
    JSON.stringify(pc) + ' · statusi: ' + (afterC && afterC.status));
  /* (d) dokumenti i B: menaxheri (A+B) shkruan, kontabiliteti (A) jo */
  const pd = await M.sbPatch('documents', DOC_B.id, { description: 'auto: ' + Date.now() });
  globalThis.window.__sbClient = restClient(data.kontabilitet.tok);
  const pe = await M.sbPatch('documents', DOC_B.id, { description: 'ndërhyrje' });
  const afterE = await st(data.marketing.tok, 'documents', DOC_B.id);
  tick('kontabilitet · PATCH mbi dokumentin e B → refuzohet', pd.ok === true && pd.rows === 1 && (pe.ok === true ? pe.rows === 0 : true) && afterE && !/ndërhyrje/.test(String(afterE.description || '')),
    'A+B ' + pd.rows + ' rreshta · A-vetëm ' + (pe.ok ? pe.rows : 'error') + ' · description e B: ' + JSON.stringify(String((afterE || {}).description || '').slice(0, 24)));
  globalThis.window.__sbClient = restClient(data.menaxhere.tok);
  // pastrimi: kthehet përshkrimi i MARË në fillim (jo ai i shkruara nga matja)
  const cl = await M.sbPatch('documents', DOC_B.id, { description: DOC_B.description || null });
  tick('rimarrja e të dhënave demo (description i B)', cl.ok === true && cl.rows === 1, JSON.stringify(cl) + ' → ' + JSON.stringify(DOC_B.description || null));
  /* (e) pranimi i magazinës: revista e shënimit (goods_receipts → receipts_update) */
  if (REC_A) {
    globalThis.window.__sbClient = restClient(data.magaziniere.tok);
    const pf = await M.sbAutoAfter('diff-ok', { id: REC_A.id, note: 'AutoPilot: matje live' });
    const afterF = await st(data.magaziniere.tok, 'goods_receipts', REC_A.id);
    tick('magaziniere · sbAutoAfter diff-ok → note+match', pf.ok === true && pf.rows === 1 && afterF && /AutoPilot/.test(String(afterF.note || '')) && afterF.match === 'ok',
      JSON.stringify(pf) + ' · note: ' + JSON.stringify(String((afterF || {}).note || '').slice(0, 24)) + ' · match: ' + (afterF || {}).match);
    globalThis.window.__sbClient = restClient(data.menaxhere.tok);
    const pg = await M.sbPatch('goods_receipts', REC_A.id, { note: REC_A.note || null });
    tick('rimarrja e të dhënave demo (note e mëparshme)', pg.ok === true && pg.rows === 1, JSON.stringify(pg));
  } else {
    tick('magaziniere · goods_receipts', false, 's’ka pranim demo në A (hedhja e seed-it u refuzua) → matje e pamundur');
  }
} finally {
  M.sbSet(null); globalThis.window.__sbClient = null;
}

const fail = RES.filter(r => !r.ok);
console.log('\n' + '═'.repeat(72));
console.log('Pohime: ' + RES.length + ' · kaluan: ' + (RES.length - fail.length) + ' · dështuan: ' + fail.length);
if (fail.length) { console.log('DESHTE'); for (const f of fail) console.log(' ✗ ' + f.label + ' → ' + f.detail) }
process.exit(fail.length ? 1 : 0);
