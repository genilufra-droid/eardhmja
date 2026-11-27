/* Matrixi i roleve mbi instancën reale — të njëjtat kërkesa REST që bën faqja e hostuar.
   Lexon 5 përdoruesit, mban seanca me grant_type=password, dhe printon një tabelë.
   Shënim: shkruan në bazë vetëm rreshta të etiketuar "MTRIX" dhe i fshin në fund. */
const U = 'https://uqwcccvhihwzegntoikj.supabase.co';
const K = 'sb_publishable_zaOsXwN-ZLC6xkOmwxMsUA_xk_C6Rbs';
// Fjalëkalimi i demo-s NUK lexohet nga skedari — merret nga mjedisi, sepse repo-ja është publike.
// Rrotullohet te instanca (shih supabase/DEPLOY-LOG.md §42):   DEMO_PW='…' node .build/role-matrix.mjs
const PW = process.env.DEMO_PW || (() => {
  console.error('Mungon DEMO_PW. Vendose me:  DEMO_PW=<fjalëkalimi i demo-s> node .build/role-matrix.mjs');
  process.exit(2);
})();
const USERS = ['menaxhere@autopilot.al', 'kontabilitet@autopilot.al', 'kase@autopilot.al', 'magaziniere@autopilot.al', 'marketing@autopilot.al', 'pronare@autopilot.al'];
const ROLE = { 'menaxhere@autopilot.al': 'manager', 'kontabilitet@autopilot.al': 'accountant', 'kase@autopilot.al': 'cashier', 'magaziniere@autopilot.al': 'warehouse', 'marketing@autopilot.al': 'marketing', 'pronare@autopilot.al': 'owner' };

const api = (tok, path, init = {}) => fetch(U + path, {
  ...init, headers: Object.assign({ apikey: K, Authorization: 'Bearer ' + tok, 'content-type': 'application/json' }, init.headers || {}),
});
const rows = async (tok, path, init) => {
  const r = await api(tok, path, init);
  let j = null; try { j = await r.json() } catch { }
  return { status: r.status, n: Array.isArray(j) ? j.length : null, code: j && j.code, msg: j && (j.message || j.msg) };
};

async function login(email) {
  const r = await fetch(U + '/auth/v1/token?grant_type=password', {
    method: 'POST', headers: { apikey: K, 'content-type': 'application/json' }, body: JSON.stringify({ email, password: PW }),
  });
  const j = await r.json();
  if (!j.access_token) throw new Error('hyrja ' + email + ': ' + JSON.stringify(j).slice(0, 120));
  return j.access_token;
}

