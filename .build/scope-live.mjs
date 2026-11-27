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

const fail = RES.filter(r => !r.ok);
console.log('\n' + '═'.repeat(72));
console.log('Pohime: ' + RES.length + ' · kaluan: ' + (RES.length - fail.length) + ' · dështuan: ' + fail.length);
if (fail.length) { console.log('DESHTE'); for (const f of fail) console.log(' ✗ ' + f.label + ' → ' + f.detail) }
process.exit(fail.length ? 1 : 0);