async function main() {
  // id e magazën së dytë (marrë nga REST, jo nga supozime)
  const mgr = await login(USERS[0]);
  const wh = await rows(mgr, '/rest/v1/warehouses?select=id,name&order=name.asc');
  const whList = await (await api(mgr, '/rest/v1/warehouses?select=id,name&order=name.asc')).json();
  console.log('magazinat:', whList.map(w => w.name + '=' + w.id.slice(0, 8)).join(' · '));
  const wh1 = whList.find(w => w.name.includes('Qendrore')).id, wh2 = whList.find(w => w.name.includes('Deg')).id;
  const comp = await (await api(mgr, '/rest/v1/companies?select=id,activities(id)')).json();
  const companyId = comp[0].id, actId = (comp[0].activities && comp[0].activities[0] || {}).id;
  console.log('kompania:', companyId.slice(0, 8), '· aktiviteti:', String(actId).slice(0, 8), '\n');

  const tok = {};
  for (const e of USERS) tok[e] = await login(e);

  // Kalvari 1 — leximet, para çdo shkrimi: numrat janë gjendja reale e bazës, jo
  // gjendja e ndotur nga provat e roleve që kaluan më parë në të njëjtën xhiro.
  const read = {};
  for (const e of USERS) {
    const t = tok[e];
    read[e] = {
      docs: await rows(t, '/rest/v1/documents?select=inv_num&inv_num=not.like.MTRIX*&limit=50'),
      mv: await rows(t, '/rest/v1/stock_movements?select=warehouse_id&limit=50'),
      view: await rows(t, '/rest/v1/v_rpt_stock?select=warehouse_id&limit=50'),
    };
  }

  // Kalvari 2 — shkrimet
  const out = [];
  for (const e of USERS) {
    const t = tok[e];
    const postDoc = await rows(t, '/rest/v1/documents?select=inv_num', {
      method: 'POST', headers: { Prefer: 'return=representation' },
      body: JSON.stringify({ company_id: companyId, activity_id: actId, warehouse_id: wh2, kind: 'purchase', source: 'manual', status: 'review', issue_date: '2026-11-27', total_wo_vat: 100, vat: 20, total: 120, inv_num: 'MTRIX-' + ROLE[e] }),
    });
    const postReceipt = await rows(t, '/rest/v1/goods_receipts?select=id', {
      method: 'POST', headers: { Prefer: 'return=representation' },
      body: JSON.stringify({ company_id: companyId, warehouse_id: wh1, received_at: '2026-11-27', match: 'ok', note: 'MTRIX wh1' }),
    });
    const postReceipt2 = await rows(t, '/rest/v1/goods_receipts?select=id', {
      method: 'POST', headers: { Prefer: 'return=representation' },
      body: JSON.stringify({ company_id: companyId, warehouse_id: wh2, received_at: '2026-11-27', match: 'ok', note: 'MTRIX wh2' }),
    });
    // PATCH mbi pranimet demo: sa rreshtin prek → tregon stock_writable()
    const patch = await rows(t, '/rest/v1/goods_receipts?note=like.Demo*&select=id', {
      method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ match: 'diff' }),
    });
    const del = await rows(t, '/rest/v1/documents?inv_num=like.MTRIX*', { method: 'DELETE', headers: { Prefer: 'return=representation' } });
    out.push({ role: ROLE[e], email: e, docsRead: read[e].docs.n, movRead: read[e].mv.n, viewRead: read[e].view.n, docWrite: postDoc.status, recWriteWh1: postReceipt.status, recWriteWh2: postReceipt2.status, receiptPatch: patch.n === null ? patch.status + ' ' + (patch.code || '') : patch.n + ' rreshta', docDelete: del.n === null ? del.status : del.n + ' rreshta' });
  }

  // pastrim — me numërimesh. `204` NUK do të thotë "u fshi": PostgREST kthen 204 edhe kur
  // RLS nuk lejon asnjë rresht, prandaj këtu kërkohet return=representation dhe numërohet.
  const own = tok['pronare@autopilot.al'] || mgr;   // documents_delete kërkon rol "owner"
  const clean1 = await rows(own, '/rest/v1/documents?inv_num=like.MTRIX*', { method: 'DELETE', headers: { Prefer: 'return=representation' } });
  const clean2 = await rows(own, '/rest/v1/goods_receipts?note=like.MTRIX*', { method: 'DELETE', headers: { Prefer: 'return=representation' } });
  console.log('pastrimi REST: dokumente ' + (clean1.n === null ? clean1.status : clean1.n + ' fshinë') +
              ' · pranime ' + (clean2.n === null ? clean2.status : clean2.n + ' fshinë'));
  if (!clean2.n) console.log("  → për pranimet s'ka politikë delete (vetëm insert/update), prandaj pastrohen me SQL:\n" +
              "     delete from public.goods_receipts where note like 'MTRIX%';\n" +
              "     delete from public.documents where inv_num like 'MTRIX%';");

  const cols = Object.keys(out[0]);
  const pad = (s, n) => String(s).padEnd(n);
  console.log(cols.map(c => pad(c, Math.max(c.length, 14))).join('| '));
  for (const r of out) console.log(cols.map(c => pad(r[c], Math.max(c.length, 14))).join('| '));
}
main().catch(e => { console.error('✗', e.message); process.exit(1) });
